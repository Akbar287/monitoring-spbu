<?php

namespace App\Support\Procurement;

use App\Models\Ms2;
use App\Models\PajakPembelianLib;
use App\Models\RencanaPembelian;
use App\Support\Ms2Approval;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class ProsesRencana
{
    public static function hapus(RencanaPembelian $rencana)
    {
        DB::transaction(function () use ($rencana) {
            $rencana = RencanaPembelian::lockForUpdate()->findOrFail($rencana->getKey());
            abort_if($rencana->is_confirmation, 409);
            $ids = $rencana->detail_rencana_pembelian()->whereNotNull('kitir_produk_id')->pluck('kitir_produk_id');
            $kitirProducts = \App\Models\KitirProduk::whereKey($ids->all())->orderBy('kitir_produk_id')->lockForUpdate()->get();
            $rencana->delete();
            foreach ($kitirProducts as $item) {
                $used = \App\Models\DetailRencanaPembelian::lanjut()->where('kitir_produk_id', $item->getKey())->sum('jumlah');
                $item->update(['stok_rencana' => $used, 'stok_sisa' => round($item->stok_lo - $used, 6)]);
            }
        });
    }

    public static function konfirmasi(Request $request, RencanaPembelian $rencana)
    {
        $data = $request->validate([
            'jenis' => 'required|in:true,false',
            'keterangan' => 'nullable|string|required_if:jenis,false',
        ]);

        $ms2 = DB::transaction(function () use ($rencana, $data, $request) {
            $rencana = RencanaPembelian::lockForUpdate()->findOrFail($rencana->getKey());
            $status = $rencana->status_purchase?->nama_status;
            if ($data['jenis'] === 'true' && $status === 'MS2') {
                return Ms2::where('rencana_pembelian_id', $rencana->getKey())->firstOrFail();
            }
            abort_unless($status === 'Rencana', 409);
            if ($data['jenis'] === 'false') {
                $rencana->update(['is_confirmation' => true, 'is_denied' => true, 'keterangan_denied' => $data['keterangan']]);

                return null;
            }

            if (! $rencana->detail_rencana_pembelian()->lanjut()->exists()) {
                throw ValidationException::withMessages(['jenis' => 'Tambahkan produk sebelum menyetujui perencanaan.']);
            }
            $lib = PajakPembelianLib::where('is_aktif', true)->first();
            if (! $lib) {
                throw ValidationException::withMessages(['jenis' => 'Aktifkan tarif pajak pembelian sebelum menyetujui perencanaan.']);
            }
            $rencana->update([
                'is_confirmation' => true,
                'is_denied' => false,
                'keterangan_denied' => null,
            ]);
            $net = $rencana->grand_total;
            $ppn = $net * $lib->ppn / 100;
            $ppbkb = $net * $lib->ppbkb / 100;
            $pph = $net * $lib->pph / 100;
            $pajak = $rencana->pajak_pembelian()->firstOrNew();
            $pajak->fill([
                'pajak_pembelian_lib_id' => $lib->getKey(),
                'net_price' => $net, 'ppn' => $ppn, 'ppbkb' => $ppbkb, 'pph' => $pph,
                'total_amount' => $net + $ppn + $ppbkb + $pph,
            ])->save();

            return Ms2Approval::start($rencana, $request->user()->member_id);
        });

        return $ms2;
    }
}
