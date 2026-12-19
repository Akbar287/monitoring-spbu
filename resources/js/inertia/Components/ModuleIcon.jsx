const art = {
    'Master Data': 'data', Aset: 'data', Konfigurasi: 'data', Level: 'data', Divisi: 'data',
    Procurement: 'package', Fasilitas: 'package', MS2: 'package',
    'Manajemen Persediaan': 'drop', 'Penerimaan BBM': 'drop', 'Kualitas Minyak': 'drop',
    Tera: 'scale', 'Stok Taking': 'scale', 'Stok Peminjaman Tera': 'scale',
    Totalisator: 'gauge', 'Monitoring Stok': 'gauge',
    Setoran: 'wallet', Pembayaran: 'wallet', 'Setoran Bank': 'wallet', 'Petty Cash': 'wallet',
    Artikel: 'news', Post: 'news', Kitir: 'news', 'Rekap Pajak': 'news',
    Financial: 'finance', Harga: 'finance', 'Laba Rugi': 'finance', 'Arus Kas': 'finance',
    'Jadwal & Absensi': 'calendar', Kehadiran: 'calendar', Hari: 'calendar', Perencanaan: 'calendar',
    Absensi: 'calendar', 'Penjadwalan Pegawai': 'calendar', 'Jam Kerja': 'calendar',
    Pegawai: 'member', Jabatan: 'member', Produk: 'product', Dispenser: 'product',
    Dombak: 'tank', 'Volume Dombak': 'tank', Pengiriman: 'delivery', 'Stok Transfer': 'delivery',
};

export default function ModuleIcon({ name, children }) {
    const kind = art[name];
    return kind ? <span className={'module-art art-' + kind} aria-hidden="true" /> : children;
}
