<?php

namespace App\Support;

use App\Models\Penjualan;
use Illuminate\Validation\ValidationException;

/** Syarat memindahkan setoran ke tahap Selesai, dipakai web dan API mobile. */
final class PenyelesaianSetoran
{
    public static function disetujui(Penjualan $penjualan): bool
    {
        return filter_var($penjualan->is_accepted_admin, FILTER_VALIDATE_BOOLEAN)
            && filter_var($penjualan->is_accepted_top, FILTER_VALIDATE_BOOLEAN);
    }

    public static function periksa(Penjualan $penjualan): void
    {
        Peran::wajibAdmin('menandai setoran Selesai');
        if (! self::disetujui($penjualan)) {
            throw ValidationException::withMessages([
                'setoran' => 'Setoran belum bisa ditandai Selesai. Tunggu persetujuan Admin dan Top Manajemen.',
            ]);
        }
    }
}
