<?php

namespace App\Support;

use App\Models\UserLogin;

/** Nama level mengikuti master level dan jabatan SPBU. */
final class Peran
{
    public const SUPER_ADMIN = 'Super Admin';
    public const MANAJER = 'Manajer / Penanggung Jawab Operasional SPBU/ Pengawas';
    public const ADMINISTRASI = 'Administrasi';
    public const OPERATOR = 'Operator';
    public const PENGELOLA = [self::SUPER_ADMIN, self::MANAJER, 'Supervisor', self::ADMINISTRASI];
    public const DIREKSI = ['Komisaris', 'Direktur Utama', 'Direktur'];
    public const MANAJEMEN = [...self::PENGELOLA, ...self::DIREKSI];

    public static function level(?UserLogin $user): ?string
    {
        return $user?->member?->jabatan->first()?->level?->nama_level;
    }

    public static function pengelola(): bool
    {
        return in_array(self::level(auth()->user()), self::PENGELOLA, true);
    }

    public static function manajemen(): bool
    {
        return in_array(self::level(auth()->user()), self::MANAJEMEN, true);
    }

    public static function administrasi(): bool
    {
        return self::level(auth()->user()) === self::ADMINISTRASI;
    }

    public static function topManajemen(): bool
    {
        return auth()->user()?->member?->jabatan->first()?->level?->divisi?->nama_divisi === 'Top Manajemen';
    }
}
