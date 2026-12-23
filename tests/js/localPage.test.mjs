import test from 'node:test';
import assert from 'node:assert/strict';
import { localPage } from '../../resources/js/inertia/lib/localPage.mjs';

const columns = [
    { data: 'tanggal', format: 'date' },
    { data: 'total', format: 'number' },
    { data: 'detailUrl', searchable: false },
];
const rows = [
    { tanggal: '2026-12-02', total: '8000.100000', detailUrl: '/kitir/a' },
    { tanggal: '2026-12-23', total: '8000.020000', detailUrl: '/kitir/b' },
];

test('urutkan tanggal terbaru dan volume desimal sebelum membagi halaman', () => {
    const first = localPage(rows, columns, '', { col: 0, dir: 'desc' }, 0, 1);
    assert.deepEqual(first, { rows: [rows[1]], total: 2, filtered: 2 });
    assert.deepEqual(localPage(rows, columns, '', { col: 1, dir: 'asc' }, 1, 1).rows, [rows[0]]);
    assert.equal(rows[0].detailUrl, '/kitir/a');
});

test('pencarian mengenali tanggal dan angka Indonesia serta mengabaikan URL', () => {
    for (const term of ['23 Desember', '2026-12-23', '8.000,02']) {
        assert.deepEqual(localPage(rows, columns, term, null, 0, 10).rows, [rows[1]]);
    }
    assert.equal(localPage(rows, columns, 'kitir', null, 0, 10).filtered, 0);
});
