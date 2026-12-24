import { useLayoutEffect, useRef, useState } from 'react';
import { angkaPenuh, angkaRingkas, ketik } from '../lib/angka.mjs';

// Isian angka: "1.234.567,5" di layar, string polos "1234567.5" lewat onChange.
//   desimal  jumlah angka di belakang koma yang boleh diketik (0 = bilangan bulat)
//   presisi  desimal selalu tampil (density, suhu, tinggi, persen)
//   negatif  boleh minus
//   min/max  batas nilai, diperiksa browser saat formulir dikirim
// Desimal dari sistem disembunyikan dan baru tampil saat kolom disunting;
// nilai lengkapnya tetap tersimpan dan muncul sebagai tooltip.
export default function AngkaInput({ value, onChange, desimal = 6, presisi = false, negatif = false, min, max, onFocus, onBlur, ...props }) {
    const input = useRef(null);
    const [fokus, setFokus] = useState(false);
    const [keadaan, setKeadaan] = useState({ teks: '', nilai: null });

    const diketik = keadaan.nilai !== null && String(value ?? '') === keadaan.nilai;
    const penuh = angkaPenuh(value);
    const sunting = fokus && !props.readOnly;
    const teks = diketik
        ? (sunting ? keadaan.teks : penuh)
        : (sunting || presisi ? penuh : angkaRingkas(value));

    // Desimal yang muncul saat fokus mengganti isi kolom dan menghilangkan blok
    // pilihan (mis. pindah kolom dengan Tab); pasang lagi supaya ketikan menimpa.
    const el = input.current;
    const pilihan = el && [el.selectionStart, el.selectionEnd, el.value.length];
    useLayoutEffect(() => {
        if (!sunting || !pilihan || document.activeElement !== input.current) return;
        const [awal, akhir, panjang] = pilihan;
        input.current.setSelectionRange(awal, panjang && akhir - awal === panjang ? input.current.value.length : akhir);
    }, [sunting]);

    useLayoutEffect(() => {
        if (keadaan.nilai !== null && document.activeElement === input.current) {
            input.current.setSelectionRange(keadaan.karet, keadaan.karet);
        }
    }, [keadaan]);

    const angka = value === '' || value == null ? null : Number(String(value).replace(/,/g, ''));
    const pesan = angka === null ? ''
        : min != null && angka < Number(min) ? `Nilai minimal ${angkaPenuh(min)}.`
        : max != null && angka > Number(max) ? `Nilai maksimal ${angkaPenuh(max)}.` : '';
    useLayoutEffect(() => { input.current.setCustomValidity(pesan); }, [pesan]);

    return (
        <input
            autoComplete="off"
            title={teks === penuh ? undefined : penuh}
            {...props}
            ref={input}
            type="text"
            inputMode={negatif ? undefined : desimal ? 'decimal' : 'numeric'}
            value={teks}
            onFocus={(e) => { setFokus(true); onFocus?.(e); }}
            onBlur={(e) => { setFokus(false); setKeadaan((k) => ({ ...k, sementara: false, ribuan: false })); onBlur?.(e); }}
            onChange={(e) => {
                const k = ketik(diketik ? { ...keadaan, teks } : { teks }, e.target.value, {
                    desimal, presisi, negatif,
                    karet: e.target.selectionStart,
                    maju: e.nativeEvent.inputType === 'deleteContentForward',
                });
                setKeadaan(k);
                onChange?.(k.nilai);
            }}
        />
    );
}
