import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { cekUkuran, MAKS_UNGGAH_KB } from '../src/utils/unggah.js';

test('gambar tepat 5 MB lolos, lebih dari itu ditolak', () => {
    cekUkuran({ fileSize: 5 * 1024 * 1024 });
    cekUkuran({ uri: 'a.jpg' });
    cekUkuran('file:///a.jpg');
    assert.throws(() => cekUkuran({ fileSize: 5 * 1024 * 1024 + 1 }), /maksimal 5 MB/);
    assert.throws(() => cekUkuran({ fileSize: 3 * 1024 * 1024 }, 2048), /maksimal 2 MB/);
});

test('batas mobile sama dengan server', () => {
    const php = readFileSync(new URL('../../app/Support/Upload.php', import.meta.url), 'utf8');
    assert.equal(Number(/MAKS_KB = (\d+)/.exec(php)[1]), MAKS_UNGGAH_KB);
});
