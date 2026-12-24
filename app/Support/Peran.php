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

    /** Level yang boleh memberi atau membatalkan konfirmasi Pembayaran, Pengiriman, dan Setoran Bank. */
    public const KONFIRMASI_ADMIN = [self::ADMINISTRASI, 'Direktur', self::MANAJER, 'Supervisor', self::SUPER_ADMIN];
    public const KONFIRMASI_TOP = ['Komisaris', self::SUPER_ADMIN, 'Direktur Utama'];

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

    public static function konfirmasiAdmin(): bool
    {
        return self::salahSatu(self::KONFIRMASI_ADMIN);
    }

    public static function konfirmasiTop(): bool
    {
        return self::salahSatu(self::KONFIRMASI_TOP);
    }

    /** Tolak pengguna yang tidak berwenang. Kolom: is_confirmation_admin/top atau is_accepted_admin/top. */
    public static function wajibKonfirmasi(string $kolom): void
    {
        $admin = str_ends_with($kolom, '_admin');
        abort_unless($admin ? self::konfirmasiAdmin() : self::konfirmasiTop(), 403,
            'Jabatan Anda tidak berwenang untuk Konfirmasi '.($admin ? 'Admin.' : 'Top Manajemen.'));
    }

    /** Tindakan lain yang mengikuti kewenangan Konfirmasi Admin. */
    public static function wajibAdmin(string $tindakan): void
    {
        abort_unless(self::konfirmasiAdmin(), 403, 'Jabatan Anda tidak berwenang untuk '.$tindakan.'.');
    }

    /** Pegawai rangkap jabatan cukup memiliki salah satu level. */
    private static function salahSatu(array $level): bool
    {
        return auth()->user()?->member?->jabatan
            ->contains(fn ($jabatan) => in_array($jabatan->level?->nama_level, $level, true)) ?? false;
    }
}
