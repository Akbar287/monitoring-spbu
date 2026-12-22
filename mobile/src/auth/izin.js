// Tanpa matriks, pertahankan akses aplikasi sebelum aktivasi Spatie.
const pribadi = ['dashboard', 'profil', 'jadwal', 'kehadiran', 'notifikasi'];

export function boleh(user, menu, kelola = false) {
    if (!user || !menu) return false;
    if (!user.permissions && menu === persediaan.VolumeDombak) return !kelola && user.akses_volume_dombak === true;
    if (!user.permissions) return pribadi.includes(menu) || user.akses_penuh === true;
    const nilai = user.permissions[menu];
    return nilai === 'Kelola' || (!kelola && nilai === 'Lihat');
}

export const persediaan = {
    Monitoring: 'persediaan/monitoring',
    VolumeDombak: 'persediaan/volume-dombak',
    Validasi: 'persediaan/validasi-penerimaan',
    Penerimaan: 'persediaan/penerimaan',
    StokTaking: 'persediaan/stok-taking',
    StokTransfer: 'persediaan/stok-transfer',
    StokSummary: 'persediaan/summary',
    Totalisator: 'totalisator',
    Setoran: 'setoran',
};

export function grupKelola(user, grup) {
    return grup.map(g => ({
        ...g, items: g.items.filter(r => boleh(user, r.endpoint)),
    })).filter(g => g.items.length > 0);
}

export function tabUntuk(user, grup) {
    return {
        beranda: ['dashboard', 'analitik', 'notifikasi'].some(key => boleh(user, key)),
        jadwal: user?.tanpa_jadwal !== true && boleh(user, 'jadwal'),
        procurement: !user?.permissions ? user?.akses_penuh === true
            : Object.keys(user.permissions).some(key => key.startsWith('procurement/') && boleh(user, key)),
        persediaan: ['persediaan/ringkasan', ...Object.values(persediaan)].some(key => boleh(user, key)),
        master: grupKelola(user, grup).length > 0,
    };
}
