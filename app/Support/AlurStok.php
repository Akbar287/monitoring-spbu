<?php

namespace App\Support;

use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;

/**
 * Alur liter satu tanggal: saldo awal -> tiap peristiwa -> saldo akhir, per dombak.
 *
 * Setiap perubahan saldo harus punya dokumen. Bila stok awal sebuah dokumen tidak
 * sama dengan saldo sebelumnya, selisihnya ditampilkan sebagai baris "celah" agar
 * saldo awal + masuk - keluar selalu sama dengan saldo akhir.
 */
final class AlurStok
{
    private const KELOMPOK = [
        'Good Receive Penerimaan' => 'terima',
        'Good Issue Sales' => 'jual',
        'Good Issue Tera' => 'tera',
        'Good Return Tera' => 'tera',
        'Good Transfer Send' => 'transfer_keluar',
        'Good Transfer Receive' => 'transfer_masuk',
        'Commit Change From User' => 'koreksi',
    ];

    public static function tanggal(string $tanggal): array
    {
        $tangki = DB::table('stok_inventory_dombak as sid')
            ->join('dombak as d', 'd.dombak_id', 'sid.dombak_id')
            ->join('stok_inventory as si', 'si.stok_inventory_id', 'sid.stok_inventory_id')
            ->join('produk as p', 'p.produk_id', 'si.produk_id')
            ->orderBy('p.nama_produk')->orderBy('d.nama_dombak')
            ->get(['d.dombak_id', 'd.nama_dombak', 'p.produk_id', 'p.nama_produk', 'p.is_aktif', 'sid.stok']);
        $dokumen = self::dokumen()->where('ds.tanggal', $tanggal)->get();
        [$sah, $menunggu] = $dokumen->partition(fn ($d) => (bool) $d->is_confirmation);
        $jejak = self::jejak($tanggal, $sah);
        $perTangki = $sah->groupBy('dombak_id');
        $catatan = [];

        $produk = $tangki
            ->filter(fn ($t) => $t->is_aktif || $perTangki->has($t->dombak_id))
            ->groupBy('produk_id')
            ->map(function ($daftar) use ($tanggal, $perTangki, $jejak, &$catatan) {
                $dombak = $daftar->map(function ($t) use ($tanggal, $perTangki, $jejak, &$catatan) {
                    return self::rantai($t, $tanggal, $perTangki->get($t->dombak_id, collect()), $jejak, $catatan);
                })->values()->all();

                return [
                    'id' => $daftar->first()->produk_id,
                    'nama' => $daftar->first()->nama_produk,
                    'dombak' => $dombak,
                ] + self::jumlahkan($dombak);
            })->values()->all();

        foreach ($sah->whereNotIn('dombak_id', $tangki->pluck('dombak_id'))->groupBy('nama_dombak') as $nama => $lepas) {
            $catatan[] = ['jenis' => 'celah', 'teks' => "{$lepas->count()} dokumen pada {$nama} tidak tampil karena dombak itu belum terhubung ke produk."];
        }
        foreach ($jejak['tanpa_dokumen'] as $m) {
            if (Uang::bandingkan($m->liter, '0') < 0) {
                $catatan[] = ['jenis' => 'mundur', 'liter' => $m->liter, 'teks' => "Angka akhir totalisator {$m->nama_nozzle} ({$m->nama_dombak}, {$m->nama_jam_kerja}) lebih kecil daripada angka awalnya."];
                continue;
            }
            $catatan[] = ['jenis' => 'totalisator', 'liter' => $m->liter, 'teks' => "{$m->nama_nozzle} ({$m->nama_dombak}, {$m->nama_jam_kerja}) mencatat liter keluar di totalisator, tetapi stoknya belum dipotong"
                .($m->is_confirmation ? '.' : ' karena totalisator belum dikonfirmasi.')];
        }
        foreach ($menunggu as $d) {
            $catatan[] = ['jenis' => 'menunggu', 'liter' => Uang::kurang($d->stok_akhir, $d->stok_awal), 'teks' => "{$d->type_movement} pada {$d->nama_dombak} ({$d->nama_jam_kerja}) belum dikonfirmasi, jadi belum mengubah saldo."];
        }

        return ['produk' => $produk, 'catatan' => $catatan, 'jumlah_dokumen' => $sah->count()];
    }

    private static function dokumen()
    {
        return DB::table('dokumen_stok as ds')
            ->join('type_dokumen_stok as t', 't.type_dokumen_stok_id', 'ds.type_dokumen_stok_id')
            ->join('dombak as d', 'd.dombak_id', 'ds.dombak_id')
            ->join('jam_kerja as jk', 'jk.jam_kerja_id', 'ds.jam_kerja_id')
            ->leftJoin('member as m', 'm.member_id', 'ds.member_id')
            ->leftJoin('ktp as k', 'k.ktp_id', 'm.ktp_id')
            ->orderBy('jk.urutan')->orderBy('ds.created_at')
            ->select('ds.*', 't.type_movement', 'd.nama_dombak', 'jk.nama_jam_kerja', 'jk.jam_datang_in', 'jk.jam_pulang_out', 'k.nama as petugas');
    }

    private static function rantai(object $tangki, string $tanggal, Collection $dokumen, array $jejak, array &$catatan): array
    {
        $sebelum = self::saldoSebelum($tangki->dombak_id, $tanggal);
        $awal = $sebelum ? Uang::of($sebelum->stok_akhir) : Uang::of($dokumen->first()->stok_awal ?? 0);
        $saldo = $awal;
        $baris = [];
        $total = array_fill_keys(['terima', 'jual', 'tera', 'transfer_masuk', 'transfer_keluar', 'ukur', 'koreksi', 'celah'], Uang::of(0));
        $tanpaSelisih = 0;

        $sisa = $dokumen->values();
        while ($sisa->isNotEmpty()) {
            // Dokumen berikutnya adalah yang menyambung saldo; urutan shift hanya cadangan.
            $cocok = $sisa->filter(fn ($d) => Uang::bandingkan($d->stok_awal, $saldo) === 0);
            $pertama = $cocok->first();
            // Pada detik yang sama, dahulukan yang kembali ke saldo semula (ukur nol, tera) agar tidak tertinggal.
            $i = $pertama ? $cocok->filter(fn ($d) => $d->jam_kerja_id === $pertama->jam_kerja_id && $d->created_at === $pertama->created_at)
                ->sortBy(fn ($d) => Uang::bandingkan($d->stok_awal, $d->stok_akhir) === 0 ? 0 : (str_ends_with($d->type_movement, ' Tera') ? 1 : 2))
                ->keys()->first() : 0;
            $d = $sisa->pull($i);
            $sisa = $sisa->values();

            $celah = Uang::kurang($d->stok_awal, $saldo);
            if (! Uang::nol($celah)) {
                $saldo = Uang::of($d->stok_awal);
                $total['celah'] = Uang::tambah($total['celah'], $celah);
                $baris[] = self::baris($d, 'celah', $celah, $saldo, ['peristiwa' => 'Perubahan tanpa dokumen', 'dari' => null, 'ke' => null,
                    'rincian' => 'Stok awal dokumen berikutnya tidak sama dengan saldo sebelumnya.'], '-celah');
                $catatan[] = ['jenis' => 'celah', 'liter' => $celah, 'teks' => "Saldo {$tangki->nama_dombak} berubah tanpa dokumen sebelum {$d->type_movement} ({$d->nama_jam_kerja})."];
            }

            $ubah = Uang::kurang($d->stok_akhir, $d->stok_awal);
            $kelompok = self::KELOMPOK[$d->type_movement] ?? 'ukur';
            $saldo = Uang::of($d->stok_akhir);
            if (Uang::nol($ubah) && $kelompok === 'ukur' && $d->type_movement !== 'Stok Taking') {
                $tanpaSelisih++;
                continue;
            }
            $total[$kelompok] = Uang::tambah($total[$kelompok], $ubah);
            $baris[] = self::baris($d, $kelompok, $ubah, $saldo, self::asalTujuan($d, $kelompok, $ubah, $jejak));
        }

        $sistem = null;
        if (! DB::table('dokumen_stok')->where('dombak_id', $tangki->dombak_id)->where('is_confirmation', true)->where('tanggal', '>', $tanggal)->exists()
            && ($sebelum || $dokumen->isNotEmpty()) && Uang::bandingkan($tangki->stok, $saldo) !== 0) {
            $sistem = Uang::of($tangki->stok);
            $catatan[] = ['jenis' => 'sistem', 'liter' => Uang::kurang($sistem, $saldo), 'teks' => "Stok {$tangki->nama_dombak} di Monitoring Stok tidak sama dengan saldo akhir dari dokumen."];
        }

        return [
            'id' => $tangki->dombak_id, 'nama' => $tangki->nama_dombak,
            'awal' => $awal, 'akhir' => $saldo, 'total' => $total, 'baris' => $baris,
            'asal_awal' => $sebelum?->tanggal, 'stok_sistem' => $sistem, 'ukur_tanpa_selisih' => $tanpaSelisih,
        ];
    }

    private static function baris(object $d, string $kelompok, string $ubah, string $saldo, array $isi, string $akhiran = ''): array
    {
        $masuk = Uang::bandingkan($ubah, '0') > 0;
        $waktu = Carbon::parse(substr($d->tanggal, 0, 10).' '.($d->waktu ?? '00:00:00'));
        // Shift malam melewati tengah malam; jam pagi berarti hari berikutnya.
        if ($d->jam_datang_in > $d->jam_pulang_out && $d->waktu < $d->jam_datang_in) {
            $waktu->addDay();
        }

        return $isi + [
            'id' => $d->dokumen_stok_id.$akhiran, 'kelompok' => $kelompok,
            'waktu' => $waktu->format('Y-m-d H:i'), 'shift' => $d->nama_jam_kerja,
            'masuk' => $masuk ? $ubah : null,
            'keluar' => ! $masuk && ! Uang::nol($ubah) ? Uang::kali($ubah, '-1') : null,
            'saldo' => $saldo, 'petugas' => $d->petugas,
        ];
    }

    /** Dari mana liter datang, ke mana perginya, dan bukti yang mendasarinya. */
    private static function asalTujuan(object $d, string $kelompok, string $ubah, array $jejak): array
    {
        $tangki = $d->nama_dombak;
        $id = $d->dokumen_stok_id;
        $rugi = Uang::bandingkan($ubah, '0') < 0;

        if ($kelompok === 'jual') {
            $m = $jejak['meter'][$id] ?? null;
            $rincian = $m
                ? 'Totalisator '.self::angka($m->stand_meter_awal).' → '.self::angka($m->stand_meter_akhir)
                : ($jejak['kandidat'][$id] ?? 'Totalisator untuk penjualan ini tidak ditemukan.');
            if ($m && ! Uang::nol($beda = Uang::tambah($m->liter, $ubah))) {
                $rincian .= '. Liter totalisator berbeda '.self::angka($beda).' L'
                    .(Uang::bandingkan($beda, '0') > 0 && Uang::bandingkan($beda, $jejak['tera'][self::grup($d)] ?? '0') <= 0 ? ' karena tera.' : '.');
            }

            return ['peristiwa' => 'Penjualan', 'dari' => $tangki, 'ke' => $m ? trim($m->nama_nozzle.' · '.$m->nama_dispenser, ' ·') : 'Nozzle belum pasti', 'rincian' => $rincian];
        }
        if ($kelompok === 'terima') {
            $lo = $jejak['lo'][$id] ?? null;
            $susut = $jejak['losses'][$id] ?? null;
            $rincian = $lo
                ? implode(' · ', array_filter(['LO '.$lo->no_lo, $lo->no_do ? 'DO '.$lo->no_do : null, $lo->no_pol, self::angka($lo->jumlah).' '.$lo->satuan_jumlah]))
                : 'Dokumen LO tidak tertaut.';
            if ($susut && ! Uang::nol($susut->jumlah)) {
                $rincian .= ' · selisih bongkar '.($susut->simbol === 'kurang' ? '−' : '+').self::angka($susut->jumlah).' L';
            }

            return ['peristiwa' => 'Penerimaan BBM', 'dari' => $lo && $lo->no_pol ? 'Mobil tangki '.$lo->no_pol : 'Mobil tangki', 'ke' => $tangki, 'rincian' => $rincian];
        }
        if ($kelompok === 'transfer_keluar' || $kelompok === 'transfer_masuk') {
            $lawan = $jejak['transfer'][$id] ?? 'Dombak lawan tidak ditemukan';

            return ['peristiwa' => 'Transfer antar dombak', 'dari' => $rugi ? $tangki : $lawan, 'ke' => $rugi ? $lawan : $tangki, 'rincian' => null];
        }
        if ($kelompok === 'tera') {
            return ['peristiwa' => $rugi ? 'Diambil untuk tera' : 'Kembali dari tera', 'dari' => $rugi ? $tangki : 'Bejana tera', 'ke' => $rugi ? 'Bejana tera' : $tangki,
                'rincian' => isset($jejak['asal_tera'][self::grup($d)]) ? 'Lewat nozzle '.implode(', ', $jejak['asal_tera'][self::grup($d)]) : null];
        }
        if ($kelompok === 'koreksi') {
            return ['peristiwa' => 'Koreksi manual', 'dari' => $rugi ? $tangki : null, 'ke' => $rugi ? null : $tangki, 'rincian' => null];
        }

        return [
            'peristiwa' => Uang::nol($ubah) ? 'Pengukuran, cocok' : ($rugi ? 'Susut hasil ukur' : 'Lebih hasil ukur'),
            'dari' => $rugi ? $tangki : null, 'ke' => $rugi ? null : $tangki,
            'rincian' => 'Hitungan '.self::angka($d->stok_awal).' L, terukur '.self::angka($d->stok_akhir).' L',
        ];
    }

    private static function jejak(string $tanggal, Collection $dokumen): array
    {
        $ids = $dokumen->pluck('dokumen_stok_id');
        $tera = $dokumen->where('type_movement', 'Good Issue Tera')->groupBy(fn ($d) => self::grup($d))
            ->map(fn ($grup) => $grup->reduce(fn ($n, $d) => Uang::tambah($n, Uang::kurang($d->stok_awal, $d->stok_akhir)), '0'))->all();

        return [
            'tera' => $tera,
            'transfer' => self::pasanganTransfer($dokumen, $ids),
            'losses' => DB::table('losses')->whereIn('dokumen_stok_id', $ids)->get()->keyBy('dokumen_stok_id')->all(),
            'lo' => DB::table('penerimaan as pn')->join('file_lo as fl', 'fl.file_lo_id', 'pn.file_lo_id')
                ->leftJoin('pengiriman as pg', 'pg.pengiriman_id', 'fl.pengiriman_id')->whereIn('pn.dokumen_stok_id', $ids)
                ->get(['pn.dokumen_stok_id', 'fl.no_lo', 'fl.jumlah', 'fl.satuan_jumlah', 'pg.no_do', 'pg.no_pol'])->keyBy('dokumen_stok_id')->all(),
        ] + self::totalisator($tanggal, $dokumen->where('type_movement', 'Good Issue Sales'), $tera);
    }

    /**
     * Hubungkan tiap penjualan ke nozzle: tautan resmi lebih dulu, lalu liter yang sama
     * persis pada tanggal, shift, dan dombak itu, lalu satu-satunya pasangan yang selisihnya = tera.
     */
    private static function totalisator(string $tanggal, Collection $jual, array $tera): array
    {
        $meter = DB::table('stand_meter as sm')
            ->join('nozzle as n', 'n.nozzle_id', 'sm.nozzle_id')
            ->join('dombak as d', 'd.dombak_id', 'sm.dombak_id')
            ->join('jam_kerja as jk', 'jk.jam_kerja_id', 'sm.jam_kerja_id')
            ->leftJoin('dispenser as ds', 'ds.dispenser_id', 'n.dispenser_id')
            ->where('sm.tanggal', $tanggal)->orderBy('jk.urutan')->orderBy('n.nama_nozzle')
            ->get(['sm.*', 'n.nama_nozzle', 'd.nama_dombak', 'jk.nama_jam_kerja', 'ds.nama_dispenser'])
            ->each(fn ($m) => $m->liter = Uang::kurang($m->stand_meter_akhir, $m->stand_meter_awal))
            ->keyBy('stand_meter_id');
        $cocok = [];
        $pasang = function ($dokumenId, $m) use (&$cocok, $meter) {
            $cocok[$dokumenId] = $m;
            $meter->forget($m->stand_meter_id);
        };

        $tautan = DB::table('stand_meter_dokumen_stok')->whereIn('dokumen_stok_id', $jual->pluck('dokumen_stok_id'))->pluck('stand_meter_id', 'dokumen_stok_id');
        foreach ($tautan as $dokumenId => $meterId) {
            if ($meter->has($meterId)) {
                $pasang($dokumenId, $meter[$meterId]);
            }
        }
        foreach ($jual as $d) {
            $m = isset($cocok[$d->dokumen_stok_id]) ? null : $meter->first(fn ($m) => self::grup($m) === self::grup($d)
                && Uang::bandingkan($m->liter, Uang::kurang($d->stok_awal, $d->stok_akhir)) === 0);
            if ($m) {
                $pasang($d->dokumen_stok_id, $m);
            }
        }

        $kandidat = [];
        foreach ($jual->reject(fn ($d) => isset($cocok[$d->dokumen_stok_id]))->groupBy(fn ($d) => self::grup($d)) as $grup => $sisa) {
            $pilihan = $meter->filter(fn ($m) => self::grup($m) === $grup && ! Uang::nol($m->liter))->values();
            $susunan = $pilihan->count() === $sisa->count() && $sisa->count() <= 4
                ? array_values(array_filter(self::permutasi($pilihan->all()), fn ($urut) => self::selisihTera($sisa->values(), $urut, $tera[$grup] ?? '0')))
                : [];
            foreach ($sisa->values() as $i => $d) {
                if (count($susunan) === 1) {
                    $pasang($d->dokumen_stok_id, $susunan[0][$i]);
                } elseif ($pilihan->isNotEmpty()) {
                    $kandidat[$d->dokumen_stok_id] = 'Kemungkinan nozzle: '.$pilihan->map(fn ($m) => $m->nama_nozzle.' ('.self::angka($m->liter).' L)')->implode(', ').'.';
                }
            }
            if ($pilihan->isNotEmpty() && count($susunan) !== 1) {
                $meter->forget($pilihan->pluck('stand_meter_id')->all());
            }
        }

        // Liter totalisator yang tidak memotong penjualan: jelaskan dengan tera pada shift dan dombak yang sama.
        $asalTera = [];
        $catat = function ($m, string $liter) use (&$tera, &$asalTera, $meter) {
            $grup = self::grup($m);
            if (Uang::bandingkan($liter, '0') <= 0 || Uang::bandingkan($liter, $tera[$grup] ?? '0') > 0) {
                return;
            }
            $tera[$grup] = Uang::kurang($tera[$grup], $liter);
            $asalTera[$grup][] = $m->nama_nozzle.' '.self::angka($liter).' L';
            $meter->forget($m->stand_meter_id);
        };
        foreach ($jual as $d) {
            if ($m = $cocok[$d->dokumen_stok_id] ?? null) {
                $catat($m, Uang::kurang($m->liter, Uang::kurang($d->stok_awal, $d->stok_akhir)));
            }
        }
        foreach ($meter->all() as $m) {
            $catat($m, $m->liter);
        }

        return ['meter' => $cocok, 'kandidat' => $kandidat, 'asal_tera' => $asalTera, 'tanpa_dokumen' => $meter->reject(fn ($m) => Uang::nol($m->liter))->values()->all()];
    }

    private static function selisihTera(Collection $dokumen, array $meter, string $tera): bool
    {
        $jumlah = '0';
        foreach ($dokumen as $i => $d) {
            $beda = Uang::kurang($meter[$i]->liter, Uang::kurang($d->stok_awal, $d->stok_akhir));
            if (Uang::bandingkan($beda, '0') < 0) {
                return false;
            }
            $jumlah = Uang::tambah($jumlah, $beda);
        }

        return ! Uang::nol($jumlah) && Uang::bandingkan($jumlah, $tera) <= 0;
    }

    private static function permutasi(array $isi): array
    {
        if (count($isi) <= 1) {
            return [$isi];
        }
        $hasil = [];
        foreach ($isi as $i => $satu) {
            $lain = $isi;
            unset($lain[$i]);
            foreach (self::permutasi(array_values($lain)) as $ekor) {
                $hasil[] = [$satu, ...$ekor];
            }
        }

        return $hasil;
    }

    /** Nama dombak lawan: dari dokumen transfer yang sama, atau gerakan sebaliknya pada shift dan jam yang sama. */
    private static function pasanganTransfer(Collection $dokumen, Collection $ids): array
    {
        $transfer = $dokumen->whereIn('type_movement', ['Good Transfer Send', 'Good Transfer Receive']);
        $induk = DB::table('dombak_transfer_dokumen_stok')->whereIn('dokumen_stok_id', $ids)->pluck('dombak_transfer_id', 'dokumen_stok_id');
        $hasil = [];
        foreach ($transfer as $d) {
            $lawan = $transfer->filter(fn ($x) => $x->type_movement !== $d->type_movement && $x->dombak_id !== $d->dombak_id && $x->jam_kerja_id === $d->jam_kerja_id);
            $resmi = $lawan->filter(fn ($x) => isset($induk[$d->dokumen_stok_id]) && ($induk[$x->dokumen_stok_id] ?? null) === $induk[$d->dokumen_stok_id]);
            $liter = Uang::kurang($d->stok_akhir, $d->stok_awal);
            $sama = $lawan->filter(fn ($x) => Uang::nol(Uang::tambah($liter, Uang::kurang($x->stok_akhir, $x->stok_awal))));
            $sejam = $lawan->where('waktu', $d->waktu);
            foreach ([$resmi, $sama, $sejam, $lawan] as $calon) {
                $nama = $calon->pluck('nama_dombak')->unique();
                if ($nama->count() === 1) {
                    $hasil[$d->dokumen_stok_id] = $nama->first();
                    break;
                }
            }
        }

        return $hasil;
    }

    private static function saldoSebelum(string $dombakId, string $tanggal): ?object
    {
        $akhir = self::dokumen()->reorder()->where('ds.dombak_id', $dombakId)->where('ds.is_confirmation', true)->where('ds.tanggal', '<', $tanggal)
            ->orderByDesc('ds.tanggal')->orderByDesc('jk.urutan')->orderByDesc('ds.created_at')->limit(6)->get();
        // Satu input bisa membuat beberapa dokumen pada detik yang sama: ambil ujung rantainya.
        $serentak = $akhir->filter(fn ($d) => $d->tanggal === $akhir[0]->tanggal && $d->jam_kerja_id === $akhir[0]->jam_kerja_id && $d->created_at === $akhir[0]->created_at);

        return $serentak->first(fn ($d) => ! $serentak->contains(fn ($x) => $x !== $d && ! Uang::nol(Uang::kurang($x->stok_akhir, $x->stok_awal))
            && Uang::bandingkan($x->stok_awal, $d->stok_akhir) === 0)) ?? $serentak->first();
    }

    private static function jumlahkan(array $dombak): array
    {
        $hasil = ['awal' => Uang::of(0), 'akhir' => Uang::of(0), 'total' => []];
        foreach ($dombak as $d) {
            $hasil['awal'] = Uang::tambah($hasil['awal'], $d['awal']);
            $hasil['akhir'] = Uang::tambah($hasil['akhir'], $d['akhir']);
            foreach ($d['total'] as $k => $nilai) {
                $hasil['total'][$k] = Uang::tambah($hasil['total'][$k] ?? '0', $nilai);
            }
        }

        return $hasil;
    }

    private static function grup(object $baris): string
    {
        return $baris->jam_kerja_id.'|'.$baris->dombak_id;
    }

    private static function angka(mixed $nilai): string
    {
        [$bulat, $pecahan] = explode('.', Uang::of($nilai));

        return number_format((float) $bulat, 0, ',', '.').','.str_pad(rtrim($pecahan, '0'), 2, '0');
    }
}
