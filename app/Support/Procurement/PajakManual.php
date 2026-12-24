<?php

namespace App\Support\Procurement;

use App\Support\Uang;
use Illuminate\Http\Request;

/** Isian form web "Ubah Pajak" di tahap Pembelian dan Pembayaran. */
final class PajakManual
{
    /** Atribut pajak_pembelian dari form. Total selalu dijumlahkan di server. */
    public static function dari(Request $request): array
    {
        // Form mengirim angka dengan pemisah ribuan koma.
        $kolom = ['net_price', 'ppn', 'ppbkb', 'pph'];
        $request->merge(array_map(fn ($nilai) => str_replace(',', '', (string) $nilai), $request->only($kolom)));
        $data = $request->validate(array_fill_keys($kolom, ['required', 'numeric', 'min:0'])
            + ['metode_posting_pajak' => ['required', 'in:hpp,terpisah']]);

        return $data + ['total_amount' => Uang::tambah($data['net_price'], $data['ppn'], $data['ppbkb'], $data['pph'])];
    }
}
