<?php

namespace App\Support;

use App\Models\Member;

/**
 * Aturan hak akses menu aplikasi mobile.
 *
 * Kelas ini satu-satunya sumber kebenaran: dipakai middleware
 * EnsureAksesPenuh di server, dan dikirim ke klien sebagai flag
 * `akses_penuh` lewat MobileProfile supaya aplikasi tidak menyalin daftarnya.
 */
class Akses
{
    /**
     * Jabatan yang boleh membuka seluruh menu (Procurement, Master Data,
     * Konfigurasi). Perbandingan tidak peka huruf besar/kecil.
     */
    public const JABATAN_PENUH = [
        Peran::SUPER_ADMIN,
        ...Peran::DIREKSI,
        Peran::ADMINISTRASI,
        Peran::MANAJER,
    ];

    /**
     * Menu untuk pegawai di luar daftar di atas: Beranda, Jadwal, dan Profil.
     */
    public const MENU_DASAR = ['Beranda', 'Jadwal', 'Profil'];

    /**
     * Divisi yang anggotanya TIDAK menjalani jadwal kerja & absensi —
     * mereka stakeholder, bukan pelaksana operasional. Menu Jadwal
     * disembunyikan dan Beranda tidak menampilkan blok shift/absensi.
     *
     * Perbandingan tidak peka huruf besar/kecil.
     */
    public const DIVISI_TANPA_JADWAL = ['top manajemen'];

    /**
     * Satu pegawai bisa memegang lebih dari satu jabatan; cukup salah satunya
     * masuk daftar untuk mendapat akses penuh.
     */
    public static function penuh(?Member $member): bool
    {
        if (is_null($member)) {
            return false;
        }

        foreach ($member->jabatan as $jabatan) {
            if (self::jabatanPenuh($jabatan->nama_jabatan)) {
                return true;
            }
        }

        return false;
    }

    /**
     * Benar bila pegawai berada di divisi yang tidak menjalani jadwal kerja.
     * Ditentukan lewat jabatan -> level -> divisi.
     */
    public static function tanpaJadwal(?Member $member): bool
    {
        if (is_null($member)) {
            return false;
        }

        foreach ($member->jabatan as $jabatan) {
            $divisi = $jabatan->level?->divisi?->nama_divisi;

            if (! is_null($divisi)
                && in_array(mb_strtolower(trim($divisi)), self::DIVISI_TANPA_JADWAL, true)) {
                return true;
            }
        }

        return false;
    }

    public static function jabatanPenuh(?string $namaJabatan): bool
    {
        if (is_null($namaJabatan)) {
            return false;
        }

        return in_array(mb_strtolower(trim($namaJabatan)), array_map('mb_strtolower', self::JABATAN_PENUH), true);
    }
}
