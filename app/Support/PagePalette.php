<?php

namespace App\Support;

final class PagePalette
{
    // Pasangan hue HSL untuk halaman ringkasan dan beberapa halaman khusus.
    private const HUES = [
        'home' => [213, 264],
        '/' => [204, 233],
        'login' => [219, 274],
        'kategori' => [262, 306],
        'tag' => [178, 215],
        'user' => [202, 265],
        '{post}' => [237, 289],
        'master' => [266, 315],
        'master/aset' => [198, 264],
        'procurement' => [26, 352],
        'stok' => [151, 185],
        'stok/volume-dombak' => [184, 224],
        'tera' => [355, 27],
        'setoran' => [333, 287],
        'financial' => [174, 216],
        'artikel' => [291, 340],
        'jadwal_absensi' => [231, 191],
        'kehadiran' => [41, 13],
        'konfigurasi' => [247, 199],
        'profil' => [199, 161],
        'notifikasi' => [12, 327],
    ];

    public static function forUri(string $uri): array
    {
        $module = explode('/', $uri, 2)[0];
        [$primary, $secondary] = self::HUES[$uri] ?? self::HUES[$module] ?? self::HUES['home'];

        // Gunakan pola rute Laravel agar ID data dan parameter pencarian tidak mengubah warna.
        if (! isset(self::HUES[$uri])) {
            $offset = crc32($uri) % 37 - 18;
            $primary = ($primary + $offset + 360) % 360;
            $secondary = ($secondary - $offset + 360) % 360;
        }

        return ['primary' => $primary, 'secondary' => $secondary];
    }
}
