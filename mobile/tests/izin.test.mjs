import test from 'node:test';
import assert from 'node:assert/strict';
import { boleh, grupKelola, tabUntuk } from '../src/auth/izin.js';
import { GRUP } from '../src/master/registry.js';

test('profil sebelum aktivasi mengikuti akses lama', () => {
    const biasa = { akses_penuh: false };
    assert.deepEqual(tabUntuk(biasa, GRUP), {
        beranda: true, jadwal: true, procurement: false, persediaan: false, master: false,
    });
    assert.equal(boleh(biasa, 'profil', true), true);
    assert.equal(boleh(biasa, 'analitik'), false);
    assert.deepEqual(grupKelola({ akses_penuh: true }, GRUP), GRUP);
});

test('matriks kosong menolak layanan meskipun akses penuh lama masih ada', () => {
    const user = { akses_penuh: true, permissions: {} };
    assert.ok(Object.values(tabUntuk(user, GRUP)).every(v => !v));
    assert.equal(boleh(user, 'profil'), false);
});

test('menu tunggal membuka tab yang sesuai tanpa akses ke ringkasan', () => {
    for (const [menu, tab] of [['persediaan/volume-dombak', 'persediaan'],
        ['procurement/delivery', 'procurement'], ['procurement/kitir', 'procurement'],
        ['persediaan/validasi-penerimaan', 'persediaan'], ['totalisator', 'persediaan'],
        ['persediaan/stok-taking', 'persediaan'], ['financial/neraca', 'master'], ['master/member', 'master'],
        ['konfigurasi/level', 'master'], ['analitik', 'beranda'], ['jadwal', 'jadwal']]) {
        const user = { permissions: { [menu]: 'Lihat' } };
        const tabs = tabUntuk(user, GRUP);
        assert.deepEqual(Object.keys(tabs).filter(k => tabs[k]), [tab]);
        assert.equal(boleh(user, menu, true), false);
        if (tab === 'master') {
            assert.deepEqual(grupKelola(user, GRUP).flatMap(g => g.items.map(r => r.endpoint)), [menu]);
        }
        user.permissions[menu] = 'Kelola';
        assert.equal(boleh(user, menu, true), true);
    }
});

test('izin ATG operator mandiri sebelum aktivasi dan tunduk pada matriks aktif', () => {
    const operator = { akses_penuh: false, akses_volume_dombak: true };
    assert.equal(tabUntuk(operator, GRUP).persediaan, true);
    assert.equal(boleh(operator, 'persediaan/volume-dombak'), true);
    assert.equal(boleh(operator, 'persediaan/monitoring'), false);
    assert.equal(boleh({ ...operator, permissions: {} }, 'persediaan/volume-dombak'), false);
    assert.equal(boleh({ akses_penuh: true }, 'persediaan/volume-dombak'), false);
});

test('izin verifikasi LO tidak memberi akses bongkar atau pengiriman', () => {
    const user = { permissions: { 'persediaan/validasi-penerimaan': 'Kelola' } };
    assert.equal(boleh(user, 'persediaan/penerimaan', true), false);
    assert.equal(boleh(user, 'procurement/delivery'), false);
});
