import test from 'node:test';
import assert from 'node:assert/strict';
import { columnLabels, describeRecords, recordArt, savedView } from '../../resources/js/recordViews.mjs';

function cell(textContent, colSpan = 1, rowSpan = 1) {
    return {
        textContent, colSpan, rowSpan, childNodes: [{ textContent }], childElementCount: 0,
        dataset: {}, toggleAttribute(name, value) { this[name] = value; },
    };
}

test('kolom bertingkat membedakan density awal, penerimaan, dan akhir', () => {
    const rows = [
        { cells: [cell('Tanggal', 1, 3), cell('Awal', 2), cell('Penerimaan'), cell('Akhir'), cell('Aksi', 1, 3)] },
        { cells: [cell('Jam', 1, 2), cell('Density', 1, 2), cell('PNBP'), cell('Density', 1, 2)] },
        { cells: [cell('Density')] },
    ];
    assert.deepEqual(columnLabels({ rows }), [
        'Tanggal', 'Awal · Jam', 'Awal · Density', 'Penerimaan · PNBP · Density', 'Akhir · Density', 'Aksi',
    ]);
});

test('identitas, status dan tautan asli tetap benar sesudah pembaruan baris', () => {
    const header = { cells: ['No', 'Nama Produk', 'Aktif', 'Aksi'].map(text => cell(text)) };
    const link = { matches: selector => selector === 'a' };
    const action = { ...cell('Detail'), firstElementChild: link, childElementCount: 1 };
    const row = { ...cell(''), cells: [cell('1'), cell('Pertalite'), cell('Aktif'), action] };
    const table = { tHead: { rows: [header] }, tBodies: [{ rows: [row] }] };
    describeRecords(table);
    assert.deepEqual(row.cells.map(c => c.dataset.field), ['value', 'title', 'status', 'actions']);
    assert.equal(row.cells[2].dataset.tone, 'good');
    assert.equal(action['data-detail'], true);
    assert.equal(action.firstElementChild, link);
    row.cells[2].textContent = 'Tidak Aktif';
    describeRecords(table);
    assert.equal(row.cells[2].dataset.tone, 'bad');
    row.cells = [cell('Tidak ada data', 4)];
    describeRecords(table);
    assert.equal(row['data-message'], true);
    assert.equal(row.cells[0].dataset.label, '');
});

test('tabel tanpa header kolom, ilustrasi modul dan penyimpanan yang diblokir', () => {
    assert.deepEqual(columnLabels(null), []);
    assert.equal(recordArt('Produk', '/master/produk'), 'product');
    assert.equal(recordArt('Pengiriman', '/procurement/delivery'), 'delivery');
    const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    try {
        Object.defineProperty(globalThis, 'localStorage', { configurable: true, get() { throw new Error('blocked'); } });
        assert.equal(savedView('test'), 'grid');
    } finally {
        if (descriptor) Object.defineProperty(globalThis, 'localStorage', descriptor);
        else delete globalThis.localStorage;
    }
});
