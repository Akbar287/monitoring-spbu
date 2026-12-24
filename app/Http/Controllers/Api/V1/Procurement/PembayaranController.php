<?php

namespace App\Http\Controllers\Api\V1\Procurement;

use App\Models\DetailRencanaPembelian;
use App\Models\Ms2;
use App\Models\Pembayaran;
use App\Models\RencanaPembelian;
use App\Support\ApiResponse;
use App\Support\MobileProfile;
use App\Support\Peran;
use App\Support\Procurement\KonfirmasiPembayaran;
use App\Support\Procurement\PilihanProduk;
use App\Support\Uang;
use App\Support\Upload;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

/**
 * Tahap 3 — Pembayaran (Invoice).
 * Satu rencana bisa dibayar beberapa kali (cek/BG). Tiap pembayaran perlu
 * konfirmasi ganda: Admin dan Top Manajemen.
 */
class PembayaranController extends ProcurementController
{
    private const FOLDER = 'public/pembayaran';

    public function index(Request $request)
    {
        $status = self::status('Pembayaran');
        $spbu = MobileProfile::spbuUtama($request->user()->member()->first());

        $paginator = RencanaPembelian::query()
            ->where('status_purchase_id', $status?->getKey())
            ->when($spbu, fn ($q) => $q->where('spbu_id', $spbu->spbu_id))
            ->when($request->filled('cari'), fn ($q) => $q->whereRaw('LOWER(kode_pembelian) LIKE ?', ['%'.mb_strtolower($request->cari).'%']))
            ->orderBy('created_at', 'desc')
            ->paginate($request->integer('per_page', 25));

        return ApiResponse::paginated($paginator, function (RencanaPembelian $r) {
            $ringkas = self::rencanaArray($r);
            $ringkas['subjudul'] = 'Tagihan Rp '.self::tagihan($r).' · sisa Rp '.self::rekap($r)['sisa'];

            return $ringkas;
        });
    }

    public function show(string $id)
    {
        $rencana = RencanaPembelian::whereHas('status_purchase', fn ($q) => $q->whereIn('nama_status', ['Pembayaran', 'Pengiriman']))->find($id);
        if (! $rencana) {
            return ApiResponse::fail('Dokumen pembelian tidak ditemukan.', 404);
        }

        $terkunci = PilihanProduk::terkunci($rencana);

        return ApiResponse::ok(array_merge(
            self::rencanaArray($rencana, lengkap: true),
            [
                'kode_sms' => Ms2::where('rencana_pembelian_id', $id)->value('kode_sms'),
                'pilihan_produk' => ['boleh' => Peran::pengelola() && $terkunci === null, 'alasan' => $terkunci],
                'admin' => Peran::konfirmasiAdmin(),
                'top' => Peran::konfirmasiTop(),
                'pengelola' => Peran::pengelola(),
                'rekap_pembayaran' => self::rekap($rencana),
                'pembayaran' => $rencana->pembayaran()->orderBy('pembayaran.tanggal', 'desc')->get()
                    ->map(fn (Pembayaran $p) => self::bayarArray($p))->values()->all(),
            ]
        ));
    }

    /** Centang produk yang lanjut dibayar; yang tidak dicentang dibatalkan. */
    public function produk(Request $request, string $id, string $detail)
    {
        $data = $request->validate(['lanjut' => 'required|boolean']);
        PilihanProduk::ubah(RencanaPembelian::findOrFail($id), DetailRencanaPembelian::findOrFail($detail), (bool) $data['lanjut']);

        return $this->show($id);
    }

    public function store(Request $request, string $id)
    {
        $data = $request->validate($this->aturan());
        $payment = DB::transaction(function () use ($id, $data, $request) {
            $order = RencanaPembelian::lockForUpdate()->findOrFail($id);
            abort_unless($order->status_purchase?->nama_status === 'Pembayaran', 409);
            $ms2 = Ms2::where('rencana_pembelian_id', $id)->where('is_done', true)->firstOrFail();

            return $ms2->pembayaran()->firstOrCreate($data + [
                'member_id' => $request->user()->member_id,
                'is_confirmation_admin' => false, 'is_confirmation_top' => false,
            ]);
        });

        return ApiResponse::ok(self::bayarArray($payment), 'Pembayaran dicatat.', 201);
    }

    private function editable(string $id, string $bayarId): Pembayaran
    {
        $order = RencanaPembelian::lockForUpdate()->findOrFail($id);
        abort_unless($order->status_purchase?->nama_status === 'Pembayaran', 409);
        $payment = KonfirmasiPembayaran::payments($order)->lockForUpdate()->findOrFail($bayarId);
        abort_if($payment->is_confirmation_admin || $payment->is_confirmation_top || $payment->pengiriman()->exists(),
            409, 'Batalkan konfirmasi pembayaran terlebih dahulu.');

        return $payment;
    }

    public function update(Request $request, string $id, string $bayarId)
    {
        $data = $request->validate($this->aturan());
        DB::transaction(fn () => $this->editable($id, $bayarId)->update($data));

        return ApiResponse::ok();
    }

    public function destroy(string $id, string $bayarId)
    {
        $files = DB::transaction(function () use ($id, $bayarId) {
            $payment = $this->editable($id, $bayarId);
            $files = $payment->file_pembayaran()->pluck('nama_file');
            $payment->delete();

            return $files;
        });
        foreach ($files as $file) {
            if ($file !== 'default.png') {
                Storage::delete(self::FOLDER.'/'.basename($file));
            }
        }

        return ApiResponse::ok();
    }

    public function konfirmasi(Request $request, string $id, string $bayarId)
    {
        $request->validate(['peran' => 'required|in:admin,top', 'setuju' => 'required|boolean']);
        $order = RencanaPembelian::findOrFail($id);
        $payment = KonfirmasiPembayaran::payments($order)->findOrFail($bayarId);
        KonfirmasiPembayaran::konfirmasi($order, $payment, 'is_confirmation_'.$request->peran, $request->boolean('setuju'));

        return ApiResponse::ok(self::bayarArray($payment->fresh()));
    }

    public function lanjut(string $id)
    {
        KonfirmasiPembayaran::requirePJ();
        $order = RencanaPembelian::findOrFail($id);
        abort_unless(in_array($order->status_purchase?->nama_status, ['Pembayaran', 'Pengiriman'], true)
            && KonfirmasiPembayaran::payments($order)->where('is_confirmation_admin', true)->where('is_confirmation_top', true)->exists(),
            409, 'Tunggu konfirmasi Admin dan Top Manajemen.');

        return ApiResponse::ok(['rencana_id' => $id], 'Pembayaran siap untuk alokasi truk.');
    }

    public function tolak(string $id)
    {
        KonfirmasiPembayaran::tolak(RencanaPembelian::findOrFail($id));

        return ApiResponse::ok();
    }

    public function lampiranIndex(string $id, string $bayarId)
    {
        [$rencana, $pembayaran, $gagal] = $this->cari($id, $bayarId);
        if ($gagal) {
            return $gagal;
        }

        return ApiResponse::ok(['items' => self::lampiranArray($pembayaran)]);
    }

    public function lampiranStore(Request $request, string $id, string $bayarId)
    {
        [$rencana, $pembayaran, $gagal] = $this->cari($id, $bayarId);
        if ($gagal) {
            return $gagal;
        }

        $request->validate([
            'berkas' => ['required', 'file', 'max:'.Upload::maxKb()],
            'nama_dokumen' => ['nullable', 'string', 'max:64'],
        ]);

        $file = $request->file('berkas');
        $asli = $file->getClientOriginalName();
        $nama = $file->hashName();
        abort_unless($file->storeAs(self::FOLDER, $nama), 422, 'Gagal menyimpan bukti pembayaran.');

        $pembayaran->file_pembayaran()->create([
            'nama_file' => $nama,
            // kolom nama_dokumen dibatasi 64 karakter
            'nama_dokumen' => mb_substr($request->input('nama_dokumen') ?: $asli, 0, 64),
            'tanggal_upload' => now()->format('Y-m-d'),
        ]);

        return ApiResponse::ok(['items' => self::lampiranArray($pembayaran->fresh())], 'Bukti pembayaran diunggah.', 201);
    }

    public function lampiranDestroy(string $id, string $bayarId, string $fileId)
    {
        [$rencana, $pembayaran, $gagal] = $this->cari($id, $bayarId);
        if ($gagal) {
            return $gagal;
        }

        $file = $pembayaran->file_pembayaran()->where('file_pembayaran_id', $fileId)->first();
        if (! $file) {
            return ApiResponse::fail('Lampiran tidak ditemukan.', 404);
        }

        Storage::delete(self::FOLDER.'/'.$file->nama_file);
        $file->delete();

        return ApiResponse::ok(['items' => self::lampiranArray($pembayaran->fresh())], 'Lampiran dihapus.');
    }

    // ------------------------------------------------------------ pembantu

    private function aturan(): array
    {
        return [
            'tanggal' => ['required', 'date_format:Y-m-d'],
            'no_cek_bg' => ['required', 'string', 'max:64'],
            'no_rekening' => ['required', 'string', 'max:32'],
            'nama_rekening' => ['required', 'string', 'max:128'],
            'total_setoran' => ['required', 'numeric', 'decimal:0,6', 'gt:0', 'lt:1000000000000'],
        ];
    }

    private function cari(string $id, string $bayarId): array
    {
        $rencana = RencanaPembelian::whereHas('status_purchase', fn ($q) => $q->whereIn('nama_status', ['Pembayaran', 'Pengiriman']))->find($id);
        if (! $rencana) {
            return [null, null, ApiResponse::fail('Dokumen pembelian tidak ditemukan.', 404)];
        }

        $pembayaran = $rencana->pembayaran()->where('pembayaran.pembayaran_id', $bayarId)->first();
        if (! $pembayaran) {
            return [$rencana, null, ApiResponse::fail('Pembayaran tidak ditemukan pada dokumen ini.', 404)];
        }

        return [$rencana, $pembayaran, null];
    }

    /** Nilai tagihan = total_amount pajak bila ada, jika tidak grand_total. */
    private static function tagihan(RencanaPembelian $rencana): string
    {
        $pajak = $rencana->pajak_pembelian()->first();

        return Uang::of($pajak->total_amount ?? $rencana->grand_total);
    }

    /** Rekap pembayaran pada presisi penuh 6 desimal. */
    public static function rekap(RencanaPembelian $rencana): array
    {
        $semua = $rencana->pembayaran()->get();
        $tagihan = self::tagihan($rencana);
        $dibayar = Uang::jumlah($semua, 'total_setoran');

        $lunasTerkonfirmasi = Uang::jumlah(
            $semua->filter(fn (Pembayaran $p) => self::bool($p->is_confirmation_admin) && self::bool($p->is_confirmation_top)),
            'total_setoran'
        );

        return [
            'tagihan' => $tagihan,
            'dibayar' => $dibayar,
            'dibayar_terkonfirmasi' => $lunasTerkonfirmasi,
            'sisa' => Uang::kurang($tagihan, $dibayar),
            'sisa_terkonfirmasi' => Uang::kurang($tagihan, $lunasTerkonfirmasi),
            'jumlah_transaksi' => $semua->count(),
            'menunggu_konfirmasi' => $semua->filter(
                fn (Pembayaran $p) => ! self::bool($p->is_confirmation_admin) || ! self::bool($p->is_confirmation_top)
            )->count(),
        ];
    }

    public static function bayarArray(Pembayaran $p): array
    {
        $admin = self::bool($p->is_confirmation_admin);
        $top = self::bool($p->is_confirmation_top);

        return [
            'id' => $p->pembayaran_id,
            'pembayaran_id' => $p->pembayaran_id,
            'judul' => 'Rp '.Uang::of($p->total_setoran),
            'subjudul' => $p->no_cek_bg.' · '.($admin && $top ? 'Terkonfirmasi' : 'Menunggu konfirmasi'),
            'tanggal' => $p->tanggal,
            'no_cek_bg' => $p->no_cek_bg,
            'no_rekening' => $p->no_rekening,
            'nama_rekening' => $p->nama_rekening,
            'total_setoran' => Uang::of($p->total_setoran),
            'is_confirmation_admin' => $admin,
            'is_confirmation_top' => $top,
            'terpakai' => $p->pengiriman()->exists(),
            'terkonfirmasi' => $admin && $top,
            'pencatat' => $p->member?->ktp?->nama,
            'lampiran' => self::lampiranArray($p),
        ];
    }

    private static function lampiranArray(Pembayaran $p): array
    {
        return $p->file_pembayaran()->get()->map(function ($f) {
            $ext = strtolower(pathinfo($f->nama_file, PATHINFO_EXTENSION));

            return [
                'id' => $f->file_pembayaran_id,
                'nama_dokumen' => $f->nama_dokumen,
                'tanggal_upload' => $f->tanggal_upload,
                'url' => asset('storage/pembayaran/'.$f->nama_file),
                'is_gambar' => in_array($ext, ['jpg', 'jpeg', 'png', 'gif', 'webp', 'heic'], true),
            ];
        })->values()->all();
    }
}
