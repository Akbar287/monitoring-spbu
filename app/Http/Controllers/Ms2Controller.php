<?php

namespace App\Http\Controllers;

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

        return Inertia::render('Show/Index', [
            'title' => 'MS2',
            'backUrl' => route('menu.procurement'),
            'actions' => $legacyActions,
            'tables' => [[
                'title' => 'Perencanaan Disetujui',
                'columns' => ['Kode Pembelian', 'Tanggal'],
                'rows' => $orders->map(fn ($order) => [
                    ['label' => $order->kode_pembelian, 'url' => route('ms2.show', $order)], $order->tanggal,
                ]),
            ]],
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
        $shifts = $this->shifts($rencana);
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
        DB::transaction(function () use ($request, $ms2) {
            $rencana = RencanaPembelian::lockForUpdate()->findOrFail($ms2->rencana_pembelian_id);
            $ms2 = Ms2::lockForUpdate()->findOrFail($ms2->getKey());
            abort_if($ms2->is_done || $rencana->status_purchase?->nama_status !== 'MS2', 409);
            $shifts = $this->shifts($rencana);
            $items = $rencana->detail_rencana_pembelian()->with('produk.stok_inventory')->get();
            $sms = [];
            $spbu = preg_split('/\s+/', trim((string) $rencana->spbu?->nama_spbu));
            foreach ($items as $item) {
                $key = 'shift_' . $item->getKey();
                $id = $request->validate([$key => 'required|uuid'])[$key];
                $shift = $shifts->get($id);
                if (! $shift || ! $item->produk?->singkatan || ! $item->produk?->stok_inventory) {
                    throw ValidationException::withMessages([$key => 'Periksa shift, singkatan produk, dan stok dombak sebelum membuat SMS.']);
                }
                $stock = number_format($item->produk->stok_inventory->stok, 0, '.', '');
                $volume = $item->jumlah / 1000;
                $sms[] = 'Stok ' . ($spbu[1] ?? $spbu[0]) . ' ' . $item->produk->singkatan . $stock
                    . '-' . $volume . '-0-' . $shift->urutan . ':' . $volume;
                $ms2->detail_rencana_pembelian_ms2()->updateOrCreate(
                    ['detail_rencana_pembelian_id' => $item->getKey()],
                    ['jam_kerja_id' => $id, 'is_delivery' => false]
                );
            }
            $ms2->update(['kode_sms' => implode(' ', $sms)]);
        });
        return redirect()->route('ms2.show', $ms2);
    }

    public function lanjut(Ms2 $ms2)
    {
        $rencana = DB::transaction(function () use ($ms2) {
            $rencana = RencanaPembelian::lockForUpdate()->findOrFail($ms2->rencana_pembelian_id);
            $ms2 = Ms2::lockForUpdate()->findOrFail($ms2->getKey());
            abort_unless($ms2->kode_sms, 409);
            if (! $ms2->is_done) {
                abort_unless($rencana->status_purchase?->nama_status === 'MS2', 409);
                $rencana->update(['status_purchase_id' => StatusPurchase::where('nama_status', 'Pembayaran')->firstOrFail()->getKey()]);
                $ms2->update(['is_done' => true]);
            }
            return $rencana;
        });
        return redirect()->route('pembayaran.show', $rencana);
    }

    private function shifts(RencanaPembelian $rencana)
    {
        return JamKerja::where('spbu_id', $rencana->spbu_id)->orderBy('urutan')->get()->keyBy('jam_kerja_id');
    }
}
