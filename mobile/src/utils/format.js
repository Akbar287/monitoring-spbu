import { angkaPenuh, angkaRingkas } from './angka.js';

const BULAN = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember',
];

const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

/** '2024-12-04' -> 'Rabu, 4 Desember 2024' */
export function tanggalPanjang(iso) {
    const d = parseTanggal(iso);
    if (!d) return '-';
    return `${HARI[d.getDay()]}, ${d.getDate()} ${BULAN[d.getMonth()]} ${d.getFullYear()}`;
}

/** '2024-12-04' -> '4 Des 2024' */
export function tanggalPendek(iso) {
    const d = parseTanggal(iso);
    if (!d) return '-';
    return `${d.getDate()} ${BULAN[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`;
}

/** '2024-12-04 14:37:02' -> '14:37' */
export function jam(iso) {
    const d = parseTanggal(iso);
    if (!d) return '-';
    return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** '14:00:00' -> '14:00' */
export function jamSingkat(waktu) {
    if (!waktu) return '-';
    return String(waktu).slice(0, 5);
}

/**
 * Kuantitas tanpa desimal: "8000.000000" -> "8.000". Nilai API berupa string dan
 * tidak lewat Number(), jadi angka besar tidak berubah.
 */
export function ringkas(nilai) {
    return angkaRingkas(nilai || 0);
}

/** Rit dan persen: desimal yang berarti tetap tampil, "0.250000" -> "0,25". */
export function presisi(nilai) {
    return angkaPenuh(nilai || 0);
}

/** Rupiah tanpa desimal, dipotong (bukan dibulatkan) seperti isian angka. */
export function rupiahRingkas(nilai) {
    return 'Rp ' + ringkas(nilai);
}

export function rupiah(nilai) {
    const angka = Number(nilai || 0);
    return 'Rp ' + angka.toLocaleString('id-ID', { maximumFractionDigits: 0 });
}

export function liter(nilai) {
    const angka = Number(nilai || 0);
    return angka.toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' L';
}

function pad(n) {
    return String(n).padStart(2, '0');
}

/**
 * Postgres mengirim timestamp tanpa zona ('2024-12-04 14:37:02'). Safari/iOS
 * menolak format itu di `new Date()`, jadi normalkan dulu ke ISO.
 */
function parseTanggal(nilai) {
    if (!nilai) return null;
    const teks = String(nilai).trim().replace(' ', 'T');
    const d = new Date(teks);
    return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Format akuntansi: negatif ditulis dalam kurung, dua desimal —
 * sama seperti tampilan laporan di web.
 */
export function akuntansi(nilai) {
    const n = Number(nilai || 0);
    const teks = Math.abs(n).toLocaleString('id-ID', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return n < 0 ? `(${teks})` : teks;
}
