<?php

namespace App\Http\Controllers;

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
                ->addColumn('nama_produk', fn ($row) => $row->produk?->nama_produk)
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
                ['label' => 'Produk', 'value' => optional($detail->produk()->first())->nama_produk],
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
        $ordered = DetailRencanaPembelian::whereIn('kitir_produk_id', $kitirProducts->modelKeys())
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
                ['name' => 'jumlah', 'label' => 'Jumlah (liter)', 'type' => 'text', 'value' => $detail?->jumlah],
                ['name' => 'harga', 'label' => 'Harga beli per liter', 'type' => 'text', 'value' => $detail?->harga,
                    'hint' => 'Kosongkan untuk memakai harga beli default produk. Gunakan titik untuk desimal.'],
                ['name' => 'rit', 'label' => 'Rit', 'type' => 'text', 'value' => $detail?->rit,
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
        $data = $request->validate([
            'jenis' => 'required|in:subsidi,nonsubsidi',
            'tanggal_kitir' => 'exclude_unless:jenis,subsidi|required|date_format:Y-m-d',
            'kitir_produk_id' => 'exclude_unless:jenis,subsidi|required|uuid',
            'produk_id' => 'exclude_unless:jenis,nonsubsidi|required|uuid',
            'jumlah' => 'required|numeric|decimal:0,6|gt:0|lt:8000000',
            'harga' => 'nullable|numeric|decimal:0,6|min:0|lt:10000000000',
            'rit' => 'nullable|numeric|decimal:0,2|gt:0|lt:10000',
        ]);
        $detail = DB::transaction(function () use ($rencana, $detail, $data) {
            $rencana = RencanaPembelian::lockForUpdate()->findOrFail($rencana->getKey());
            abort_if($rencana->is_confirmation, 409);
            $detail = $detail ? $rencana->detail_rencana_pembelian()->findOrFail($detail->getKey()) : null;
            $kitirId = $data['kitir_produk_id'] ?? null;
            $items = KitirProduk::whereIn('kitir_produk_id', array_filter([$detail?->kitir_produk_id, $kitirId]))
                ->orderBy('kitir_produk_id')->lockForUpdate()->get();
            $item = $items->find($kitirId);
            if ($kitirId && (! $item || $item->kitir?->tanggal !== $data['tanggal_kitir'])) {
                throw ValidationException::withMessages(['kitir_produk_id' => 'Pilih produk dari tanggal Kitir yang dipilih.']);
            }
            $product = Produk::where('spbu_id', $rencana->spbu_id)->where('is_aktif', true)
                ->where('is_subsidi', $data['jenis'] === 'subsidi')->find($item?->produk_id ?? ($data['produk_id'] ?? null));
            if (! $product) {
                throw ValidationException::withMessages([($kitirId ? 'kitir_produk_id' : 'produk_id') => 'Produk ini tidak tersedia untuk SPBU dan jenis yang dipilih.']);
            }
            if ($item) {
                $used = DetailRencanaPembelian::where('kitir_produk_id', $kitirId)
                    ->when($detail, fn ($query) => $query->whereKeyNot($detail->getKey()))->sum('jumlah');
                if ($data['jumlah'] > round($item->stok_lo - $used, 6)) {
                    throw ValidationException::withMessages(['jumlah' => 'Jumlah melebihi sisa alokasi produk Kitir.']);
                }
            } elseif (collect(Schema::getColumns('detail_rencana_pembelian'))->firstWhere('name', 'kitir_produk_id')['nullable'] === false) {
                throw ValidationException::withMessages(['produk_id' => 'Database masih mewajibkan Kitir. Kolom kitir_produk_id perlu mengizinkan NULL untuk produk nonsubsidi.']);
            }
            $price = $data['harga'] ?? $product->harga()->where('is_default', true)->value('harga_beli') ?? 0;
            $total = $price * $data['jumlah'];
            if ($total >= 10000000000) {
                throw ValidationException::withMessages(['harga' => 'Total harga melebihi batas nilai pembelian.']);
            }
            $values = [
                'produk_id' => $product->getKey(), 'kitir_produk_id' => $kitirId, 'jumlah' => $data['jumlah'],
                'satuan_jumlah' => 'liter', 'rit' => $data['rit'] ?? ceil($data['jumlah'] / 8000),
                'harga' => $price, 'total_harga' => $total,
                'is_confirmation' => false, 'delivery' => false,
            ];
            if ($detail) {
                $detail->update($values);
            } else {
                $detail = $rencana->detail_rencana_pembelian()->create($values);
            }
            $this->recalculate($rencana, $items);
            return $detail;
        });
        return redirect()->route('perencanaan.detail.show', [$rencana, $detail]);
    }

    public function destroy(RencanaPembelian $rencana, DetailRencanaPembelian $detail)
    {
        DB::transaction(function () use ($rencana, $detail) {
            $rencana = RencanaPembelian::lockForUpdate()->findOrFail($rencana->getKey());
            abort_if($rencana->is_confirmation, 409);
            $detail = $rencana->detail_rencana_pembelian()->findOrFail($detail->getKey());
            $items = KitirProduk::whereKey(array_filter([$detail->kitir_produk_id]))->lockForUpdate()->get();
            $detail->delete();
            $this->recalculate($rencana, $items);
        });
        return redirect()->route('perencanaan.detail.index', $rencana);
    }

    private function recalculate(RencanaPembelian $rencana, $items): void
    {
        $rencana->update(['grand_total' => $rencana->detail_rencana_pembelian()->sum('total_harga')]);
        foreach ($items as $item) {
            $used = DetailRencanaPembelian::where('kitir_produk_id', $item->getKey())->sum('jumlah');
            $item->update(['stok_rencana' => $used, 'stok_sisa' => round($item->stok_lo - $used, 6)]);
        }
    }
}
