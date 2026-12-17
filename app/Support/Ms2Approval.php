<?php

namespace App\Support;

use App\Models\Ms2;
use App\Models\RencanaPembelian;
use App\Models\StatusPurchase;

class Ms2Approval
{
    // The caller locks the purchase plan in the transaction that approves it.
    public static function start(RencanaPembelian $rencana, string $memberId): Ms2
    {
        $tanggal = today()->toDateString();
        $ms2 = Ms2::where('rencana_pembelian_id', $rencana->getKey())->first() ?? new Ms2();
        $ms2->rencana_pembelian_id = $rencana->getKey();
        $ms2->fill([
            'member_id' => $memberId,
            'tanggal' => $tanggal,
            'is_done' => false,
            'kode_sms' => null,
        ])->save();
        $ms2->detail_rencana_pembelian_ms2()->delete();

        $rencana->update([
            'tanggal_pembelian' => $tanggal,
            'status_purchase_id' => StatusPurchase::where('nama_status', 'MS2')->firstOrFail()->getKey(),
        ]);

        return $ms2;
    }
}
