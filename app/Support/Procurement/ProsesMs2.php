<?php

namespace App\Support\Procurement;

use App\Models\DetailRencanaPembelian;
use App\Models\JamKerja;
use App\Models\Ms2;
use App\Models\RencanaPembelian;
use App\Models\StatusPurchase;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class ProsesMs2
{
    private const SHIFT_BAWAAN = 3;

    public static function simpanKode(Request $request, Ms2 $ms2)
    {
        DB::transaction(function () use ($request, $ms2) {
            $rencana = RencanaPembelian::lockForUpdate()->findOrFail($ms2->rencana_pembelian_id);
            $ms2 = Ms2::lockForUpdate()->findOrFail($ms2->getKey());
            abort_if($ms2->is_done || $rencana->status_purchase?->nama_status !== 'MS2', 409);
            $items = $rencana->detail_rencana_pembelian()->lanjut()->with('produk.stok_inventory')->get();
            $pilihan = [];
            foreach ($items as $item) {
                $key = 'shift_'.$item->getKey();
                $pilihan[$item->getKey()] = $request->validate([$key => 'required|uuid'])[$key];
            }
            $kode = self::susunKode($rencana, $items, $pilihan);
            foreach ($pilihan as $detail => $shift) {
                $ms2->detail_rencana_pembelian_ms2()->updateOrCreate(
                    ['detail_rencana_pembelian_id' => $detail],
                    ['jam_kerja_id' => $shift, 'is_delivery' => false]
                );
            }
            $ms2->update(['kode_sms' => $kode]);
        });
    }

    /** Susun ulang kode SMS yang sudah ada setelah pilihan produk berubah di tahap Pembayaran. */
    public static function perbaruiKode(RencanaPembelian $rencana, DetailRencanaPembelian $berubah): void
    {
        $ms2 = Ms2::where('rencana_pembelian_id', $rencana->getKey())->lockForUpdate()->first();
        if (! $ms2?->kode_sms) {
            return;
        }
        $items = $rencana->detail_rencana_pembelian()->lanjut()->with('produk.stok_inventory')->get();
        $pilihan = $ms2->detail_rencana_pembelian_ms2()->pluck('jam_kerja_id', 'detail_rencana_pembelian_id')->all();
        if ($berubah->is_lanjut_bayar && ! isset($pilihan[$berubah->getKey()])) {
            throw ValidationException::withMessages(['produk' => 'Produk ini tidak ikut dalam MS2 terakhir. Buat rencana pembelian baru untuk membelinya.']);
        }
        // Data impor menyimpan kode tanpa shift per produk, jadi kodenya tidak bisa disusun ulang.
        if ($items->contains(fn ($item) => ! isset($pilihan[$item->getKey()]))) {
            return;
        }
        try {
            $ms2->update(['kode_sms' => self::susunKode($rencana, $items, $pilihan)]);
        } catch (ValidationException) {
            throw ValidationException::withMessages(['produk' => 'Kode SMS MS2 tidak bisa diperbarui. Periksa shift, singkatan produk, dan stok dombak produk yang lanjut.']);
        }
    }

    /** @param array<string, string> $pilihan jam kerja untuk setiap detail pembelian */
    private static function susunKode(RencanaPembelian $rencana, $items, array $pilihan): string
    {
        $shifts = self::shifts($rencana);
        $spbu = preg_split('/\s+/', trim((string) $rencana->spbu?->nama_spbu));

        return $items->map(function ($item) use ($shifts, $spbu, $pilihan) {
            $shift = $shifts->get($pilihan[$item->getKey()]);
            if (! $shift || ! $item->produk?->singkatan || ! $item->produk?->stok_inventory) {
                throw ValidationException::withMessages(['shift_'.$item->getKey() => 'Periksa shift, singkatan produk, dan stok dombak sebelum membuat SMS.']);
            }
            $stock = number_format($item->produk->stok_inventory->stok, 0, '.', '');
            $volume = $item->jumlah / 1000;

            return 'Stok '.($spbu[1] ?? $spbu[0]).' '.$item->produk->singkatan.$stock
                .'-'.$volume.'-0-'.$shift->urutan.':'.$volume;
        })->implode(' ');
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

    /** Shift yang tersimpan per produk; yang belum dipilih memakai bawaan shift 3. */
    public static function shiftTerpilih(Ms2 $ms2, $shifts): callable
    {
        $tersimpan = $ms2->detail_rencana_pembelian_ms2()->pluck('jam_kerja_id', 'detail_rencana_pembelian_id');
        $bawaan = $shifts->firstWhere('urutan', self::SHIFT_BAWAAN)?->getKey();

        return fn ($detail) => $tersimpan[$detail->getKey()] ?? $bawaan;
    }

    public static function shifts(RencanaPembelian $rencana)
    {
        return JamKerja::where('spbu_id', $rencana->spbu_id)->orderBy('urutan')->get()->keyBy('jam_kerja_id');
    }
}
