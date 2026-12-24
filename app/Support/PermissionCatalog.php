<?php

namespace App\Support;

use Illuminate\Routing\Route;
use Illuminate\Support\Str;

final class PermissionCatalog
{
    public const OPTIONS = ['Tolak', 'Lihat', 'Kelola'];

    public const ADMIN = 'konfigurasi/role-permission';

    public static function channels(): array
    {
        return ['Web' => self::web(), 'Mobile' => self::mobile()];
    }

    /** Kunci permanen memakai URI rute, bukan urutan kolom Excel. */
    public static function web(): array
    {
        $menus = ['profil' => ['Akun', 'Profil'], 'notifikasi' => ['Akun', 'Notifikasi']];
        foreach (Navigation::base(Peran::SUPER_ADMIN) as $group) {
            foreach ($group['children'] ?? [$group] as $item) {
                $key = self::keyFromUrl($item['url']);
                $menus[$key] = [isset($group['children']) ? $group['label'] : 'Umum', $item['label']];
                if ($key === 'procurement/perencanaan') {
                    $menus['procurement/pembelian'] = ['Procurement', 'Pembelian'];
                }
                if ($key === 'stok/monitoring') {
                    $menus['konversi'] = ['Manajemen Persediaan', 'Referensi dombak dan konversi'];
                }
            }
        }

        return $menus;
    }

    public static function mobile(): array
    {
        $web = self::web();
        $menus = [
            'dashboard' => ['Umum', 'Beranda'], 'profil' => ['Akun', 'Profil'],
            'notifikasi' => ['Akun', 'Notifikasi'], 'jadwal' => ['Kehadiran', 'Jadwal pribadi'],
            'kehadiran' => ['Kehadiran', 'Masuk dan pulang'],
            'referensi/stok' => ['Referensi', 'Stok'], 'referensi/harga' => ['Referensi', 'Harga'],
            'opsi' => ['Referensi', 'Pilihan formulir'], 'analitik' => ['Umum', 'Analitik'],
        ];
        foreach ($web as $key => $item) {
            if (Str::startsWith($key, ['master/', 'konfigurasi/', 'procurement/'])
                && ! in_array($key, ['konfigurasi/import', 'konfigurasi/validasi-penerimaan'], true)) {
                $menus[str_replace('jam_kerja', 'jam-kerja', $key)] = $item;
            }
            if ($key === 'procurement') {
                $menus['procurement/ringkasan'] = $item;
            }
        }
        foreach (['ringkasan' => 'stok', 'monitoring' => 'stok/monitoring', 'volume-dombak' => 'stok/volume-dombak', 'dombak' => 'konversi',
            'validasi-penerimaan' => 'stok/validasi-penerimaan', 'penerimaan' => 'stok/penerimaan', 'stok-taking' => 'stok/stok-taking',
            'stok-transfer' => 'stok/stok-transfer', 'summary' => 'stok/stok-summary'] as $uri => $key) {
            $menus['persediaan/'.$uri] = $web[$key];
        }
        $menus['totalisator'] = $web['stok/totalisator'];
        $menus['setoran/ringkasan'] = $web['setoran'];
        $menus['setoran'] = ['Setoran', 'Transaksi semua tahap'];
        $menus['setoran/bank'] = $web['setoran/setoran-bank'];
        $menus['financial/ringkasan'] = $web['financial'];
        foreach (['coa', 'jurnal', 'laba-rugi', 'neraca', 'neraca-saldo', 'buku-besar'] as $name) {
            $menus['financial/'.$name] = $web['financial/'.$name];
        }

        return $menus;
    }

    public static function keyFromUrl(string $url): string
    {
        return trim(Str::after($url, url('/')), '/');
    }

    public static function channel(Route $route): string
    {
        return str_starts_with($route->uri(), 'api/v1/') ? 'Mobile' : 'Web';
    }

    public static function key(Route $route): string
    {
        $uri = $route->uri();
        if (self::channel($route) === 'Mobile') {
            $uri = substr($uri, 7);
            $parts = explode('/', $uri);
            return match ($parts[0]) {
                'jadwal' => $route->named('mobile.kehadiran.*') ? 'kehadiran' : 'jadwal',
                'setoran' => match (true) {
                    $route->named('mobile.setoran.bank.*') => 'setoran/bank',
                    $uri === 'setoran/ringkasan' => $uri,
                    default => 'setoran',
                },
                'master' => ($parts[1] ?? '') === '{jenis}' ? 'master/'.$route->parameter('jenis') : Str::before($uri, '/{'),
                'profil', 'notifikasi', 'totalisator' => $parts[0],
                default => implode('/', array_slice($parts, 0, 2)),
            };
        }

        return match (true) {
            $uri === 'foo' => 'setup',
            // Dua URI unggahan lama tidak memiliki garis miring sebelum parameter.
            $route->named('stok-taking.file.store') => 'stok/stok-taking',
            $route->named('stok-transfer.file.store') => 'stok/stok-transfer',
            in_array($uri, ['api/chart', 'api/home'], true) => 'home',
            str_starts_with($uri, 'api/jadwal') => 'jadwal_absensi/jadwal',
            str_starts_with($uri, 'api/setoran/open-penjualan/') => 'setoran/open-penjualan',
            $route->named('dombak.api', 'konversi.api') => 'konversi',
            default => match (Str::before($uri, '/')) {
                'kehadiran', 'setup', 'profil', 'notifikasi' => Str::before($uri, '/'),
                default => implode('/', array_slice(explode('/', $uri), 0, 2)),
            },
        };
    }

    public static function requiresManage(Route $route, string $method): bool
    {
        // Beberapa rute lama menulis melalui GET. Ekspor pajak dan cek jadwal hanya membaca.
        if ($route->named('rekap-pajak.export', 'jadwal_kerja.cek_api')) {
            return false;
        }

        return ! in_array($method, ['GET', 'HEAD'], true)
            || $route->uri() === 'foo'
            || $route->named('*.create', '*.edit', 'profil.edit_password', 'pembelian.perencanaan', 'perencanaan.konfirmasi',
                'pengiriman.ubah_catatan', 'pengiriman.file_lo_create', 'pembayaran.pajak_edit',
                'pembelian.detail.edit_pajak', 'konversi.upload_show', 'jadwal-kerja.upload_file', 'jadwal-kerja.upload_file.template',
                'totalisator.final', 'ms2.kode', 'saldo-awal.form', 'setup.identitas', 'member.import.template', 'member.export');
    }
}
