<?php

namespace App\Support\Procurement;

use App\Models\DetailRencanaPembelian;
use App\Models\KitirProduk;
use App\Models\PajakPembelianLib;
use App\Models\RencanaPembelian;
use App\Support\Uang;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use RuntimeException;

/** Memilih produk yang lanjut dibayar. Produk yang tidak dipilih dibatalkan dari pembelian. */
final class PilihanProduk
{
    /** Alasan pilihan produk terkunci, atau null bila masih bisa diubah. */
    public static function terkunci(RencanaPembelian $rencana): ?string
    {
        if ($rencana->status_purchase?->nama_status !== 'Pembayaran') {
            return 'Pilihan produk hanya bisa diubah selama tahap Pembayaran.';
        }
        $terkonfirmasi = KonfirmasiPembayaran::payments($rencana)
            ->where(fn ($q) => $q->where('is_confirmation_admin', true)->orWhere('is_confirmation_top', true))->exists();

        return $terkonfirmasi ? 'Pembayaran sudah dikonfirmasi. Batalkan konfirmasinya sebelum mengubah pilihan produk.' : null;
    }

    public static function ubah(RencanaPembelian $rencana, DetailRencanaPembelian $detail, bool $lanjut): void
    {
        KonfirmasiPembayaran::requirePJ();
        try {
            DB::transaction(function () use ($rencana, $detail, $lanjut) {
                // Kunci yang sama dipakai konfirmasi pembayaran dan pembuatan pengiriman.
                $rencana = RencanaPembelian::lockForUpdate()->findOrFail($rencana->getKey());
                $detail = $rencana->detail_rencana_pembelian()->findOrFail($detail->getKey());
                if ($alasan = self::terkunci($rencana)) {
                    self::tolak($alasan);
                }
                if ($detail->is_lanjut_bayar === $lanjut) {
                    return;
                }
                if (! $lanjut && $rencana->detail_rencana_pembelian()->lanjut()->count() === 1) {
                    self::tolak('Minimal satu produk harus lanjut dibayar. Untuk membatalkan semuanya, gunakan Batalkan Konfirmasi Rencana.');
                }

                $kitir = KitirProduk::whereKey(array_filter([$detail->kitir_produk_id]))->lockForUpdate()->get();
                // Alokasi yang dilepas saat dibatalkan bisa sudah dipakai rencana lain.
                if ($lanjut && $item = $kitir->first()) {
                    $terpakai = DetailRencanaPembelian::lanjut()->where('kitir_produk_id', $item->getKey())->sum('jumlah');
                    if ($detail->jumlah > round($item->stok_lo - $terpakai, 6)) {
                        self::tolak('Sisa alokasi Kitir tidak cukup karena sudah dipakai rencana lain.');
                    }
                }

                $detail->update(['is_lanjut_bayar' => $lanjut]);
                $totalLama = $rencana->grand_total;
                ProdukRencana::recalculate($rencana, $kitir);
                self::hitungPajak($rencana, $totalLama);
                ProsesMs2::perbaruiKode($rencana, $detail);
            });
        } catch (RuntimeException $e) {
            // JurnalPosting melempar RuntimeException polos bila periode akuntansi sudah ditutup.
            if ($e::class !== RuntimeException::class) {
                throw $e;
            }
            self::tolak($e->getMessage());
        }
    }

    /**
     * Net sampai gross mengikuti produk yang lanjut. Angka yang sesuai harga dan tarif dihitung ulang
     * dari harga dan tarif; angka yang pernah dikoreksi manual disesuaikan sebanding.
     * Metode posting pajak pilihan pengguna tidak diubah.
     */
    private static function hitungPajak(RencanaPembelian $rencana, mixed $totalLama): void
    {
        $pajak = $rencana->pajak_pembelian()->firstOrNew();
        $tarif = $pajak->pajak_pembelian_lib ?? PajakPembelianLib::where('is_aktif', true)->first();
        if (! $tarif) {
            self::tolak('Aktifkan tarif pajak pembelian sebelum mengubah pilihan produk.');
        }
        $lama = Uang::of($pajak->net_price);
        $sesuaikan = fn ($tersimpan, $seharusnya, $baru, $dasarLama, $dasarBaru) => Uang::nol($lama) || Uang::nol($dasarLama)
            || abs((float) Uang::kurang($tersimpan, $seharusnya)) < 0.01
                ? $baru : Uang::bagi(Uang::kali($tersimpan, $dasarBaru), $dasarLama);
        $total = Uang::of($rencana->grand_total);
        $net = $sesuaikan($lama, $totalLama, $total, $totalLama, $total);
        [$ppn, $ppbkb, $pph] = array_map(fn ($kolom) => $sesuaikan($pajak->$kolom, Uang::persen($lama, $tarif->$kolom),
            Uang::persen($net, $tarif->$kolom), $lama, $net), ['ppn', 'ppbkb', 'pph']);
        $pajak->fill([
            'pajak_pembelian_lib_id' => $tarif->getKey(),
            'net_price' => $net, 'ppn' => $ppn, 'ppbkb' => $ppbkb, 'pph' => $pph,
            'total_amount' => Uang::tambah($net, $ppn, $ppbkb, $pph),
        ])->save();
    }

    private static function tolak(string $pesan): never
    {
        throw ValidationException::withMessages(['produk' => $pesan]);
    }
}
