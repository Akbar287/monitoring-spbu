<?php

namespace App\Support\Procurement;

use App\Models\Ms2;
use App\Models\Pembayaran;
use App\Models\RencanaPembelian;
use App\Models\StatusPurchase;
use App\Support\Peran;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

final class KonfirmasiPembayaran
{
    public static function konfirmasi(RencanaPembelian $rencana, Pembayaran $pembayaran, string $field, bool $value)
    {
        abort_unless($pembayaran->ms2?->rencana_pembelian_id === $rencana->getKey(), 404);
        if ($field === 'is_confirmation_admin') {
            self::requirePJ();
            abort_unless(Peran::administrasi(), 403);
        } else {
            abort_unless(Peran::topManajemen(), 403);
        }
        DB::transaction(function () use ($rencana, $pembayaran, $field, $value) {
            $rencana = RencanaPembelian::lockForUpdate()->findOrFail($rencana->getKey());
            abort_unless(in_array($rencana->status_purchase?->nama_status, ['Pembayaran', 'Pengiriman'], true), 409);
            $pembayaran = Pembayaran::lockForUpdate()->findOrFail($pembayaran->getKey());
            if (! $value && $pembayaran->pengiriman()->exists()) {
                throw ValidationException::withMessages(['pembayaran' => 'Pembayaran sudah dipakai untuk pengiriman.']);
            }
            $pembayaran->update([$field => $value]);
        });
    }

    public static function tolak(RencanaPembelian $rencana)
    {
        self::requirePJ();
        DB::transaction(function () use ($rencana) {
            $rencana = RencanaPembelian::lockForUpdate()->findOrFail($rencana->getKey());
            abort_unless($rencana->status_purchase?->nama_status === 'Pembayaran', 409);
            if (self::payments($rencana)->where(fn ($q) => $q->where('is_confirmation_admin', true)->orWhere('is_confirmation_top', true))->exists()) {
                throw ValidationException::withMessages(['pembayaran' => 'Batalkan konfirmasi transaksi pembayaran terlebih dahulu.']);
            }
            $rencana->update([
                'status_purchase_id' => StatusPurchase::where('nama_status', 'Rencana')->firstOrFail()->getKey(),
                'is_confirmation' => true,
                'is_denied' => true,
            ]);
        });
    }

    public static function requirePJ(): void
    {
        abort_unless(Peran::pengelola(), 403);
    }

    public static function payments(RencanaPembelian $rencana)
    {
        return Pembayaran::whereIn('ms2_id', Ms2::where('rencana_pembelian_id', $rencana->getKey())->select('ms2_id'));
    }
}
