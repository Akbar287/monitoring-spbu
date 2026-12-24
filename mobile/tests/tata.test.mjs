import test from 'node:test';
import assert from 'node:assert/strict';
import { LEBAR_REL, hitungTata, jumlahKolom, lebarIsi, lebarUbin, susunBaris } from '../src/utils/tata.js';

test('ponsel dan split view sempit memakai tampilan ponsel', () => {
    // potret, ponsel besar, ponsel direbahkan, iPad split view separuh
    for (const [w, h] of [[360, 800], [440, 956], [932, 430], [590, 1180]]) {
        assert.deepEqual({ ...hitungTata(w, h), lanskap: null }, { tablet: false, lanskap: null, layar: w }, `${w}x${h}`);
    }
});

test('tablet dikenali di kedua arah dan lebar rel dikurangkan', () => {
    assert.deepEqual(hitungTata(820, 1180), { tablet: true, lanskap: false, layar: 820 - LEBAR_REL });
    assert.deepEqual(hitungTata(1180, 820), { tablet: true, lanskap: true, layar: 1180 - LEBAR_REL });
    assert.equal(hitungTata(600, 960).tablet, true);
});

test('jumlah kolom mengikuti lebar isi', () => {
    const isi = (w, h, lebar = true) => lebarIsi(hitungTata(w, h).layar, lebar);
    assert.equal(jumlahKolom(isi(600, 960)), 1);              // tablet 7": kolom akan terlalu sempit
    assert.equal(jumlahKolom(isi(744, 1133)), 2);             // iPad mini
    assert.equal(jumlahKolom(isi(1180, 820), { maks: 3 }), 3); // lanskap
    assert.equal(jumlahKolom(isi(1366, 1024)), 2);            // tidak melebihi maks
    assert.equal(jumlahKolom(isi(1180, 820, false), { dalamKartu: true }), 2);
});

test('ubin mengisi baris tanpa meluber dan baris terakhir ditambal', () => {
    for (const isi of [600, 676, 1036, 1148]) {
        const n = jumlahKolom(isi, { min: 195, maks: 5 });
        const total = lebarUbin(isi, n) * n + 12 * (n - 1);
        assert.ok(total <= isi && total > isi - n, `${isi}: ${total}`);
    }
    assert.deepEqual(susunBaris([1, 2, 3, 4], 3), [[1, 2, 3], [4, null, null]]);
    assert.deepEqual(susunBaris([], 3), []);
});
