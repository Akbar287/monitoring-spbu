import test from 'node:test';
import assert from 'node:assert/strict';
import { REGISTRY, fieldUntuk } from '../src/master/registry.js';

test('kontak darurat pegawai opsional dan ada di form tambah, ubah, dan detail', () => {
    for (const [nama, maks] of [['nama_emergency', 255], ['no_hp_emergency', 16], ['no_wa_emergency', 16]]) {
        for (const mode of ['buat', 'ubah']) {
            const field = fieldUntuk('member', mode).find((f) => f.name === nama);
            assert.equal(field?.maxLength, maks);
            assert.ok(!field.required);
        }
        assert.ok(REGISTRY.member.detail.some((baris) => baris.key === nama));
    }
});
