export const moduleArt = {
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

export const viewModes = [
    ['list', 'Daftar', 'list-ul'],
    ['grid', 'Kartu', 'th-large'],
    ['table', 'Tabel', 'table'],
];

export function savedView(key, modes = viewModes) {
    try {
        const value = localStorage.getItem(key);
        if (modes.some(([id]) => id === value)) return value;
    } catch { /* Penyimpanan browser dinonaktifkan. */ }
    return 'grid';
}

export function saveView(key, value) {
    try { localStorage.setItem(key, value); } catch { /* Pilihan tetap berlaku selama halaman terbuka. */ }
}

export function recordArt(title, path) {
    if (Object.hasOwn(moduleArt, title)) return moduleArt[title];
    const context = title || path;
    const matches = [
        [/file|lampiran|laporan|jurnal|notifikasi|artikel|pajak|surat/i, 'news'],
        [/pegawai|member|jabatan|petugas|operator/i, 'member'],
        [/totalisator|monitoring|meter/i, 'gauge'],
        [/dombak|tangki/i, 'tank'],
        [/produk|bbm|nozzle|dispenser/i, 'product'],
        [/pengiriman|transfer/i, 'delivery'],
        [/pembayaran|setor|penitipan|bank|kas|penjualan/i, 'wallet'],
        [/jadwal|absen|kehadiran|periode/i, 'calendar'],
        [/pembelian|pengadaan|rencana/i, 'package'],
        [/kualitas|tera|astm/i, 'scale'],
    ];
    return matches.find(([pattern]) => pattern.test(context))?.[1] ||
        ({ procurement: 'package', financial: 'finance', stok: 'drop', setoran: 'wallet',
            artikel: 'news', tera: 'scale', jadwal_absensi: 'calendar' })[path.split('/')[1]] || 'data';
}

// Bentangkan header bertingkat (misalnya awal, penerimaan, akhir pada Kualitas Minyak).
export function columnLabels(head) {
    const rows = Array.from(head?.rows || []);
    const matrix = rows.map(() => []);
    rows.forEach((row, y) => {
        let x = 0;
        for (const cell of row.cells) {
            while (matrix[y][x] !== undefined) x++;
            const text = Array.from(cell.childNodes, node => node.textContent).join(' ').trim().replace(/\s+/g, ' ');
            for (let i = y; i < y + cell.rowSpan && i < matrix.length; i++) {
                for (let j = x; j < x + cell.colSpan; j++) matrix[i][j] = text;
            }
            x += cell.colSpan;
        }
    });
    return (matrix[0] || []).map((_, x) => [...new Set(matrix.map(row => row[x]).filter(Boolean))].join(' · '));
}

function statusTone(value) {
    if (/^(aktif|ya|selesai|disetujui|diterima|lunas|berhasil|valid|digunakan|hadir|approved|lanjut)$/i.test(value)) return 'good';
    if (/^(tidak aktif|nonaktif|tidak|ditolak|gagal|batal|dibatalkan|rejected)$/i.test(value)) return 'bad';
    if (/^(menunggu|proses|belum|pending|draf)/i.test(value)) return 'pending';
    return '';
}

// Hanya atribut presentasi. Form, tautan, dan handler asli tetap berada di sel yang sama.
export function describeRecords(table) {
    const labels = columnLabels(table.tHead);
    const meaningful = label => !/^(#|no\.?|nomor|aksi|action|opsi|status|aktif|gambar|foto)$/i.test(label);
    const named = labels.findIndex(label => /^(nama(?! jenis)|judul|produk|pegawai|tangki|dombak|nomor lo|no\.? (lo|do)|keterangan akun)/i.test(label));
    const primary = Math.max(0, named >= 0 ? named : labels.findIndex(meaningful));
    const status = labels.findIndex(label => /^(status|aktif|keaktifan|selesai)$/i.test(label));
    for (const body of table.tBodies) {
        for (const row of body.rows) {
            let x = 0;
            const message = row.cells.length === 1 && row.cells[0].colSpan > 1;
            row.toggleAttribute('data-message', message);
            for (const cell of row.cells) {
                const label = labels[x] || '';
                cell.dataset.label = message ? '' : label;
                const isAction = /^(aksi|action|opsi|pilihan)$/i.test(label);
                cell.dataset.field = message ? 'message' : isAction ? 'actions' : x === primary ? 'title'
                    : x === status ? 'status' : 'value';
                // Hanya status teks pendek yang boleh diposisikan di atas ilustrasi.
                const value = x === status && !cell.childElementCount ? cell.textContent.trim() : '';
                const tone = value.length <= 16 ? statusTone(value) : '';
                if (tone && !message) cell.dataset.tone = tone;
                else delete cell.dataset.tone;
                cell.toggleAttribute('data-detail', isAction && cell.childElementCount === 1
                    && cell.firstElementChild.matches('a') && cell.textContent.trim() === 'Detail');
                x += cell.colSpan;
            }
        }
    }
}
