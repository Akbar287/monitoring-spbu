import { penuhkanTeks, rapikanTeks } from '../lib/angka.mjs';

// Nilai tabel/detail tanpa 6 desimal; nilai lengkapnya muncul saat kursor diarahkan.
export default function TeksAngka({ nilai, label }) {
    const teks = rapikanTeks(nilai, label);
    if (teks === nilai) return nilai ?? null;
    const penuh = penuhkanTeks(nilai);
    return penuh === teks ? teks : <span title={penuh}>{teks}</span>;
}
