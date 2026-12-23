<?php

namespace App\Support;

class Navigation
{
    /**
     * Anak pertama tiap modul: link "Ringkasan" menuju halaman menu modul.
     * Deteksi SPA sekarang terpusat di HandleInertiaRequests + AppLayout.
     */
    private static function ringkasan(string $url, array $children): array
    {
        return array_merge(
            [['label' => 'Ringkasan', 'url' => $url, 'inertia' => true, 'exact' => true]],
            $children
        );
    }

    /**
     * Struktur menu sidebar berdasarkan level jabatan.
     * Active-state dihitung di sisi React lewat prefix-match URL,
     * jadi tidak perlu daftar nama route seperti di Blade.
     *
     * @return array<int, array{label:string,icon:string,url?:string,inertia?:bool,children?:array}>
     */
    public static function for(?string $level): array
    {
        $access = app(MenuAccess::class);
        $admin = MenuAccess::administrator(auth()->user());
        $menus = self::base($access->active() ? Peran::SUPER_ADMIN : $level);
        if ($admin) {
            $config = ['label' => 'Role & Permission', 'url' => route('role-permission.index')];
            $index = array_search(url('/konfigurasi'), array_column($menus, 'url'), true);
            if ($index === false) {
                $menus[] = ['label' => 'Konfigurasi', 'icon' => 'wrench', 'url' => url('/konfigurasi'), 'children' => [$config]];
            } else {
                $menus[$index]['children'][] = $config;
            }
        }
        if (! $access->active()) {
            return $menus;
        }

        $visible = [];
        foreach ($menus as $item) {
            if (isset($item['children'])) {
                if ($item['url'] === url('/procurement')) {
                    array_splice($item['children'], 3, 0, [['label' => 'Pembelian', 'url' => route('pembelian.index')]]);
                }
                $item['children'] = $access->filter($item['children']);
                if (! $item['children']) {
                    continue;
                }
            } elseif (! $access->filter([$item])) {
                continue;
            }
            $visible[] = $item;
        }

        return $visible;
    }

    public static function base(?string $level): array
    {
        $pengelola = in_array($level, Peran::PENGELOLA, true);
        $direksi = in_array($level, Peran::DIREKSI, true);
        $operator = $level === Peran::OPERATOR;
        $kehadiran = in_array($level, ['Keamanan', 'Kebersihan', 'Teknisi', 'Direktur'], true);

        $menu = [];

        $menu[] = ['label' => 'Dashboard', 'icon' => 'home', 'url' => url('/home')];

        if ($pengelola) {
            $menu[] = ['label' => 'Master Data', 'icon' => 'th', 'url' => url('/master'), 'children' => self::ringkasan(url('/master'), [
                ['label' => 'Aset', 'url' => url('/master/aset')],
                ['label' => 'Fasilitas', 'url' => url('/master/fasilitas')],
                ['label' => 'Produk', 'url' => url('/master/produk')],
                ['label' => 'Pegawai', 'url' => url('/master/member')],
                ['label' => 'Harga', 'url' => url('/master/harga')],
                ['label' => 'Dombak', 'url' => url('/master/dombak')],
                ['label' => 'Payung', 'url' => url('/master/payung')],
                ['label' => 'Dispenser', 'url' => url('/master/dispenser')],
                ['label' => 'Nozzle', 'url' => url('/master/nozzle')],
            ])];
        }

        if ($pengelola || $direksi || $operator) {
            $menu[] = ['label' => 'Procurement', 'icon' => 'filter', 'url' => url('/procurement'), 'children' => self::ringkasan(url('/procurement'), [
                ['label' => 'Kitir', 'url' => route('kitir.index')],
                ['label' => 'Perencanaan', 'url' => route('perencanaan.index')],
                ['label' => 'MS2', 'url' => route('ms2.produk.index')],
                ['label' => 'Pembayaran', 'url' => route('pembayaran.index')],
                ['label' => 'Pengiriman', 'url' => route('pengiriman.index')],
            ])];

            $stok = [];
            if (!$operator) {
                $stok[] = ['label' => 'Monitoring Stok', 'url' => url('/stok/monitoring')];
            }
            $stok[] = ['label' => 'Volume Dombak', 'url' => route('volume-dombak.index')];
            $stok[] = ['label' => 'Validasi Penerimaan', 'url' => route('validasi-penerimaan.index')];
            $stok[] = ['label' => 'Penerimaan BBM', 'url' => url('/stok/penerimaan')];
            $stok[] = ['label' => 'Stok Taking', 'url' => url('/stok/stok-taking')];
            $stok[] = ['label' => 'Stok Transfer', 'url' => url('/stok/stok-transfer')];
            $stok[] = ['label' => 'Stok Summary', 'url' => url('/stok/stok-summary')];
            $menu[] = ['label' => 'Manajemen Persediaan', 'icon' => 'tint', 'url' => url('/stok'), 'children' => self::ringkasan(url('/stok'), $stok)];

            $tera = $pengelola ? self::ringkasan(url('/tera'), [
                ['label' => 'Stok Peminjaman Tera', 'url' => url('/tera/stok-peminjaman')],
                ['label' => 'Stok Pengembalian Tera', 'url' => url('/tera/stok-pengembalian')],
            ]) : [];
            $tera[] = ['label' => 'Kualitas Minyak', 'url' => url('/tera/kualitas-minyak')];
            $menu[] = ['label' => 'Tera', 'icon' => 'upload', 'url' => url('/tera'), 'children' => $tera];

            $menu[] = ['label' => 'Totalisator', 'icon' => 'thermometer-full', 'url' => url('/stok/totalisator')];

            $menu[] = ['label' => 'Setoran', 'icon' => 'percent', 'url' => url('/setoran'), 'children' => self::ringkasan(url('/setoran'), [
                ['label' => 'Open Penjualan', 'url' => url('/setoran/open-penjualan')],
                ['label' => 'Penitipan Setoran', 'url' => url('/setoran/penitipan-setoran')],
                ['label' => 'Closing Penjualan', 'url' => url('/setoran/closing-penjualan')],
                ['label' => 'Setoran Bank', 'url' => url('/setoran/setoran-bank')],
            ])];
        }

        if ($pengelola) {
            $menu[] = ['label' => 'Artikel', 'icon' => 'newspaper', 'url' => url('/artikel'), 'children' => self::ringkasan(url('/artikel'), [
                ['label' => 'Kategori', 'url' => url('/artikel/kategori')],
                ['label' => 'Tag', 'url' => url('/artikel/tag')],
                ['label' => 'Post', 'url' => url('/artikel/post')],
            ])];
        }

        if ($pengelola || $direksi) {
            $menu[] = ['label' => 'Financial', 'icon' => 'file', 'url' => url('/financial'), 'children' => self::ringkasan(url('/financial'), [
                ['label' => 'COA (Master Akun)', 'url' => url('/financial/coa')],
                ['label' => 'Jurnal Umum', 'url' => url('/financial/jurnal')],
                ['label' => 'Saldo Awal', 'url' => url('/financial/saldo-awal')],
                ['label' => 'Tutup Buku', 'url' => url('/financial/tutup-buku')],
                ['label' => 'Petty Cash', 'url' => url('/financial/petty-cash')],
                ['label' => 'Rekap Pajak', 'url' => url('/financial/rekap-pajak')],
                ['label' => 'Margin', 'url' => url('/financial/margin')],
                ['label' => 'Laba Rugi', 'url' => url('/financial/laba-rugi')],
                ['label' => 'Neraca', 'url' => url('/financial/neraca')],
                ['label' => 'Buku Besar', 'url' => url('/financial/buku-besar')],
                ['label' => 'Neraca Saldo', 'url' => url('/financial/neraca-saldo')],
                ['label' => 'Arus Kas', 'url' => url('/financial/arus-kas')],
                ['label' => 'Perubahan Modal', 'url' => url('/financial/perubahan-modal')],
            ])];
        }

        if ($pengelola || $direksi || $operator) {
            $menu[] = ['label' => 'Jadwal & Absensi', 'icon' => 'calendar', 'url' => url('/jadwal_absensi'), 'children' => self::ringkasan(url('/jadwal_absensi'), [
                ['label' => 'Penjadwalan Pegawai', 'url' => route('jadwal-kerja.index')],
                ['label' => 'Absensi', 'url' => route('absensi.index')],
                ['label' => 'Laporan Rekap', 'url' => route('laporan-absensi.index')],
            ])];
        }

        if ($pengelola || $direksi) {
            $menu[] = ['label' => 'Konfigurasi', 'icon' => 'wrench', 'url' => url('/konfigurasi'), 'children' => self::ringkasan(url('/konfigurasi'), [
                ['label' => 'SPBU', 'url' => url('/konfigurasi/spbu')],
                ['label' => 'Divisi', 'url' => url('/konfigurasi/divisi')],
                ['label' => 'Level', 'url' => url('/konfigurasi/level')],
                ['label' => 'Jabatan', 'url' => url('/konfigurasi/jabatan')],
                ['label' => 'Pajak', 'url' => url('/konfigurasi/pajak')],
                ['label' => 'Hari', 'url' => url('/konfigurasi/hari')],
                ['label' => 'Jam Kerja', 'url' => url('/konfigurasi/jam_kerja')],
                ['label' => 'Validasi Penerimaan', 'url' => url('/konfigurasi/validasi-penerimaan')],
                ['label' => 'Import Excel', 'url' => url('/konfigurasi/import')],
            ])];
        }

        if ($operator || $kehadiran || $pengelola) {
            $menu[] = ['label' => 'Kehadiran', 'icon' => 'calendar-check', 'url' => route('menu.kehadiran')];
        }

        // Panduan pengisian awal. Tetap ditampilkan setelah set up ditutup agar
        // admin punya jalan kembali saat menyiapkan SPBU baru.
        if ($pengelola || $direksi) {
            $menu[] = ['label' => 'Set Up Awal', 'icon' => 'clipboard-check', 'url' => route('setup.index')];
        }

        return $menu;
    }
}
