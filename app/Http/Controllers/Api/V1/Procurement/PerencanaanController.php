<?php

namespace App\Http\Controllers\Api\V1\Procurement;

use App\Models\DetailRencanaPembelian;
use App\Models\KitirProduk;
use App\Models\Produk;
use App\Models\RencanaPembelian;
use App\Support\ApiResponse;
use App\Support\MobileProfile;
use App\Support\Procurement\ProdukRencana;
use App\Support\Procurement\ProsesRencana;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

/**
 * Tahap 1 — Perencanaan (Purchase Requisition).
 * Rencana dibuat kosong, diisi baris produk, lalu dikonfirmasi untuk naik ke
 * tahap MS2 (atau ditolak dengan alasan).
 */
class PerencanaanController extends ProcurementController
{
    public function index(Request $request)
    {
        $request->validate([
            'status' => ['nullable', 'in:aktif,ditolak,semua'],
            'cari' => ['nullable', 'string', 'max:100'],
            'per_page' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        $status = self::status('Rencana');
        $spbu = MobileProfile::spbuUtama($request->user()->member()->first());

        $query = RencanaPembelian::query()
            ->where('status_purchase_id', $status?->getKey())
            ->when($spbu, fn ($q) => $q->where('spbu_id', $spbu->spbu_id))
            ->when($request->filled('cari'), fn ($q) => $q->whereRaw('LOWER(kode_pembelian) LIKE ?', ['%'.mb_strtolower($request->cari).'%']));

        match ($request->input('status', 'aktif')) {
            'ditolak' => $query->where('is_denied', 1),
            'semua' => null,
            default => $query->where('is_denied', 0),
        };

        $paginator = $query->orderBy('created_at', 'desc')->paginate($request->integer('per_page', 25));

        return ApiResponse::paginated($paginator, fn (RencanaPembelian $r) => self::rencanaArray($r));
    }

    public function show(string $id)
    {
        $rencana = RencanaPembelian::whereHas('status_purchase', fn ($q) => $q->where('nama_status', 'Rencana'))->find($id);

        return $rencana
            ? ApiResponse::ok(self::rencanaArray($rencana, lengkap: true))
            : ApiResponse::fail('Rencana pembelian tidak ditemukan.', 404);
    }

    public function store(Request $request)
    {
        $request->validate([
            'spbu_id' => ['required', 'exists:spbu,spbu_id'],
            'kode_pembelian' => ['nullable', 'string', 'max:32', 'unique:rencana_pembelian,kode_pembelian'],
            'keterangan' => ['nullable', 'string'],
        ]);

        $status = self::status('Rencana');
        if (is_null($status)) {
            return ApiResponse::fail('Status "Rencana" belum ada. Jalankan StatusPurchaseSeeder.', 422);
        }

        $rencana = RencanaPembelian::create([
            'status_purchase_id' => $status->status_purchase_id,
            'spbu_id' => $request->input('spbu_id'),
            'member_id' => self::memberAktif(),
            'grand_total' => '0.000000',
            'kode_pembelian' => $request->input('kode_pembelian') ?: self::kodeBaru(),
            'pembelian_id' => null,
            'tanggal_pembelian' => null,
            'keterangan' => $request->input('keterangan'),
            'keterangan_denied' => null,
            'is_confirmation' => 0,
            'is_denied' => 0,
        ]);

        return ApiResponse::ok(self::rencanaArray($rencana, lengkap: true), 'Rencana pembelian dibuat.', 201);
    }

    public function update(Request $request, string $id)
    {
        $data = $request->validate(['keterangan' => 'nullable|string']);
        DB::transaction(function () use ($id, $data) {
            $rencana = RencanaPembelian::lockForUpdate()->findOrFail($id);
            abort_if($rencana->is_confirmation || $rencana->status_purchase?->nama_status !== 'Rencana', 409);
            $rencana->update($data);
        });

        return $this->show($id);
    }

    public function destroy(string $id)
    {
        ProsesRencana::hapus(RencanaPembelian::findOrFail($id));

        return ApiResponse::ok();
    }

    public function konfirmasi(Request $request, string $id)
    {
        $request->validate(['setuju' => 'required|boolean']);
        $request->merge(['jenis' => $request->boolean('setuju') ? 'true' : 'false']);
        $ms2 = ProsesRencana::konfirmasi($request, RencanaPembelian::findOrFail($id));

        return ApiResponse::ok(['ms2_id' => $ms2?->getKey()], $ms2 ? 'Rencana diteruskan ke MS2.' : 'Rencana ditolak.');
    }

    public function opsi(Request $request, string $id)
    {
        $rencana = RencanaPembelian::findOrFail($id);
        $products = Produk::where('spbu_id', $rencana->spbu_id)->where('is_aktif', true)->orderBy('nama_produk')->get();
        $detail = $request->filled('detail') ? $rencana->detail_rencana_pembelian()->findOrFail($request->detail) : null;
        $kitir = KitirProduk::with('kitir')->whereIn('produk_id', $products->where('is_subsidi', true)->modelKeys())->get();
        $used = DetailRencanaPembelian::lanjut()->whereIn('kitir_produk_id', $kitir->modelKeys())
            ->when($detail, fn ($q) => $q->whereKeyNot($detail->getKey()))
            ->selectRaw('kitir_produk_id, SUM(jumlah) as ordered')->groupBy('kitir_produk_id')->pluck('ordered', 'kitir_produk_id');

        return ApiResponse::ok([
            'produk' => $products->reject(fn ($p) => $p->is_subsidi)->values()->map(fn ($p) => ['value' => $p->getKey(), 'label' => $p->nama_produk]),
            'kitir' => $kitir->map(fn ($k) => ['value' => $k->getKey(), 'tanggal' => $k->kitir->tanggal,
                'label' => $products->find($k->produk_id)->nama_produk.' · sisa '.round($k->stok_lo - ($used[$k->getKey()] ?? 0), 6).' L']),
        ]);
    }

    public function tambahProduk(Request $request, string $id)
    {
        $item = ProdukRencana::simpan($request, RencanaPembelian::findOrFail($id));

        return ApiResponse::ok(self::detailArray($item), 'Produk ditambahkan.', 201);
    }

    public function ubahProduk(Request $request, string $id, string $detailId)
    {
        $item = ProdukRencana::simpan($request, RencanaPembelian::findOrFail($id), DetailRencanaPembelian::findOrFail($detailId));

        return ApiResponse::ok(self::detailArray($item));
    }

    public function hapusProduk(string $id, string $detailId)
    {
        ProdukRencana::hapus(RencanaPembelian::findOrFail($id), DetailRencanaPembelian::findOrFail($detailId));

        return ApiResponse::ok();
    }

    private static function kodeBaru(): string
    {
        $prefix = 'A-'.date('Ymd').'-';
        $i = 1;
        while (RencanaPembelian::where('kode_pembelian', $prefix.$i)->exists()) {
            $i++;
        }

        return $prefix.$i;
    }
}
