<?php

namespace App\Http\Controllers\Api\V1\Procurement;

use App\Models\Kitir;
use App\Models\KitirProduk;
use App\Models\Produk;
use App\Support\ApiResponse;
use App\Support\Procurement\AlokasiKitir;
use Illuminate\Http\Request;

class KitirController extends ProcurementController
{
    public function index(Request $request)
    {
        $items = Kitir::when($request->filled('cari'), fn ($q) => $q->whereRaw('LOWER(keterangan) LIKE ? OR CAST(tanggal AS TEXT) LIKE ?',
            ['%'.mb_strtolower($request->cari).'%', '%'.$request->cari.'%']))
            ->orderByDesc('tanggal')->orderBy('kitir_id')->paginate(25);

        return ApiResponse::paginated($items, fn ($k) => ['id' => $k->getKey(), 'judul' => 'Kitir '.$k->tanggal,
            'subjudul' => round($k->total, 6).' L · '.$k->keterangan]);
    }

    public function show(Kitir $kitir)
    {
        $produk = Produk::where('is_subsidi', true)->where('is_aktif', true)->orderBy('nama_produk')->get();

        return ApiResponse::ok(['tanggal' => $kitir->tanggal, 'keterangan' => $kitir->keterangan,
            'produk' => $produk->map(fn ($p) => ['value' => $p->getKey(), 'label' => $p->nama_produk]),
            'items' => $kitir->kitir_produk()->get()->map(fn ($i) => [
                'id' => $i->getKey(), 'produk_id' => $i->produk_id, 'nama' => $produk->find($i->produk_id)?->nama_produk ?? 'Produk nonaktif',
                'stok_lo' => $i->stok_lo, 'sisa' => $i->stok_sisa, 'keterangan' => $i->keterangan,
            ]),
        ]);
    }

    public function store(Request $request)
    {
        return ApiResponse::ok(['id' => AlokasiKitir::buat($request)], 'Kitir dibuat.', 201);
    }

    public function update(Request $request, Kitir $kitir)
    {
        AlokasiKitir::ubah($request, $kitir);

        return ApiResponse::ok();
    }

    public function destroy(Kitir $kitir)
    {
        AlokasiKitir::hapus($kitir);

        return ApiResponse::ok();
    }

    public function produk(Request $request, Kitir $kitir, ?KitirProduk $item = null)
    {
        AlokasiKitir::simpanProduk($request, $kitir, $item);

        return ApiResponse::ok();
    }

    public function hapus(Kitir $kitir, KitirProduk $item)
    {
        AlokasiKitir::hapusProduk($kitir, $item);

        return ApiResponse::ok();
    }
}
