import test from 'node:test';
import assert from 'node:assert/strict';

process.env.TZ = 'Asia/Jakarta';
const { hariIni, awalBulan, akhirBulan } = await import('../src/utils/tanggal.js');

test('tanggal bawaan memakai jam perangkat, bukan UTC', () => {
    const pagi = new Date(2026, 11, 24, 5, 30);
    assert.equal(hariIni(pagi), '2026-12-24');
    assert.equal(awalBulan(pagi), '2026-12-01');
    assert.equal(akhirBulan(pagi), '2026-12-31');
    assert.equal(akhirBulan(new Date(2028, 1, 10)), '2028-02-29');
    assert.equal(awalBulan(new Date(2027, 0, 1, 0, 1)), '2027-01-01');
});
