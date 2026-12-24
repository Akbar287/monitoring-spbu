import { useEffect, useRef, useState } from 'react';
import { Field } from './ui';
import { angkaPenuh, angkaRingkas, ketik } from '../utils/angka';

/**
 * Isian angka: "1.234.567,5" di layar, string polos "1234567.5" lewat onChangeText.
 *
 *   desimal  jumlah angka di belakang koma yang boleh diketik (0 = bilangan bulat)
 *   presisi  desimal selalu tampil (persen, rit)
 *
 * Desimal dari sistem disembunyikan dan baru tampil saat kolom disunting;
 * nilai yang dikirim ke server tetap lengkap.
 */
export default function AngkaField({ value, onChangeText, desimal = 6, presisi = false, onFocus, onBlur, ...props }) {
    const input = useRef(null);
    const [fokus, setFokus] = useState(false);
    const [keadaan, setKeadaan] = useState({ teks: '', nilai: null });

    const diketik = keadaan.nilai !== null && String(value ?? '') === keadaan.nilai;
    const penuh = angkaPenuh(value);
    const teks = diketik
        ? (fokus ? keadaan.teks : penuh)
        : (fokus || presisi ? penuh : angkaRingkas(value));

    // Android memindahkan kursor ke ujung setiap teks diganti; kembalikan saat menyunting di tengah
    useEffect(() => {
        if (keadaan.nilai !== null && keadaan.karet < keadaan.teks.length) {
            input.current?.setSelection?.(keadaan.karet, keadaan.karet);
        }
    }, [keadaan]);

    return (
        <Field
            {...props}
            ref={input}
            value={teks}
            keyboardType={desimal ? 'decimal-pad' : 'number-pad'}
            onFocus={(e) => { setFokus(true); onFocus?.(e); }}
            onBlur={(e) => { setFokus(false); setKeadaan((k) => ({ ...k, mentah: null, sementara: false, ribuan: false })); onBlur?.(e); }}
            onChangeText={(baru) => {
                const k = ketik(diketik ? { ...keadaan, teks } : { teks }, baru, { desimal, presisi });
                setKeadaan(k);
                onChangeText?.(k.nilai);
            }}
        />
    );
}
