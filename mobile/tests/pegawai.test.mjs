import test from 'node:test';
import assert from 'node:assert/strict';
import { REGISTRY, fieldUntuk } from '../src/master/registry.js';

test('nomor darurat pegawai opsional dan ada di form tambah, ubah, dan detail', () => {
    for (const nama of ['no_hp_emergency', 'no_wa_emergency']) {
        for (const mode of ['buat', 'ubah']) {
            const field = fieldUntuk('member', mode).find((f) => f.name === nama);
            assert.equal(field?.maxLength, 16);
            assert.ok(!field.required);
        }
        assert.ok(REGISTRY.member.detail.some((baris) => baris.key === nama));
    }
});
