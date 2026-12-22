import { Procurement } from '../api/endpoints';

/**
 * Konfigurasi alur Procurement. Layar daftar bersifat generik dan
 * membaca definisi dari sini; layar detail tetap khusus per tahap karena
 * aksinya berbeda-beda.
 */
export const TAHAP = {
    kitir: {
        label: 'Kitir', deskripsi: 'Alokasi produk subsidi', ikon: 'calendar-outline', warna: 'teal',
        daftar: params => Procurement.kitir.daftar(params), layarDetail: 'Kitir', layarTambah: 'Kitir',
    },
    perencanaan: {
        label: 'Perencanaan',
        ikon: 'clipboard-outline',
        warna: 'indigo',
        deskripsi: 'Produk, volume, dan harga beli',
        daftar: (params) => Procurement.perencanaan.daftar(params),
        layarDetail: 'Dokumen',
        layarTambah: 'RencanaBaru',
        filter: [
            { key: 'aktif', label: 'Aktif' },
            { key: 'ditolak', label: 'Ditolak' },
            { key: 'semua', label: 'Semua' },
        ],
    },
    ms2: {
        label: 'MS2',
        ikon: 'swap-horizontal-outline',
        warna: 'oranye',
        deskripsi: 'Shift produk dan kode SMS',
        daftar: (params) => Procurement.ms2.daftar(params),
        layarDetail: 'Ms2',
    },
    pembayaran: {
        label: 'Pembayaran',
        ikon: 'card-outline',
        warna: 'hijau',
        deskripsi: 'Invoice & konfirmasi',
        daftar: (params) => Procurement.pembayaran.daftar(params),
        layarDetail: 'Pembayaran',
    },
    delivery: {
        label: 'Pengiriman',
        ikon: 'bus-outline',
        warna: 'biru',
        deskripsi: 'Pengiriman & dokumen LO',
        daftar: (params) => Procurement.delivery.daftar(params),
        layarDetail: 'Delivery',
        filter: [
            { key: 'berjalan', label: 'Berjalan' },
            { key: 'selesai', label: 'Selesai' },
            { key: 'semua', label: 'Semua' },
        ],
    },
    pembelian: {
        label: 'Pembelian lama',
        ikon: 'cart-outline',
        warna: 'ungu',
        deskripsi: 'Tinjau dokumen sebelum migrasi',
        daftar: (params) => Procurement.pembelian.daftar(params),
        layarDetail: 'Dokumen',
    },
};

export const DAFTAR_TAHAP = Object.entries(TAHAP).map(([key, konf]) => ({ key, ...konf }));
