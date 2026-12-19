<?php

namespace App\Support;

use App\Models\UserLogin;

class KualitasMinyakAkses
{
    public static function menyetujui(?UserLogin $user): bool
    {
        return self::jabatan($user, [Peran::ADMINISTRASI, Peran::MANAJER]);
    }

    public static function mencatat(?UserLogin $user): bool
    {
        return self::jabatan($user, [Peran::ADMINISTRASI, Peran::MANAJER, Peran::OPERATOR]);
    }

    private static function jabatan(?UserLogin $user, array $nama): bool
    {
        $nama = array_map('mb_strtolower', $nama);

        return $user?->member?->jabatan->contains(
            fn ($jabatan) => in_array(mb_strtolower(trim($jabatan->nama_jabatan)), $nama, true)
        ) ?? false;
    }
}
