<?php

namespace App\Http\Controllers;

use App\Support\Procurement\ProdukRencana;

use Inertia\Inertia;
use App\Models\DetailRencanaPembelian;
use App\Models\Produk;
use App\Models\KitirProduk;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;
use App\Models\RencanaPembelian;
use Illuminate\Http\Request;
use Yajra\DataTables\DataTables;

class DetailRencanaPembelianController extends Controller
{
    /**
     * Display a listing of the resource.
     */
    public function index(Request $request, RencanaPembelian $rencana)
    {
        if ($request->ajax() && ! $request->inertia()) {
            $data = $rencana->detail_rencana_pembelian()->with(['produk', 'kitir_produk.kitir'])->get();
            return DataTables::of($data)
                ->addIndexColumn()
                ->addColumn('nama_produk', fn ($row) => $row->labelProduk())
                ->addColumn('tanggal_kitir', fn ($row) => $row->kitir_produk?->kitir?->tanggal ?? '—')
                ->addColumn('jumlah', function ($row) {
                    $actionBtn = number_format($row->jumlah, 6, ".", ",");
                    return $actionBtn;
                })
                ->addColumn('action', function ($row) use ($rencana) {
                    $actionBtn = '<a href="' . route('perencanaan.detail.show', [$rencana, $row]) . '" class="edit btn btn-success btn-sm">Detail</a>';
                    return $actionBtn;
                })
                ->rawColumns(['action'])
                ->make(true);
        }
        return Inertia::render('Table/Index', [
            'title' => 'Detail Produk Perencanaan',
            'breadcrumbs' => [['label' => 'Procurement', 'url' => route('menu.procurement')], ['label' => 'Perencanaan', 'url' => route('perencanaan.index')], ['label' => $rencana->kode_pembelian, 'url' => route('perencanaan.show', $rencana->rencana_pembelian_id)]],
            'createUrl' => $rencana->is_confirmation ? null : route('perencanaan.detail.create', $rencana),
            'table' => [
                'url' => $request->url(),
                'columns' => [
                    ['label' => 'Id Produk', 'data' => 'detail_rencana_pembelian_id'],
                    ['label' => 'Nama Produk', 'data' => 'nama_produk'],
                    ['label' => 'Tanggal Kitir', 'data' => 'tanggal_kitir'],
                    ['label' => 'Jumlah', 'data' => 'jumlah'],
                    ['label' => 'Satuan Jumlah', 'data' => 'satuan_jumlah'],
                    ['label' => 'Aksi', 'data' => 'action', 'orderable' => false, 'searchable' => false, 'raw' => true],
                ],
            ],
        ]);
    }

    public function create(RencanaPembelian $rencana)
    {
        return Inertia::render('Form/Index', $this->formProps($rencana));
    }

    public function store(Request $request, RencanaPembelian $rencana)
    {
        return $this->save($request, $rencana);
    }

    /**
     * Display the specified resource.
     */
    public function show(RencanaPembelian $rencana, DetailRencanaPembelian $detail)
    {
        abort_unless($detail->rencana_pembelian_id === $rencana->getKey(), 404);
        return Inertia::render('Show/Index', [
            'title' => 'Detail Produk',
            'breadcrumbs' => [['label' => 'Procurement', 'url' => route('menu.procurement')], ['label' => 'Perencanaan', 'url' => route('perencanaan.index')], ['label' => $rencana->kode_pembelian, 'url' => route('perencanaan.show', $rencana->rencana_pembelian_id)]],
            'backUrl' => route('perencanaan.detail.index', $rencana->rencana_pembelian_id),
            'fields' => [
                ['label' => 'Produk', 'value' => $detail->labelProduk()],
                ['label' => 'Tanggal Kitir', 'value' => $detail->kitir_produk?->kitir?->tanggal ?? '—'],
                ['label' => 'Jumlah', 'value' => $detail->jumlah],
                ['label' => 'Satuan Jumlah', 'value' => $detail->satuan_jumlah],
                ['label' => 'Harga per liter', 'value' => 'Rp ' . number_format($detail->harga, 2, ',', '.')],
                ['label' => 'Total Harga', 'value' => 'Rp ' . number_format($detail->total_harga, 2, ',', '.')],
            ],
            'actions' => $rencana->is_confirmation ? [] : [
                ['label' => 'Ubah', 'url' => route('perencanaan.detail.edit', [$rencana->rencana_pembelian_id, $detail->detail_rencana_pembelian_id]), 'color' => 'primary', 'icon' => 'pen'],
            ],
            'deleteUrl' => $rencana->is_confirmation ? null : route('perencanaan.detail.destroy', [$rencana->rencana_pembelian_id, $detail->detail_rencana_pembelian_id]),
        ]);
    }

    /**
     * Show the form for editing the specified resource.
     */
    public function edit(RencanaPembelian $rencana, DetailRencanaPembelian $detail)
    {
        abort_unless($detail->rencana_pembelian_id === $rencana->getKey(), 404);
        return Inertia::render('Form/Index', $this->formProps($rencana, $detail));
    }

    private function formProps(RencanaPembelian $rencana, ?DetailRencanaPembelian $detail = null): array
    {
        abort_if($rencana->is_confirmation, 409);
        $products = Produk::where('spbu_id', $rencana->spbu_id)->where('is_aktif', true)->orderBy('nama_produk')->get();
        $kitirProducts = KitirProduk::with('kitir')->whereIn('produk_id', $products->where('is_subsidi', true)->modelKeys())->get();
        $ordered = DetailRencanaPembelian::lanjut()->whereIn('kitir_produk_id', $kitirProducts->modelKeys())
            ->when($detail, fn ($query) => $query->whereKeyNot($detail->getKey()))
            ->groupBy('kitir_produk_id')->selectRaw('kitir_produk_id, SUM(jumlah) AS ordered')->pluck('ordered', 'kitir_produk_id');
        $kind = $detail?->produk?->is_subsidi ? 'subsidi' : 'nonsubsidi';

        return [
            'title' => $detail ? 'Ubah Detail Produk' : 'Tambah Detail Produk',
            'backUrl' => route('perencanaan.detail.index', $rencana),
            'method' => $detail ? 'put' : 'post',
            'action' => $detail ? route('perencanaan.detail.update', [$rencana, $detail]) : route('perencanaan.detail.store', $rencana),
            'fields' => [
                ['name' => 'jenis', 'label' => 'Jenis Produk', 'type' => 'select', 'value' => $detail ? $kind : '',
                    'options' => [['value' => 'subsidi', 'label' => 'Subsidi'], ['value' => 'nonsubsidi', 'label' => 'Nonsubsidi']]],
                ['name' => 'tanggal_kitir', 'label' => 'Tanggal Kitir', 'type' => 'select', 'value' => $detail?->kitir_produk?->kitir?->tanggal,
                    'when' => ['jenis' => 'subsidi'], 'options' => $kitirProducts->pluck('kitir.tanggal')->unique()->sortDesc()->values()
                        ->map(fn ($date) => ['value' => $date, 'label' => $date])],
                ['name' => 'kitir_produk_id', 'label' => 'Produk Kitir', 'type' => 'select', 'value' => $detail?->kitir_produk_id,
                    'when' => ['jenis' => 'subsidi'], 'filterBy' => 'tanggal_kitir',
                    'options' => $kitirProducts->map(fn ($item) => ['value' => $item->getKey(), 'filterValue' => $item->kitir->tanggal,
                        'label' => $products->find($item->produk_id)->nama_produk . ' — sisa ' . round($item->stok_lo - ($ordered[$item->getKey()] ?? 0), 6) . ' liter'])],
                ['name' => 'produk_id', 'label' => 'Produk Nonsubsidi', 'type' => 'select', 'value' => $kind === 'nonsubsidi' ? $detail?->produk_id : null,
                    'when' => ['jenis' => 'nonsubsidi'], 'options' => $products->filter(fn ($p) => ! $p->is_subsidi)
                        ->values()->map(fn ($p) => ['value' => $p->getKey(), 'label' => $p->nama_produk])],
                ['name' => 'jumlah', 'label' => 'Jumlah (liter)', 'type' => 'angka', 'value' => $detail?->jumlah],
                ['name' => 'harga', 'label' => 'Harga beli per liter', 'type' => 'angka', 'value' => $detail?->harga,
                    'hint' => 'Kosongkan untuk memakai harga beli default produk. Gunakan koma untuk desimal.'],
                ['name' => 'rit', 'label' => 'Rit', 'type' => 'angka', 'presisi' => true, 'desimal' => 2, 'value' => $detail?->rit,
                    'hint' => 'Kosongkan untuk menghitung rit dari jumlah liter.'],
            ],
        ];
    }

    public function update(Request $request, RencanaPembelian $rencana, DetailRencanaPembelian $detail)
    {
        return $this->save($request, $rencana, $detail);
    }

    private function save(Request $request, RencanaPembelian $rencana, ?DetailRencanaPembelian $detail = null)
    {
        $detail = ProdukRencana::simpan($request, $rencana, $detail);
        return redirect()->route('perencanaan.detail.show', [$rencana, $detail]);
    }

    public function destroy(RencanaPembelian $rencana, DetailRencanaPembelian $detail)
    {
        ProdukRencana::hapus($rencana, $detail);
        return redirect()->route('perencanaan.detail.index', $rencana);
    }


}
