import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { bagiIsian, ikonIsian, kosong, lebarIsian, pecahLabel, pilihanPendek, sudutJam } from '../../resources/js/inertia/lib/isian.mjs';

test('pasangan kolom dari server tetap sejajar', () => {
    const muatan = [{ type: 'date' }, { type: 'text', col: 'col-md-6' }, { type: 'list', col: 'col-md-6' }, { type: 'text' }, { type: 'multiselect' }, { type: 'textarea' }];
    assert.deepEqual(lebarIsian(muatan), [6, 3, 3, 6, 6, 6]);
    assert.deepEqual(lebarIsian([{ col: 'col-md-4' }, { col: 'col-md-4' }, { col: 'col-md-4' }]), [2, 2, 2]);
    assert.deepEqual(lebarIsian([{ col: 'col-md-8' }, { col: 'col-md-4' }, {}]), [4, 2, 6]);
    assert.deepEqual(lebarIsian([]), []);
});

test('pembagian kartu tidak menghilangkan atau menukar isian', () => {
    const jenis = ['text', 'angka', 'angka', 'angka', 'angka', 'angka', 'time', 'time', 'select', 'textarea', 'file', 'date'];
    for (let n = 1; n <= 40; n++) {
        const fields = Array.from({ length: n }, (_, i) => ({ name: 'f' + i, label: 'Isian ' + i, type: jenis[(i * 7 + n) % jenis.length] }));
        const kartu = bagiIsian(fields, 'Tambah Data');
        assert.deepEqual(kartu.flatMap((k) => k.fields), fields);
        assert.ok(kartu.every((k) => k.fields.length && k.judul && k.ikon));
    }
});

test('judul kartu tanpa kata kerja dan kode pesanan', () => {
    assert.equal(bagiIsian([{ name: 'a', label: 'A', type: 'text' }], 'Atur Muatan Truk — PO-1')[0].judul, 'Data Muatan Truk');
});

test('label dipecah menjadi teks, wajib, dan opsional', () => {
    assert.equal(pecahLabel('Tanggal Catatan *').teks, 'Tanggal Catatan');
    assert.equal(pecahLabel('Nama Kontak Darurat (opsional)').teks, 'Nama Kontak Darurat');
    assert.equal(pecahLabel('Volume PNBP (liter) · opsional').teks, 'Volume PNBP (liter)');
    assert.equal(pecahLabel('Nomor DO').teks, 'Nomor DO');
});

test('angka nol dan false tetap dianggap terisi', () => {
    assert.deepEqual(['', null, undefined, [], 0, '0'].map(kosong), [true, true, true, true, false, false]);
    assert.deepEqual(sudutJam('') ?? null, sudutJam(null) ?? null);
});

test('hanya daftar pendek yang menjadi tombol pilihan', () => {
    const opsi = (...label) => label.map((l) => ({ value: l, label: l }));
    assert.ok(pilihanPendek(opsi('Pria', 'Wanita')));
    assert.ok(!pilihanPendek(opsi('A', 'B', 'C', 'D', 'E')));
    assert.ok(!pilihanPendek(opsi('Nama pilihan yang sangat panjang sekali', 'Nama lain yang juga panjang')));
});

test('ikon isian berupa nama Font Awesome dan warna yang ada di CSS', () => {
    const css = readFileSync(new URL('../../resources/js/inertia/Components/form3d.css', import.meta.url), 'utf8');
    for (const label of ['Nama', 'NIK', 'Harga Jual', 'Tanggal', 'Jam Kerja', 'Volume', 'Nomor Polisi', 'Catatan', 'Produk', 'xyz', '']) {
        const { ikon, warna } = ikonIsian(label);
        assert.match(ikon, /^[a-z0-9-]+$/);
        assert.ok(css.includes('.rona-' + warna), warna);
    }
});
