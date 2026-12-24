<?php

namespace App\Support\Procurement;

use App\Models\DetailRencanaPembelian;
use App\Models\Kitir;
use App\Models\KitirProduk;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Ramsey\Uuid\Uuid;

final class AlokasiKitir
{
    public static function buat(Request $request)
    {
        $data = $request->validate(['tanggal' => 'required|date', 'keterangan' => 'nullable|string']);
        $id = Uuid::uuid4()->toString();
        DB::table('kitir')->insert($data + ['kitir_id' => $id, 'member_id' => $request->user()->member_id, 'total' => 0, 'created_at' => now(), 'updated_at' => now()]);

        return $id;
    }

    public static function ubah(Request $request, Kitir $kitir)
    {
        $kitir->update($request->validate(['tanggal' => 'required|date', 'keterangan' => 'nullable|string']));
    }

    public static function hapus(Kitir $kitir)
    {
        DB::transaction(function () use ($kitir) {
            $kitir = Kitir::lockForUpdate()->findOrFail($kitir->getKey());
            $items = $kitir->kitir_produk()->lockForUpdate()->get();
            if (DetailRencanaPembelian::whereIn('kitir_produk_id', $items->modelKeys())->exists()) {
                throw ValidationException::withMessages(['kitir' => 'Kitir sudah digunakan dalam rencana pembelian.']);
            }
            $kitir->delete();
        });
    }

    public static function simpanProduk(Request $request, Kitir $kitir, ?KitirProduk $item = null)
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
            $ordered = $orders?->clone()->lanjut()->sum('jumlah') ?? 0;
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
    }

    public static function hapusProduk(Kitir $kitir, KitirProduk $item)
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
    }
}
