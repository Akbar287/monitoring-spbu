// Isian angka gaya Indonesia: "1.234.567,5" di layar, "1234567.5" sebagai nilai.
//
// Nilai selalu string polos (titik = desimal, tanpa pemisah ribuan) dan tidak
// pernah lewat Number(), supaya 6 angka desimal pada nilai besar tidak berubah.
// Nilai dari server boleh memakai koma ribuan ("1,234.000000").
//
// Berkas ini ada dua dan isinya harus sama persis (dijaga tests/js/angka.test.mjs):
// resources/js/inertia/lib/angka.mjs dan mobile/src/utils/angka.js.

const kelompok = (bulat) => bulat.replace(/\B(?=(\d{3})+$)/g, '.');

function pecah(nilai) {
    const teks = String(nilai ?? '').trim().replace(/,/g, '');
    if (!/^-?(\d+\.?\d*|\.\d+)$/.test(teks)) return null;
    const [bulat, pecahan = ''] = teks.replace('-', '').split('.');
    const hasil = { bulat: bulat.replace(/^0+(?=\d)/, '') || '0', pecahan: pecahan.replace(/0+$/, '') };
    return { ...hasil, minus: teks.startsWith('-') && (hasil.bulat !== '0' || hasil.pecahan) ? '-' : '' };
}

/** Nilai polos tanpa koma ribuan dan nol ekor: "1,234.000000" -> "1234". */
export function angkaPolos(nilai) {
    const n = pecah(nilai);
    return n ? n.minus + n.bulat + (n.pecahan && '.' + n.pecahan) : String(nilai ?? '');
}

/** Semua desimal yang berarti: "9876.543210" -> "9.876,54321". Bukan angka: apa adanya. */
export function angkaPenuh(nilai) {
    const n = pecah(nilai);
    return n ? n.minus + kelompok(n.bulat) + (n.pecahan && ',' + n.pecahan) : String(nilai ?? '');
}

/** Desimal disembunyikan: "9876.543210" -> "9.876". Di bawah 1 tetap tampil agar tidak terbaca 0. */
export function angkaRingkas(nilai) {
    const n = pecah(nilai);
    if (!n || (n.bulat === '0' && n.pecahan)) return angkaPenuh(nilai);
    return n.minus + kelompok(n.bulat);
}

const ANGKA_6 = /(\d[\d,]*\.\d{6})(?!\d)(\s*%)?/g;
const PRESISI = /\b(rit|density|suhu|tinggi|luas|persen|tarif)\b|%/i;
const KOORDINAT = /\b(lat|long|lin?tang|bujur|koordinat)/i;

/**
 * Ringkas setiap angka 6 desimal di dalam teks: "Solar: 8,000.000000 Liter" -> "Solar: 8.000 Liter".
 * Persen dan besaran yang desimalnya berarti (dikenali dari `label`) hanya dibuang nol ekornya;
 * koordinat lokasi tidak disentuh.
 */
export function rapikanTeks(teks, label = '') {
    if (typeof teks !== 'string' || KOORDINAT.test(label)) return teks;
    const presisi = PRESISI.test(label) && !/\brp\b/i.test(teks);
    return teks.replace(ANGKA_6, (_, angka, persen = '') => (persen || presisi ? angkaPenuh : angkaRingkas)(angka) + persen);
}

/** Teks yang sama dengan semua desimalnya, untuk keterangan saat kursor diarahkan. */
export function penuhkanTeks(teks) {
    return typeof teks === 'string' ? teks.replace(ANGKA_6, (_, angka, persen = '') => angkaPenuh(angka) + persen) : teks;
}

/** Teks tempelan dengan pemisah campuran -> digit dengan paling banyak satu koma desimal. */
function bacaTempelan(teks, presisi) {
    const t = teks.replace(/^\s*rp\.?\s*/i, '').replace(/[^\d.,-]/g, '');
    const titik = t.split('.').length - 1;
    const koma = t.split(',').length - 1;
    if (titik && koma) {
        return t.lastIndexOf(',') > t.lastIndexOf('.')
            ? t.replace(/\./g, '')
            : t.replace(/,/g, '').replace('.', ',');
    }
    if (koma > 1) return t.replace(/,/g, '');
    if (titik > 1 || (titik && !presisi && /^-?[1-9]\d{0,2}\.\d{3}$/.test(t))) return t.replace(/\./g, '');
    return t.replace('.', ',');
}

function bandingkan(lama, baru, karet) {
    const pasti = karet !== null && lama.endsWith(baru.slice(karet));
    let kanan = pasti ? baru.length - karet : 0;
    const batas = Math.min(lama.length, baru.length) - kanan;
    let kiri = 0;
    while (kiri < batas && lama[kiri] === baru[kiri]) kiri++;
    if (!pasti) while (kanan < Math.min(lama.length, baru.length) - kiri && lama[lama.length - 1 - kanan] === baru[baru.length - 1 - kanan]) kanan++;
    return {
        kiri: baru.slice(0, kiri),
        kanan: baru.slice(baru.length - kanan),
        hapus: lama.slice(kiri, lama.length - kanan),
        sisip: baru.slice(kiri, baru.length - kanan),
    };
}

/**
 * Olah satu ketikan.
 *
 * `keadaan` : { teks, mentah, sementara, ribuan } dari pemanggilan sebelumnya
 *             (cukup { teks } untuk yang pertama).
 * `baru`    : isi kolom sesudah diketik.
 * Hasilnya keadaan berikutnya ditambah `nilai` (string polos) dan `karet`.
 *
 * Titik dibaca sebagai desimal ("1234.5"), kecuali diikuti tepat tiga angka
 * ("1.000") — itu kebiasaan menulis ribuan, dan titik berikutnya diabaikan.
 * Pada kolom `presisi` (density, suhu, persen) titik selalu desimal.
 */
export function ketik(keadaan, baru, { desimal = 6, negatif = false, presisi = false, karet = null, maju = false } = {}) {
    let { sementara = false, ribuan = false } = keadaan;
    let beda = bandingkan(keadaan.teks, baru, karet);
    // Di ponsel ketikan cepat bisa tiba sebelum teks terformat terpasang;
    // bandingkan juga dengan teks mentah terakhir dan pakai yang bedanya terkecil.
    if (keadaan.mentah != null) {
        const lain = bandingkan(keadaan.mentah, baru, karet);
        if (lain.hapus.length + lain.sisip.length < beda.hapus.length + beda.sisip.length) beda = lain;
    }
    let { kiri, kanan, sisip } = beda;

    if (!sisip && beda.hapus === '.') {
        // yang terhapus hanya pemisah ribuan: hapus angka di sebelahnya
        if (maju) kanan = kanan.slice(1);
        else kiri = kiri.slice(0, -1);
    } else if (sisip === '.' || sisip === ',') {
        const bulat = kiri.replace(/\D/g, '');
        if (!desimal || (kiri + kanan).includes(',') || (sisip === '.' && ribuan)) sisip = '';
        else {
            sementara = sisip === '.' && !presisi && !kanan && /^[1-9]\d{0,2}$/.test(bulat);
            sisip = ',';
        }
    } else if (/[.,]/.test(sisip)) {
        sisip = bacaTempelan(sisip, presisi);
        sementara = false;
    }

    const saring = (teks) => teks.replace(/[^\d,]/g, '');
    const minus = negatif && /^\s*-/.test(kiri + sisip + kanan) ? '-' : '';
    // tanpa posisi kursor (ponsel), isi baru yang sama dengan ujung isi lama
    // dianggap menimpa seluruh kolom: kursor di akhir
    let sisaKanan = karet === null && !kiri && !sisip ? 0 : saring(kanan).length;
    let [bulat, ...ekor] = saring(kiri + sisip + kanan).split(',');
    let pecahan = ekor.length && desimal ? ekor.join('') : null;

    if (pecahan === null) sementara = false;
    else if (pecahan.length > desimal) {
        sisaKanan = Math.max(0, sisaKanan - (pecahan.length - desimal));
        pecahan = pecahan.slice(0, desimal);
    }
    if (sementara && !sisaKanan && pecahan.length === 3) {
        bulat += pecahan;
        pecahan = null;
        sementara = false;
        ribuan = true;
    }
    bulat = bulat.replace(/^0+(?=\d)/, '') || (pecahan === null ? '' : '0');

    const teks = minus + kelompok(bulat) + (pecahan === null ? '' : ',' + pecahan);
    let posisi = teks.length;
    for (let sisa = sisaKanan; sisa > 0 && posisi > 0; posisi--) if (teks[posisi - 1] !== '.') sisa--;

    return {
        teks,
        mentah: baru,
        sementara,
        ribuan: ribuan && bulat !== '',
        nilai: bulat ? minus + bulat + (pecahan ? '.' + pecahan : '') : '',
        karet: posisi,
    };
}
