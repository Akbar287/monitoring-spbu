<?php

namespace App\Support\Procurement;

use App\Models\DetailRencanaPembelian;
use App\Models\KitirProduk;
use App\Models\Produk;
use App\Models\RencanaPembelian;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Validation\ValidationException;

final class ProdukRencana
{
    public static function simpan(Request $request, RencanaPembelian $rencana, ?DetailRencanaPembelian $detail = null)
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
                $used = DetailRencanaPembelian::lanjut()->where('kitir_produk_id', $kitirId)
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
            self::recalculate($rencana, $items);

            return $detail;
        });

        return $detail;
    }

    public static function hapus(RencanaPembelian $rencana, DetailRencanaPembelian $detail)
    {
        DB::transaction(function () use ($rencana, $detail) {
            $rencana = RencanaPembelian::lockForUpdate()->findOrFail($rencana->getKey());
            abort_if($rencana->is_confirmation, 409);
            $detail = $rencana->detail_rencana_pembelian()->findOrFail($detail->getKey());
            $items = KitirProduk::whereKey(array_filter([$detail->kitir_produk_id]))->lockForUpdate()->get();
            $detail->delete();
            self::recalculate($rencana, $items);
        });
    }

    public static function recalculate(RencanaPembelian $rencana, $items): void
    {
        $rencana->update(['grand_total' => $rencana->detail_rencana_pembelian()->lanjut()->sum('total_harga')]);
        foreach ($items as $item) {
            $used = DetailRencanaPembelian::lanjut()->where('kitir_produk_id', $item->getKey())->sum('jumlah');
            $item->update(['stok_rencana' => $used, 'stok_sisa' => round($item->stok_lo - $used, 6)]);
        }
    }
}
