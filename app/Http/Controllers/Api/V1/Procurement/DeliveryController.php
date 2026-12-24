<?php

namespace App\Http\Controllers\Api\V1\Procurement;

use App\Models\FileLo;
use App\Models\Pembayaran;
use App\Models\Pengiriman;
use App\Support\ApiResponse;
use App\Support\Peran;
use App\Support\Procurement\ProsesPengiriman;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class DeliveryController extends ProcurementController
{
    public function antrian(Request $request)
    {
        $request->validate(['rencana' => 'nullable|uuid', 'cari' => 'nullable|string|max:100']);
        $payments = Pembayaran::with('ms2.rencana_pembelian')
            ->where('is_confirmation_admin', true)->where('is_confirmation_top', true)
            ->whereHas('ms2', fn ($m) => $m->where('is_done', true)
                ->whereHas('rencana_pembelian', fn ($q) => $q
                    ->whereHas('status_purchase', fn ($s) => $s->whereIn('nama_status', ['Pembayaran', 'Pengiriman']))
                    ->whereHas('detail_rencana_pembelian', fn ($d) => $d->lanjut()->where('delivery', false)->whereDoesntHave('file_lo'))
                    ->when($request->filled('rencana'), fn ($q) => $q->whereKey($request->rencana))
                    ->when($request->filled('cari'), fn ($q) => $q->whereRaw('LOWER(kode_pembelian) LIKE ?', ['%'.mb_strtolower($request->cari).'%']))))
            ->orderByDesc('tanggal')->orderBy('pembayaran_id')->paginate(25);

        return ApiResponse::paginated($payments, function ($p) {
            $order = $p->ms2->rencana_pembelian;

            return ['id' => $p->getKey(), 'judul' => $order->kode_pembelian,
                'subjudul' => $p->tanggal.' · Cek/BG '.$p->no_cek_bg,
                'items' => ProsesPengiriman::unassigned($order)->with('produk')->get()->map(fn ($d) => [
                    'id' => $d->getKey(), 'produk' => $d->produk?->nama_produk, 'jumlah' => $d->jumlah,
                ])];
        });
    }

    public function store(Request $request, Pembayaran $pembayaran)
    {
        $p = ProsesPengiriman::buat($request, $pembayaran);

        return ApiResponse::ok(['id' => $p->getKey()], 'Muatan truk tersimpan.', 201);
    }

    public function index(Request $request)
    {
        $request->validate(['status' => 'nullable|in:berjalan,selesai,semua', 'cari' => 'nullable|string|max:100']);
        $query = Pengiriman::withCount('file_lo')
            ->when($request->filled('cari'), function ($q) use ($request) {
                $like = '%'.mb_strtolower($request->cari).'%';
                $q->where(fn ($q) => $q->whereRaw('LOWER(no_do) LIKE ?', [$like])->orWhereRaw('LOWER(no_pol) LIKE ?', [$like])
                    ->orWhereHas('file_lo', fn ($lo) => $lo->whereRaw('LOWER(no_lo) LIKE ?', [$like])));
            });
        if ($request->status !== 'semua') {
            $query->where('is_done', $request->status === 'selesai');
        }

        return ApiResponse::paginated($query->orderByDesc('tanggal')->orderBy('pengiriman_id')->paginate(25), fn ($p) => [
            'id' => $p->getKey(), 'judul' => ($p->no_do ?: 'Tanpa DO').' · '.$p->no_pol,
            'subjudul' => $p->tanggal.' · '.$p->file_lo_count.' muatan · '.($p->is_done ? 'Selesai' : 'Berjalan'),
        ]);
    }

    public function show(Pengiriman $pengiriman)
    {
        $p = $pengiriman;
        $items = $p->file_lo()->with('produk')->withExists('penerimaan')->get();
        $editor = ! $p->is_done && ! $p->is_confirmation_admin && ! $p->is_confirmation_top
            && (Peran::pengelola() || auth()->user()->member_id === $p->member_id);

        return ApiResponse::ok([
            'id' => $p->getKey(), 'no_do' => $p->no_do, 'no_pol' => $p->no_pol, 'supir' => $p->supir()->pluck('nama_supir'), 'tanggal' => $p->tanggal, 'catatan' => $p->catatan,
            'admin' => (bool) $p->is_confirmation_admin, 'top' => (bool) $p->is_confirmation_top, 'selesai' => (bool) $p->is_done,
            'editor' => $editor, 'boleh_admin' => Peran::konfirmasiAdmin(), 'boleh_top' => Peran::konfirmasiTop(),
            'items' => $items->map(fn ($lo) => [
                'id' => $lo->getKey(), 'produk' => $lo->produk?->nama_produk, 'jumlah' => $lo->jumlah,
                'no_lo' => $lo->no_lo, 'no_faktur' => $lo->no_faktur, 'diunggah' => ! empty($lo->nama_file),
                'url' => $lo->nama_file ? asset('storage/file_lo/'.$lo->nama_file) : null,
                'diterima' => $lo->penerimaan_exists,
            ]),
        ]);
    }

    public function ubahCatatan(Request $request, Pengiriman $pengiriman)
    {
        $data = $request->validate(['catatan' => 'nullable|string', 'no_pol' => 'sometimes|required|string|max:16', 'no_do' => 'nullable|string|max:32']);
        DB::transaction(function () use ($data, $pengiriman) {
            $p = Pengiriman::lockForUpdate()->findOrFail($pengiriman->getKey());
            ProsesPengiriman::requireLoEditor($p);
            $p->update($data);
        });

        return ApiResponse::ok();
    }

    public function konfirmasi(Request $request, Pengiriman $pengiriman)
    {
        $request->validate(['peran' => 'required|in:admin,top', 'setuju' => 'required|boolean']);
        ProsesPengiriman::konfirmasi($pengiriman, 'is_confirmation_'.$request->peran, $request->boolean('setuju'));

        return ApiResponse::ok();
    }

    public function selesai(Pengiriman $pengiriman)
    {
        ProsesPengiriman::selesai($pengiriman);

        return ApiResponse::ok();
    }

    public function destroy(Pengiriman $pengiriman)
    {
        ProsesPengiriman::hapus($pengiriman);

        return ApiResponse::ok();
    }

    public function loIndex(Pengiriman $pengiriman)
    {
        return $this->show($pengiriman);
    }

    public function loStore(Request $request, Pengiriman $pengiriman)
    {
        $file = ProsesPengiriman::unggah($request, $pengiriman);

        return ApiResponse::ok(['id' => $file->getKey()], 'LO tersimpan.', 201);
    }

    public function loDestroy(Pengiriman $pengiriman, FileLo $lo)
    {
        ProsesPengiriman::hapusLo($pengiriman, $lo);

        return ApiResponse::ok();
    }
}
