<?php

namespace App\Http\Controllers;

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
        return Inertia::render('Show/Index', [
            'title' => 'Kitir',
            'backUrl' => route('menu.procurement'),
            'actions' => [['label' => 'Tambah Kitir', 'url' => route('kitir.create'), 'color' => 'primary', 'icon' => 'plus']],
            'tables' => [[
                'title' => 'Daftar Kitir',
                'columns' => ['Tanggal Kitir', 'Total Liter', 'Keterangan'],
                'rows' => Kitir::orderByDesc('tanggal')->get()->map(fn ($kitir) => [
                    ['label' => $kitir->tanggal, 'url' => route('kitir.show', $kitir)], $kitir->total, $kitir->keterangan,
                ]),
            ]],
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
                    $ordered = DetailRencanaPembelian::where('kitir_produk_id', $item->getKey())->sum('jumlah');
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
        $data = $request->validate(['tanggal' => 'required|date', 'keterangan' => 'nullable|string']);
        $id = Uuid::uuid4()->toString();
        DB::table('kitir')->insert($data + ['kitir_id' => $id, 'member_id' => $request->user()->member_id, 'total' => 0, 'created_at' => now(), 'updated_at' => now()]);
        return redirect()->route('kitir.show', $id);
    }

    public function update(Request $request, Kitir $kitir)
    {
        $kitir->update($request->validate(['tanggal' => 'required|date', 'keterangan' => 'nullable|string']));
        return redirect()->route('kitir.show', $kitir);
    }

    public function destroy(Kitir $kitir)
    {
        DB::transaction(function () use ($kitir) {
            $kitir = Kitir::lockForUpdate()->findOrFail($kitir->getKey());
            $items = $kitir->kitir_produk()->lockForUpdate()->get();
            if (DetailRencanaPembelian::whereIn('kitir_produk_id', $items->modelKeys())->exists()) {
                throw ValidationException::withMessages(['kitir' => 'Kitir sudah digunakan dalam rencana pembelian.']);
            }
            $kitir->delete();
        });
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
                ['name' => 'stok_lo', 'label' => 'Alokasi (liter)', 'type' => 'text', 'value' => $item?->stok_lo],
                ['name' => 'keterangan', 'label' => 'Keterangan', 'type' => 'textarea', 'value' => $item?->keterangan],
            ],
        ]);
    }

    public function saveProduk(Request $request, Kitir $kitir, ?KitirProduk $item = null)
    {
        $data = $request->validate([
            'produk_id' => ['required', Rule::exists('produk', 'produk_id')->where('is_subsidi', true)],
            'stok_lo' => 'required|numeric|decimal:0,6|gt:0|lt:10000000000',
            'keterangan' => 'nullable|string',
        ]);
        DB::transaction(function () use ($kitir, $item, $data) {
            $kitir = Kitir::lockForUpdate()->findOrFail($kitir->getKey());
            if ($item) {
                $item = $kitir->kitir_produk()->lockForUpdate()->findOrFail($item->getKey());
            }
            $orders = $item ? DetailRencanaPembelian::where('kitir_produk_id', $item->getKey()) : null;
            $ordered = $orders?->sum('jumlah') ?? 0;
            if ($item && $orders->exists() && $item->produk_id !== $data['produk_id']) {
                throw ValidationException::withMessages(['produk_id' => 'Produk sudah dipakai dalam rencana pembelian.']);
            }
            if ($data['stok_lo'] < $ordered) {
                throw ValidationException::withMessages(['stok_lo' => 'Alokasi lebih kecil daripada volume yang sudah dipesan.']);
            }
            $data += ['stok_rencana' => $ordered, 'stok_sisa' => round($data['stok_lo'] - $ordered, 6), 'updated_at' => now()];
            if ($item) {
                DB::table('kitir_produk')->where('kitir_produk_id', $item->getKey())->update($data);
            } else {
                DB::table('kitir_produk')->insert($data + ['kitir_id' => $kitir->getKey(), 'kitir_produk_id' => Uuid::uuid4()->toString(), 'created_at' => now()]);
            }
            $kitir->update(['total' => $kitir->kitir_produk()->sum('stok_lo')]);
        });
        return redirect()->route('kitir.show', $kitir);
    }

    public function destroyProduk(Kitir $kitir, KitirProduk $item)
    {
        DB::transaction(function () use ($kitir, $item) {
            $kitir = Kitir::lockForUpdate()->findOrFail($kitir->getKey());
            $item = $kitir->kitir_produk()->lockForUpdate()->findOrFail($item->getKey());
            if (DetailRencanaPembelian::where('kitir_produk_id', $item->getKey())->exists()) {
                throw ValidationException::withMessages(['kitir' => 'Produk Kitir sudah digunakan dalam rencana pembelian.']);
            }
            $item->delete();
            $kitir->update(['total' => $kitir->kitir_produk()->sum('stok_lo')]);
        });
        return redirect()->route('kitir.show', $kitir);
    }
}
