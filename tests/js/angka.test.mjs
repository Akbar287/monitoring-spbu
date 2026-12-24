import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { angkaPenuh, angkaPolos, angkaRingkas, ketik, penuhkanTeks, rapikanTeks } from '../../resources/js/inertia/lib/angka.mjs';

// ketik satu per satu seperti pengguna; '<' = backspace di akhir
const tulis = (teks, opsi, awal = '') => [...teks].reduce((k, c) => {
    const baru = c === '<' ? k.teks.slice(0, -1) : k.teks + c;
    return ketik(k, baru, opsi);
}, { teks: awal });
const hasil = (...a) => { const k = tulis(...a); return [k.teks, k.nilai]; };

test('salinan web dan mobile sama persis', () => {
    const baca = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
    assert.equal(baca('../../mobile/src/utils/angka.js'), baca('../../resources/js/inertia/lib/angka.mjs'));
});

test('enam desimal dari server disembunyikan tanpa mengubah angkanya', () => {
    for (const [nilai, ringkas, penuh] of [
        ['8000.000000', '8.000', '8.000'],
        ['1,234,567.500000', '1.234.567', '1.234.567,5'],
        ['156838621.987654', '156.838.621', '156.838.621,987654'],
        ['999999999999999999.123456', '999.999.999.999.999.999', '999.999.999.999.999.999,123456'],
        ['0.7260', '0,726', '0,726'],
        ['0.000000', '0', '0'], ['-0.000000', '0', '0'], ['-1500.25', '-1.500', '-1.500,25'],
        [9500, '9.500', '9.500'], [0, '0', '0'], ['', '', ''], [null, '', ''], [undefined, '', ''],
        ['Tidak ada Data', 'Tidak ada Data', 'Tidak ada Data'],
    ]) assert.deepEqual([angkaRingkas(nilai), angkaPenuh(nilai)], [ringkas, penuh], String(nilai));
});

test('nilai awal formulir dibuat polos', () => {
    assert.deepEqual(['1,234.000000', '1.000000', '9876.543210', '0.000000', '', null, 'teks', 12.5].map(angkaPolos),
        ['1234', '1', '9876.54321', '0', '', '', 'teks', '12.5']);
});

test('angka enam desimal di dalam kalimat ikut dirapikan', () => {
    assert.equal(rapikanTeks('DM4 (Bio Solar: 14,827.000000 Liter)'), 'DM4 (Bio Solar: 14.827 Liter)');
    assert.equal(rapikanTeks('Dexlite: 14827.250000Liter'), 'Dexlite: 14.827Liter');
    assert.equal(rapikanTeks('24.345.20'), '24.345.20');
    assert.equal(rapikanTeks('2026-12-24 06:00'), '2026-12-24 06:00');
    assert.equal(rapikanTeks(null), null);
    assert.equal(rapikanTeks('Rp. 9,876.543210'), 'Rp. 9.876');
    assert.equal(rapikanTeks('-1,234.500000 (-0.250000)'), '-1.234 (-0,25)');
    // desimal yang berarti tetap ada: persen, rit, tinggi; koordinat tidak disentuh
    assert.equal(rapikanTeks('0.250000 %'), '0,25 %');
    assert.equal(rapikanTeks('2.250000', 'Rit'), '2,25');
    assert.equal(rapikanTeks('Rp 17,252,248.500000', 'PPN (11%)'), 'Rp 17.252.248');
    assert.equal(rapikanTeks('-6.123456', 'Latitude'), '-6.123456');
    assert.equal(rapikanTeks('106.123456', 'Longitude'), '106.123456');
    assert.equal(penuhkanTeks('Rp. 9,876.543210'), 'Rp. 9.876,54321');
});

test('pemisah ribuan muncul saat mengetik', () => {
    const jejak = [];
    [...'1234567'].reduce((k, c) => { const n = ketik(k, k.teks + c); jejak.push(n.teks); return n; }, { teks: '' });
    assert.deepEqual(jejak, ['1', '12', '123', '1.234', '12.345', '123.456', '1.234.567']);
    assert.deepEqual(hasil('0'), ['0', '0']);
    assert.deepEqual(hasil('0050'), ['50', '50']);
    assert.deepEqual(hasil('12ab3'), ['123', '123']);
});

test('koma maupun titik dapat dipakai untuk desimal', () => {
    assert.deepEqual(hasil('1234,5'), ['1.234,5', '1234.5']);
    assert.deepEqual(hasil('1234.5'), ['1.234,5', '1234.5']);
    assert.deepEqual(hasil('9876.543210'), ['9.876,543210', '9876.543210']);
    assert.deepEqual(hasil('12.5'), ['12,5', '12.5']);
    assert.deepEqual(hasil('12,125'), ['12,125', '12.125']);
    assert.deepEqual(hasil('12,'), ['12,', '12']);
    assert.deepEqual(hasil(',5'), ['0,5', '0.5']);
    assert.deepEqual(hasil('1,2,3'), ['1,23', '1.23']);
    assert.deepEqual(hasil('1,12345678'), ['1,123456', '1.123456']);
});

test('titik ribuan yang diketik sendiri tidak berubah menjadi desimal', () => {
    assert.deepEqual(hasil('1.000'), ['1.000', '1000']);
    assert.deepEqual(hasil('1.000.000'), ['1.000.000', '1000000']);
    assert.deepEqual(hasil('12.500.000,75'), ['12.500.000,75', '12500000.75']);
    assert.deepEqual(hasil('150.000.000'), ['150.000.000', '150000000']);
});

test('kolom presisi selalu membaca titik sebagai desimal', () => {
    assert.deepEqual(hasil('0.726', { presisi: true }), ['0,726', '0.726']);
    assert.deepEqual(hasil('0.726'), ['0,726', '0.726']);
    assert.deepEqual(hasil('11.125', { presisi: true }), ['11,125', '11.125']);
    assert.deepEqual(hasil('123.45', { presisi: true, desimal: 1 }), ['123,4', '123.4']);
});

test('bilangan bulat menolak desimal, minus hanya bila diizinkan', () => {
    assert.deepEqual(hasil('92,5', { desimal: 0 }), ['925', '925']);
    assert.deepEqual(hasil('1.500', { desimal: 0 }), ['1.500', '1500']);
    assert.deepEqual(hasil('-1500'), ['1.500', '1500']);
    assert.deepEqual(hasil('-1500', { negatif: true }), ['-1.500', '-1500']);
    assert.deepEqual(hasil('-', { negatif: true }), ['-', '']);
});

test('menghapus melewati pemisah ribuan', () => {
    assert.deepEqual(hasil('12345<'), ['1.234', '1234']);
    assert.deepEqual(hasil('1234<<<<'), ['', '']);
    // backspace tepat di belakang titik: angka di kirinya yang terhapus
    let k = ketik({ teks: '12.345' }, '12345', { karet: 2 });
    assert.deepEqual([k.teks, k.karet], ['1.345', 2]);
    // tombol Delete tepat di depan titik
    k = ketik({ teks: '12.345' }, '12345', { karet: 2, maju: true });
    assert.deepEqual([k.teks, k.karet], ['1.245', 3]);
});

test('kursor tetap di tempat saat menyunting di tengah', () => {
    let k = ketik({ teks: '1.234' }, '1.9234', { karet: 3 });
    assert.deepEqual([k.teks, k.karet], ['19.234', 3]);
    k = ketik({ teks: '1.234,56' }, '1.2934,56', { karet: 4 });
    assert.deepEqual([k.teks, k.karet, k.nilai], ['12.934,56', 4, '12934.56']);
    k = ketik({ teks: '1.234' }, '1.2.34', { karet: 4 });
    assert.deepEqual([k.teks, k.nilai], ['12,34', '12.34']);
});

test('menimpa seluruh isi dengan angka yang mirip ujungnya', () => {
    // "9.876,54321" diblok lalu diketik 10000: angka pertama sama dengan angka terakhir isi lama
    for (const web of [true, false]) {
        let k = ketik({ teks: '9.876,54321' }, '1', { karet: web ? 1 : null });
        assert.deepEqual([k.teks, k.karet], ['1', 1]);
        for (const c of '0000') k = ketik(k, k.teks.slice(0, k.karet) + c + k.teks.slice(k.karet), { karet: web ? k.karet + 1 : null });
        assert.deepEqual([k.teks, k.nilai], ['10.000', '10000']);
    }
});

test('tempelan dari Excel, aplikasi, dan rupiah dibaca benar', () => {
    for (const [tempel, nilai, opsi] of [
        ['8,000.000000', '8000.000000'], ['1.234.567,89', '1234567.89'], ['1,234,567.89', '1234567.89'],
        ['Rp 1.500.000', '1500000'], ['Rp. 1.500', '1500'], ['1234.56', '1234.56'], ['0.726', '0.726'],
        ['8.000', '8000'], ['31.500', '31.500', { presisi: true }], ['1,234,567', '1234567'], [' 9500 ', '9500'],
    ]) assert.equal(ketik({ teks: '' }, tempel, opsi).nilai, nilai, tempel);
    assert.equal(ketik({ teks: '5.000' }, '1.234,5', { karet: 7 }).nilai, '1234.5');
});

test('ketikan cepat di ponsel yang mendahului format tidak merusak angka', () => {
    // teks terformat belum sempat terpasang: masukan berikutnya dibangun di atas teks mentah
    let k = ketik({ teks: '1.234' }, '1.2345');
    k = ketik(k, '1.23456');
    assert.deepEqual([k.teks, k.nilai], ['123.456', '123456']);
    k = ketik({ teks: '12.345' }, '12.34');
    k = ketik(k, '12.3');
    assert.deepEqual([k.teks, k.nilai], ['123', '123']);
});
