<?php

namespace App\Support;

class Upload
{
    /** Batas ukuran gambar/lampiran: 5 MB. Samakan dengan MAKS_UNGGAH_KB di mobile/src/utils/unggah.js. */
    public const MAKS_KB = 5120;

    /**
     * Batas unggah efektif (KB) = 5 MB, atau lebih kecil jika php.ini membatasinya
     * (upload_max_filesize & post_max_size; di Docker: docker/php/uploads.ini).
     * Dipakai rule validasi server DAN dibagikan ke FileDropzone via Inertia.
     */
    public static function maxKb(): int
    {
        return (int) floor(min(
            self::MAKS_KB * 1024,
            self::toBytes(ini_get('upload_max_filesize')),
            self::toBytes(ini_get('post_max_size'))
        ) / 1024);
    }

    private static function toBytes(string $val): float
    {
        $val = trim($val);
        $unit = strtolower(substr($val, -1));
        $num = (float) $val;

        return match ($unit) {
            'g' => $num * 1024 ** 3,
            'm' => $num * 1024 ** 2,
            'k' => $num * 1024,
            default => $num,
        };
    }
}
