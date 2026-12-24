// Tanggal menurut jam perangkat. Jangan pakai toISOString(): hasilnya UTC, jadi di
// WIB tanggal 1 pukul 00.00 terbaca sebagai hari sebelumnya.
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const hariIni = (d = new Date()) => iso(d);
export const awalBulan = (d = new Date()) => iso(new Date(d.getFullYear(), d.getMonth(), 1));
export const akhirBulan = (d = new Date()) => iso(new Date(d.getFullYear(), d.getMonth() + 1, 0));
