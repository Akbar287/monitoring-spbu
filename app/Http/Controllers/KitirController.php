<?php

namespace App\Http\Controllers;

use App\Support\Procurement\AlokasiKitir;

use App\Models\DetailRencanaPembelian;
use App\Models\Kitir;
use App\Models\KitirProduk;
use App\Models\Produk;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Ramsey\Uuid\Uuid;

class KitirController extends Controller
{
    public function index()
    {
        return Inertia::render('Table/Index', [
            'title' => 'Kitir',
            'breadcrumbs' => [['label' => 'Procurement', 'url' => route('menu.procurement')]],
            'createUrl' => route('kitir.create'),
            'createLabel' => 'Tambah Kitir',
            'table' => [
                'columns' => [
                    ['label' => 'Tanggal Kitir', 'data' => 'tanggal', 'format' => 'date', 'defaultSort' => 'desc', 'link' => 'detailUrl'],
                    ['label' => 'Total Liter', 'data' => 'total', 'format' => 'number'],
                    ['label' => 'Keterangan', 'data' => 'keterangan'],
                    ['label' => 'Aksi', 'data' => 'detailUrl', 'orderable' => false, 'searchable' => false],
                ],
                'rows' => Kitir::orderByDesc('tanggal')->get()->map(fn ($kitir) => [
                    'tanggal' => $kitir->tanggal,
                    'total' => $kitir->total,
                    'keterangan' => $kitir->keterangan,
                    'detailUrl' => route('kitir.show', $kitir),
                ]),
            ],
        ]);
    }

    public function show(Kitir $kitir)
    {
        return Inertia::render('Show/Index', [
            'title' => 'Kitir ' . $kitir->tanggal,
            'backUrl' => route('kitir.index'),
            'fields' => [['label' => 'Keterangan', 'value' => $kitir->keterangan]],
            'actions' => [
                ['label' => 'Ubah Kitir', 'url' => route('kitir.edit', $kitir), 'color' => 'success', 'icon' => 'pen'],
                ['label' => 'Tambah Produk', 'url' => route('kitir.produk.create', $kitir), 'color' => 'primary', 'icon' => 'plus'],
            ],
            'deleteUrl' => route('kitir.destroy', $kitir),
            'tables' => [[
                'title' => 'Produk Kitir',
                'columns' => ['Produk', 'Alokasi (L)', 'Dipesan (L)', 'Sisa (L)', 'Keterangan', 'Aksi'],
                'rows' => $kitir->kitir_produk()->get()->map(function ($item) use ($kitir) {
                    $ordered = DetailRencanaPembelian::lanjut()->where('kitir_produk_id', $item->getKey())->sum('jumlah');
                    return [
                        Produk::find($item->produk_id)?->nama_produk, $item->stok_lo, $ordered,
                        $item->stok_lo - $ordered, $item->keterangan,
                        ['label' => 'Ubah / Hapus', 'url' => route('kitir.produk.edit', [$kitir, $item])],
                    ];
                }),
            ]],
        ]);
    }

    public function create()
    {
        return Inertia::render('Form/Index', $this->formProps());
    }

    public function edit(Kitir $kitir)
    {
        return Inertia::render('Form/Index', $this->formProps($kitir));
    }

    private function formProps(?Kitir $kitir = null): array
    {
        return [
            'title' => $kitir ? 'Ubah Kitir' : 'Tambah Kitir',
            'backUrl' => $kitir ? route('kitir.show', $kitir) : route('kitir.index'),
            'method' => $kitir ? 'put' : 'post',
            'action' => $kitir ? route('kitir.update', $kitir) : route('kitir.store'),
            'fields' => [
                ['name' => 'tanggal', 'label' => 'Tanggal Kitir', 'type' => 'date', 'value' => $kitir?->tanggal],
                ['name' => 'keterangan', 'label' => 'Keterangan', 'type' => 'textarea', 'value' => $kitir?->keterangan],
            ],
        ];
    }

    public function store(Request $request)
    {
        $id = AlokasiKitir::buat($request);
        return redirect()->route('kitir.show', $id);
    }

    public function update(Request $request, Kitir $kitir)
    {
        AlokasiKitir::ubah($request, $kitir);
        return redirect()->route('kitir.show', $kitir);
    }

    public function destroy(Kitir $kitir)
    {
        AlokasiKitir::hapus($kitir);
        return redirect()->route('kitir.index');
    }

    public function produkForm(Kitir $kitir, ?KitirProduk $item = null)
    {
        abort_if($item && $item->kitir_id !== $kitir->getKey(), 404);
        return Inertia::render('Form/Index', [
            'title' => $item ? 'Ubah Produk Kitir' : 'Tambah Produk Kitir',
            'backUrl' => route('kitir.show', $kitir),
            'method' => $item ? 'put' : 'post',
            'action' => $item ? route('kitir.produk.update', [$kitir, $item]) : route('kitir.produk.store', $kitir),
            'deleteUrl' => $item ? route('kitir.produk.destroy', [$kitir, $item]) : null,
            'fields' => [
                ['name' => 'produk_id', 'label' => 'Produk Subsidi', 'type' => 'select', 'value' => $item?->produk_id,
                    'options' => Produk::where('is_subsidi', true)->orderBy('nama_produk')->get()->map(fn ($p) => ['value' => $p->getKey(), 'label' => $p->nama_produk])],
                ['name' => 'stok_lo', 'label' => 'Alokasi (liter)', 'type' => 'angka', 'value' => $item?->stok_lo],
                ['name' => 'keterangan', 'label' => 'Keterangan', 'type' => 'textarea', 'value' => $item?->keterangan],
            ],
        ]);
    }

    public function saveProduk(Request $request, Kitir $kitir, ?KitirProduk $item = null)
    {
        AlokasiKitir::simpanProduk($request, $kitir, $item);
        return redirect()->route('kitir.show', $kitir);
    }

    public function destroyProduk(Kitir $kitir, KitirProduk $item)
    {
        AlokasiKitir::hapusProduk($kitir, $item);
        return redirect()->route('kitir.show', $kitir);
    }
}
