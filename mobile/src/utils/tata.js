/**
 * Hitungan tata letak layar lebar. Sengaja tanpa impor React Native supaya
 * bisa diuji langsung dengan `node --test`.
 */

/** Lebar rel navigasi di sisi kiri tablet. */
export const LEBAR_REL = 112;

const LEBAR_BIASA = 780;
const LEBAR_PENUH = 1180;
const TEPI = 16; // spacing.lg
const JARAK = 12; // spacing.md
const JARAK_DALAM = 24; // spacing.xl, antar-kolom di dalam kartu
const TEPI_KARTU = 17; // spacing.lg + garis tepi kartu

/**
 * Tablet dinilai dari sisi TERPENDEK, jadi ponsel yang direbahkan dan iPad
 * dalam split view sempit tetap memakai tampilan ponsel.
 */
export function hitungTata(width, height) {
    const tablet = Math.min(width, height) >= 600;
    return { tablet, lanskap: width > height, layar: tablet ? width - LEBAR_REL : width };
}

/** Lebar maksimum halaman: `lebar` untuk layar yang sudah disusun berkolom. */
export const lebarMaks = lebar => lebar ? LEBAR_PENUH : LEBAR_BIASA;

/** Lebar bersih isi halaman setelah batas maksimum dan jarak tepi. */
export const lebarIsi = (layar, lebar) => Math.min(layar, lebarMaks(lebar)) - 2 * TEPI;

/** Jumlah kolom yang muat bila tiap kolom paling sempit `min`. */
export function jumlahKolom(isi, { min = 290, maks = 2, dalamKartu = false } = {}) {
    const ruang = isi - (dalamKartu ? 2 * TEPI_KARTU : 0);
    const jarak = dalamKartu ? JARAK_DALAM : JARAK;
    return Math.max(1, Math.min(maks, Math.floor((ruang + jarak) / (min + jarak))));
}

/** Lebar satu ubin agar `kolom` ubin pas mengisi satu baris. */
export const lebarUbin = (isi, kolom) => Math.floor((isi - JARAK * (kolom - 1)) / kolom);

/** Potong daftar menjadi baris berisi `kolom`; baris terakhir ditambal null. */
export function susunBaris(daftar, kolom) {
    const baris = [];
    for (let i = 0; i < daftar.length; i += kolom) {
        baris.push(Array.from({ length: kolom }, (_, k) => (i + k < daftar.length ? daftar[i + k] : null)));
    }
    return baris;
}
