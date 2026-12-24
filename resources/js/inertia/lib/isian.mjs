// Ikon (Font Awesome 5) dan warna isian ditebak dari labelnya, supaya data yang sama
// (mis. dombak, shift, harga) selalu berwarna sama di setiap form. Aturan teratas menang.
// Urutan dan warnanya mengikuti mobile/src/utils/ikonIsian.js.
const ATURAN = [
    [/password|sandi/, 'lock', 'merah'],
    [/whatsapp/, 'comment-dots', 'hijau'],
    [/kontak darurat/, 'heartbeat', 'merah'],
    [/\bhp\b|telepon/, 'phone-alt', 'teal'],
    [/email/, 'envelope', 'biru'],
    [/username|pengguna/, 'user', 'ungu'],
    [/tanggal|sejak|bulan|periode/, 'calendar-alt', 'merah'],
    [/shift|jam kerja/, 'clock', 'ungu'],
    [/^jam\b|waktu|batas |istirahat/, 'bell', 'oranye'],
    [/\bnik\b/, 'id-card', 'biru'],
    [/ktp/, 'shield-alt', 'teal'],
    [/aktif|digunakan|tarif berlaku|hari kerja/, 'power-off', 'hijau'],
    [/kelamin/, 'venus-mars', 'pink'],
    [/lahir|alamat/, 'map-marker-alt', 'merah'],
    [/lahan|satuan/, 'expand-arrows-alt', 'teal'],
    [/polisi|mobil/, 'truck', 'biru'],
    [/supir|petugas|penyetor|pegawai|member|oleh|menerima|nama lengkap|^nama$/, 'user-tie', 'ungu'],
    [/jabatan|level/, 'medal', 'oranye'],
    [/divisi/, 'sitemap', 'teal'],
    [/status|sifat/, 'check-circle', 'teal'],
    [/nozzle/, 'code-branch', 'pink'],
    [/dispenser/, 'hdd', 'ungu'],
    [/payung/, 'umbrella', 'biru'],
    [/density/, 'flask', 'indigo'],
    [/suhu/, 'thermometer-half', 'merah'],
    [/tinggi/, 'ruler-vertical', 'oranye'],
    [/loss|selisih/, 'balance-scale', 'pink'],
    [/dombak/, 'database', 'teal'],
    [/meter/, 'tachometer-alt', 'pink'],
    [/oktan/, 'fire', 'oranye'],
    [/metode|arus kas/, 'exchange-alt', 'indigo'],
    [/harga|uang|setor|net price|amount|ppn|ppbkb|pph|pajak|penyusutan|saldo/, 'coins', 'hijau'],
    [/bank|rekening/, 'credit-card', 'biru'],
    [/faktur|referensi|nomor|^no\b|kode|singkatan/, 'barcode', 'indigo'],
    [/liter|alokasi|volume|stok/, 'tint', 'biru'],
    [/jumlah|quantity|\brit\b|urutan/, 'layer-group', 'oranye'],
    [/produk|bbm/, 'gas-pump', 'oranye'],
    [/file|foto|lampiran|berkas/, 'paperclip', 'indigo'],
    [/keterangan|catatan|alasan|petunjuk|detail|konten|deskripsi/, 'file-alt', 'pink'],
    [/hari/, 'calendar-day', 'biru'],
    [/spbu|penempatan/, 'building', 'indigo'],
    [/akun|coa|kategori|\btag\b|^jenis|tipe/, 'tags', 'indigo'],
];

export function ikonIsian(label) {
    const teks = String(label ?? '').toLowerCase();
    const [, ikon, warna] = ATURAN.find(([pola]) => pola.test(teks)) ?? [null, 'pen', 'indigo'];
    return { ikon, warna };
}

/** Pisahkan penanda "*" (wajib) dan "(opsional)" / "· opsional" dari label. */
export function pecahLabel(label) {
    const teks = String(label ?? '');
    return {
        teks: teks.replace(/\s*(\*|\(opsional\)|· opsional)$/i, ''),
        wajib: /\*$/.test(teks),
        opsional: /opsional\)?$/i.test(teks),
    };
}

/** Sudut jarum jam (derajat) untuk nilai "HH:MM"; null bila kosong. */
export function sudutJam(nilai) {
    const cocok = /^(\d{1,2}):(\d{2})/.exec(nilai ?? '');
    if (!cocok) return null;
    const [jam, menit] = [Number(cocok[1]), Number(cocok[2])];
    return { jam: (jam % 12) * 30 + menit / 2, menit: menit * 6 };
}

export const kosong = (nilai) => nilai === '' || nilai == null || (Array.isArray(nilai) && !nilai.some((n) => n !== '' && n != null));

/** Pilihan pendek ditampilkan sebagai tombol, sisanya sebagai daftar. */
export const pilihanPendek = (opsi) =>
    opsi.length > 0 && opsi.length <= 4 && opsi.reduce((n, o) => n + String(o.label ?? '').length + 3, 0) <= 40;

const TIPE_PENUH = ['textarea', 'file', 'list', 'multiselect'];
const penutup = (f) => f.type === 'textarea' || /^(status|sifat)/i.test(f.label);

/**
 * Bagi isian menjadi kartu tanpa mengubah urutannya: deret panjang isian jam atau
 * angka mendapat kartu sendiri, begitu pula status dan keterangan di akhir form.
 */
export function bagiIsian(fields, judul = '') {
    const nama = 'Data ' + (judul.split(' — ')[0].replace(/^(tambah|ubah|upload|buat|atur|input)\s+/i, '') || 'utama');
    let akhir = fields.length;
    while (akhir > 0 && penutup(fields[akhir - 1])) akhir--;
    if (akhir < 2) akhir = fields.length;

    const hasil = [];
    const tambah = (judulBagian, ikon, isi) => isi.length && hasil.push({ judul: judulBagian, ikon, fields: isi });
    const kepala = fields.slice(0, akhir);
    let mulai = 0;
    for (let i = 0; i < kepala.length;) {
        const { type } = kepala[i];
        let j = i;
        while (j < kepala.length && kepala[j].type === type) j++;
        if ((type === 'time' || type === 'angka') && j - i >= 4) {
            if (kepala.length - j < 2) j = kepala.length; // satu isian sisa tidak perlu kartu sendiri
            tambah(nama, 'clipboard-list', kepala.slice(mulai, i));
            tambah(type === 'time' ? 'Pengaturan jam' : 'Nominal', type === 'time' ? 'clock' : 'coins', kepala.slice(i, j));
            mulai = j;
        }
        i = j;
    }
    tambah(hasil.length ? 'Lainnya' : nama, 'clipboard-list', kepala.slice(mulai));

    const ekor = fields.slice(akhir);
    const adaTeks = ekor.some((f) => f.type === 'textarea');
    const adaStatus = ekor.some((f) => f.type !== 'textarea');
    tambah(adaTeks && adaStatus ? 'Status dan keterangan' : ekor[0]?.label, adaTeks ? 'file-alt' : 'check-circle', ekor);
    return hasil;
}

const kolom = (f) => /col-md-(\d+)/.exec(f.col ?? '');

/** Lebar kolom (dari 6) tiap isian; isian yang tersisa sendirian melebar memenuhi baris. */
export function lebarIsian(fields) {
    const lebar = fields.map((f) => {
        const md = kolom(f);
        if (TIPE_PENUH.includes(f.type) && !(f.type === 'list' && md)) return 6;
        return md ? Math.round(Number(md[1]) / 2) : 3;
    });
    let awal = 0;
    let isi = 0;
    const tutup = (sampai) => {
        if (isi > 0 && isi < 6) lebar[sampai - 1] += 6 - isi;
        awal = sampai;
        isi = 0;
    };
    lebar.forEach((l, i) => {
        // Pasangan yang ditata server (col-md-6 + col-md-6) tidak boleh terpisah oleh isian tanpa col di depannya.
        if (isi + l > 6 || (i && !kolom(fields[i - 1]) && kolom(fields[i]))) tutup(i);
        isi += l;
        if (isi === 6) tutup(i + 1);
    });
    if (awal < lebar.length) tutup(lebar.length);
    return lebar;
}
