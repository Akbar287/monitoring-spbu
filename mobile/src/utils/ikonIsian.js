/**
 * Ikon dan warna isian form ditebak dari labelnya, supaya data yang sama
 * (mis. dombak, shift, harga) selalu berwarna sama di setiap form.
 * Aturan paling atas menang.
 */
const ATURAN = [
    [/password|sandi/, 'lock-closed', 'merah'],
    [/whatsapp/, 'logo-whatsapp', 'hijau'],
    [/kontak darurat/, 'medkit', 'merah'],
    [/\bhp\b|telepon/, 'call', 'teal'],
    [/email/, 'mail', 'biru'],
    [/username/, 'person', 'ungu'],
    [/tanggal|sejak/, 'calendar', 'merah'],
    [/shift|jam kerja/, 'time', 'ungu'],
    [/^jam |waktu|batas |istirahat/, 'alarm', 'oranye'],
    [/\bnik\b/, 'id-card', 'biru'],
    [/ktp/, 'shield-checkmark', 'teal'],
    [/aktif|digunakan|tarif berlaku|hari kerja/, 'power', 'hijau'],
    [/kelamin/, 'male-female', 'pink'],
    [/lahir|alamat/, 'location', 'merah'],
    [/lahan|satuan/, 'expand', 'teal'],
    [/polisi/, 'car-sport', 'biru'],
    [/supir|petugas|nama lengkap/, 'person', 'ungu'],
    [/jabatan|level/, 'ribbon', 'oranye'],
    [/divisi/, 'git-network', 'teal'],
    [/status/, 'shield-checkmark', 'teal'],
    [/nozzle/, 'git-branch', 'pink'],
    [/dispenser/, 'hardware-chip', 'ungu'],
    [/payung/, 'umbrella', 'biru'],
    [/dombak/, 'server', 'teal'],
    [/tinggi/, 'resize', 'oranye'],
    [/angka meter/, 'speedometer', 'pink'],
    [/oktan/, 'flame', 'oranye'],
    [/metode/, 'swap-horizontal', 'indigo'],
    [/harga|uang|setoran|net price|ppn|ppbkb|pph|penyusutan/, 'cash', 'hijau'],
    [/bank|rekening/, 'card', 'biru'],
    [/faktur|referensi|nomor|^no\b|kode|singkatan/, 'barcode', 'indigo'],
    [/liter|alokasi/, 'water', 'biru'],
    [/jumlah|\brit\b|urutan/, 'layers', 'oranye'],
    [/produk/, 'water', 'oranye'],
    [/keterangan|catatan|alasan/, 'document-text', 'pink'],
    [/hari/, 'today', 'biru'],
    [/spbu|penempatan/, 'business', 'indigo'],
    [/akun|coa/, 'pricetags', 'indigo'],
];

export function ikonIsian(label) {
    const teks = String(label ?? '').toLowerCase();
    const [, ikon, warna] = ATURAN.find(([pola]) => pola.test(teks)) ?? [null, 'create', 'indigo'];
    return { ikon, warna };
}

/** Label berakhiran " *" menandai isian wajib. */
export function pecahLabel(label) {
    const teks = String(label ?? '');
    return { teks: teks.replace(/\s*\*$/, ''), wajib: /\*$/.test(teks) };
}

/** Sudut jarum jam (derajat) untuk nilai "HH:MM"; null bila kosong. */
export function sudutJam(nilai) {
    const cocok = /^(\d{1,2}):(\d{2})/.exec(nilai ?? '');
    if (!cocok) return null;
    const [jam, menit] = [Number(cocok[1]), Number(cocok[2])];
    return { jam: (jam % 12) * 30 + menit / 2, menit: menit * 6 };
}
