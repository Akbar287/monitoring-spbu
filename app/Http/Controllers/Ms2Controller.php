<?php

namespace App\Http\Controllers;

use App\Support\Procurement\ProsesMs2;

use App\Models\JamKerja;
use App\Models\Ms2;
use App\Models\RencanaPembelian;
use App\Models\StatusPurchase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;

class Ms2Controller extends Controller
{
    public function index()
    {
        $orders = Ms2::join('rencana_pembelian as r', 'r.rencana_pembelian_id', '=', 'ms2.rencana_pembelian_id')
            ->join('status_purchase as s', 's.status_purchase_id', '=', 'r.status_purchase_id')
            ->where('s.nama_status', 'MS2')->where('ms2.is_done', false)
            ->orderByDesc('ms2.tanggal')->get(['ms2.ms2_id', 'ms2.tanggal', 'r.kode_pembelian']);

        $legacyActions = RencanaPembelian::whereHas('status_purchase', fn ($query) => $query->where('nama_status', 'Pembelian'))->exists()
            ? [['label' => 'Tinjau Pembelian Lama', 'url' => route('pembelian.index'), 'color' => 'warning', 'icon' => 'history']]
            : [];

        return Inertia::render('Table/Index', [
            'title' => 'MS2',
            'breadcrumbs' => [['label' => 'Procurement', 'url' => route('menu.procurement')]],
            'headerActions' => $legacyActions,
            'cardTitle' => 'Perencanaan Disetujui',
            'table' => [
                'columns' => [
                    ['label' => 'Kode Pembelian', 'data' => 'kode_pembelian', 'link' => 'detailUrl'],
                    ['label' => 'Tanggal', 'data' => 'tanggal', 'format' => 'date', 'defaultSort' => 'desc'],
                    ['label' => 'Aksi', 'data' => 'detailUrl', 'orderable' => false, 'searchable' => false],
                ],
                'rows' => $orders->map(fn ($order) => [
                    'kode_pembelian' => $order->kode_pembelian,
                    'tanggal' => $order->tanggal,
                    'detailUrl' => route('ms2.show', $order),
                ]),
            ],
        ]);
    }

    public function show(Ms2 $ms2)
    {
        $rencana = RencanaPembelian::findOrFail($ms2->rencana_pembelian_id);
        $actions = [];
        if (! $ms2->is_done && $rencana->status_purchase?->nama_status === 'MS2') {
            $actions[] = ['label' => 'Buat Kode SMS', 'url' => route('ms2.kode', $ms2), 'color' => 'primary', 'icon' => 'sms'];
            if ($ms2->kode_sms) {
                $actions[] = ['label' => 'Lanjutkan ke Pembayaran', 'method' => 'put', 'url' => route('ms2.pembayaran', $ms2),
                    'color' => 'success', 'icon' => 'arrow-right', 'confirm' => [
                        'title' => 'Lanjutkan ke Pembayaran?',
                        'text' => 'Dokumen MS2 ini akan diteruskan ke menu Pembayaran.',
                        'confirmButtonText' => 'Lanjutkan',
                    ]];
            }
        }

        return Inertia::render('Show/Index', [
            'title' => 'Detail MS2',
            'backUrl' => route('ms2.produk.index'),
            'fields' => [
                ['label' => 'Kode Pembelian', 'value' => $rencana->kode_pembelian],
                ['label' => 'SPBU', 'value' => $rencana->spbu?->nama_spbu],
                ['label' => 'Kode SMS', 'value' => $ms2->kode_sms ?: 'Pilih shift tiap produk untuk membuat kode SMS.'],
            ],
            'actions' => $actions,
            'tables' => [[
                'title' => 'Produk Pembelian',
                'columns' => ['Produk', 'Jumlah (liter)'],
                'rows' => $rencana->detail_rencana_pembelian()->with('produk')->get()
                    ->map(fn ($item) => [$item->produk?->nama_produk, $item->jumlah]),
            ]],
        ]);
    }

    public function kode(Ms2 $ms2)
    {
        $rencana = RencanaPembelian::findOrFail($ms2->rencana_pembelian_id);
        abort_if($ms2->is_done || $rencana->status_purchase?->nama_status !== 'MS2', 409);
        $shifts = ProsesMs2::shifts($rencana);
        $selected = $ms2->detail_rencana_pembelian_ms2()->pluck('jam_kerja_id', 'detail_rencana_pembelian_id');

        return Inertia::render('Form/Index', [
            'title' => 'Buat Kode SMS MS2',
            'backUrl' => route('ms2.show', $ms2),
            'action' => route('ms2.kode.update', $ms2),
            'method' => 'put',
            'fields' => $rencana->detail_rencana_pembelian()->with('produk')->get()->map(fn ($item) => [
                'name' => 'shift_' . $item->getKey(), 'label' => ($item->produk?->nama_produk ?? '') . ' — ' . $item->jumlah . ' liter',
                'type' => 'select', 'value' => $selected[$item->getKey()] ?? null,
                'options' => $shifts->values()->map(fn ($shift) => ['value' => $shift->getKey(), 'label' => 'Shift ' . $shift->urutan]),
            ]),
        ]);
    }

    public function saveKode(Request $request, Ms2 $ms2)
    {
        ProsesMs2::simpanKode($request, $ms2);
        return redirect()->route('ms2.show', $ms2);
    }

    public function lanjut(Ms2 $ms2)
    {
        $rencana = ProsesMs2::lanjut($ms2);
        return redirect()->route('pembayaran.show', $rencana);
    }


}
