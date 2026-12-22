<?php

namespace App\Http\Controllers\Api\V1\Procurement;

use App\Models\Ms2;
use App\Support\ApiResponse;
use App\Support\Procurement\ProsesMs2;
use Illuminate\Http\Request;

class Ms2Controller extends ProcurementController
{
    public function index(Request $request)
    {
        $orders = Ms2::with('rencana_pembelian')->where('is_done', false)
            ->whereHas('rencana_pembelian', fn ($q) => $q->whereHas('status_purchase', fn ($s) => $s->where('nama_status', 'MS2'))
                ->when($request->filled('cari'), fn ($q) => $q->whereRaw('LOWER(kode_pembelian) LIKE ?', ['%'.mb_strtolower($request->cari).'%'])))
            ->orderByDesc('tanggal')->orderBy('ms2_id')->paginate(max(1, min(100, $request->integer('per_page', 25))));

        return ApiResponse::paginated($orders, fn ($m) => [
            'id' => $m->getKey(), 'judul' => $m->rencana_pembelian->kode_pembelian,
            'subjudul' => $m->tanggal.' · '.($m->kode_sms ? 'SMS siap' : 'Pilih shift per produk'),
        ]);
    }

    public function show(Ms2 $ms2)
    {
        $order = $ms2->rencana_pembelian;
        $selected = $ms2->detail_rencana_pembelian_ms2()->pluck('jam_kerja_id', 'detail_rencana_pembelian_id');

        return ApiResponse::ok([
            'kode' => $order->kode_pembelian, 'spbu' => $order->spbu?->nama_spbu, 'kode_sms' => $ms2->kode_sms,
            'aktif' => ! $ms2->is_done && $order->status_purchase?->nama_status === 'MS2',
            'shifts' => ProsesMs2::shifts($order)->values()->map(fn ($s) => ['value' => $s->getKey(), 'label' => 'Shift '.$s->urutan]),
            'items' => $order->detail_rencana_pembelian()->with('produk')->get()->map(fn ($d) => [
                'id' => $d->getKey(), 'produk' => $d->produk?->nama_produk, 'jumlah' => $d->jumlah, 'shift' => $selected[$d->getKey()] ?? null,
            ]),
        ]);
    }

    public function kode(Request $request, Ms2 $ms2)
    {
        ProsesMs2::simpanKode($request, $ms2);

        return $this->show($ms2->fresh());
    }

    public function lanjut(Ms2 $ms2)
    {
        $order = ProsesMs2::lanjut($ms2);

        return ApiResponse::ok(['rencana_id' => $order->getKey()], 'MS2 diteruskan ke Pembayaran.');
    }
}
