<?php

namespace App\Support\Procurement;

use App\Models\Ms2;
use App\Models\RencanaPembelian;
use App\Models\StatusPurchase;
use App\Support\Ms2Approval;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class PembelianLama
{
    public static function lanjut(RencanaPembelian $pembelian)
    {
        $ms2 = DB::transaction(function () use ($pembelian) {
            $pembelian = RencanaPembelian::lockForUpdate()->findOrFail($pembelian->getKey());
            abort_unless(in_array($pembelian->status_purchase?->nama_status, ['Pembelian', 'MS2'], true), 409);
            if (! $pembelian->detail_rencana_pembelian()->exists()) {
                throw ValidationException::withMessages(['produk' => 'Tambahkan produk sebelum mengonfirmasi pembelian.']);
            }

            return $pembelian->status_purchase?->nama_status === 'Pembelian'
                ? Ms2Approval::start($pembelian, auth()->user()->member_id)
                : Ms2::where('rencana_pembelian_id', $pembelian->getKey())->firstOrFail();
        });

        return $ms2;
    }

    public static function kembalikan(RencanaPembelian $pembelian)
    {
        abort_unless($pembelian->status_purchase?->nama_status === 'Pembelian', 409);
        $status = StatusPurchase::where('nama_status', 'Rencana')->first();
        $pembelian->update([
            'status_purchase_id' => $status->status_purchase_id,
            'is_confirmation' => 1,
            'is_denied' => 1,
        ]);
    }
}
