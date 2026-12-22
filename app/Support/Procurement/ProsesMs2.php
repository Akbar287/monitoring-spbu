<?php

namespace App\Support\Procurement;

use App\Models\JamKerja;
use App\Models\Ms2;
use App\Models\RencanaPembelian;
use App\Models\StatusPurchase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class ProsesMs2
{
    public static function simpanKode(Request $request, Ms2 $ms2)
    {
        DB::transaction(function () use ($request, $ms2) {
            $rencana = RencanaPembelian::lockForUpdate()->findOrFail($ms2->rencana_pembelian_id);
            $ms2 = Ms2::lockForUpdate()->findOrFail($ms2->getKey());
            abort_if($ms2->is_done || $rencana->status_purchase?->nama_status !== 'MS2', 409);
            $shifts = self::shifts($rencana);
            $items = $rencana->detail_rencana_pembelian()->with('produk.stok_inventory')->get();
            $sms = [];
            $spbu = preg_split('/\s+/', trim((string) $rencana->spbu?->nama_spbu));
            foreach ($items as $item) {
                $key = 'shift_'.$item->getKey();
                $id = $request->validate([$key => 'required|uuid'])[$key];
                $shift = $shifts->get($id);
                if (! $shift || ! $item->produk?->singkatan || ! $item->produk?->stok_inventory) {
                    throw ValidationException::withMessages([$key => 'Periksa shift, singkatan produk, dan stok dombak sebelum membuat SMS.']);
                }
                $stock = number_format($item->produk->stok_inventory->stok, 0, '.', '');
                $volume = $item->jumlah / 1000;
                $sms[] = 'Stok '.($spbu[1] ?? $spbu[0]).' '.$item->produk->singkatan.$stock
                    .'-'.$volume.'-0-'.$shift->urutan.':'.$volume;
                $ms2->detail_rencana_pembelian_ms2()->updateOrCreate(
                    ['detail_rencana_pembelian_id' => $item->getKey()],
                    ['jam_kerja_id' => $id, 'is_delivery' => false]
                );
            }
            $ms2->update(['kode_sms' => implode(' ', $sms)]);
        });
    }

    public static function lanjut(Ms2 $ms2)
    {
        $rencana = DB::transaction(function () use ($ms2) {
            $rencana = RencanaPembelian::lockForUpdate()->findOrFail($ms2->rencana_pembelian_id);
            $ms2 = Ms2::lockForUpdate()->findOrFail($ms2->getKey());
            abort_unless($ms2->kode_sms, 409);
            if (! $ms2->is_done) {
                abort_unless($rencana->status_purchase?->nama_status === 'MS2', 409);
                $rencana->update(['status_purchase_id' => StatusPurchase::where('nama_status', 'Pembayaran')->firstOrFail()->getKey()]);
                $ms2->update(['is_done' => true]);
            }

            return $rencana;
        });

        return $rencana;
    }

    public static function shifts(RencanaPembelian $rencana)
    {
        return JamKerja::where('spbu_id', $rencana->spbu_id)->orderBy('urutan')->get()->keyBy('jam_kerja_id');
    }
}
