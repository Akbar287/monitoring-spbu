import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { ikonIsian, pecahLabel, sudutJam } from '../src/utils/ikonIsian.js';

const glyph = createRequire(import.meta.url)('@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/Ionicons.json');
const baca = dir => readdirSync(dir, { withFileTypes: true }).flatMap(f =>
    f.isDirectory() ? baca(`${dir}/${f.name}`) : [readFileSync(`${dir}/${f.name}`, 'utf8')]);
const sumber = baca(new URL('../src', import.meta.url).pathname);

test('label isian mendapat ikon yang tepat', () => {
    const ikon = label => ikonIsian(label).ikon;
    assert.equal(ikon('Tanggal Lahir *'), 'calendar');
    assert.equal(ikon('Tempat Lahir *'), 'location');
    assert.equal(ikon('Harga beli per liter'), 'cash');
    assert.equal(ikon('Jumlah (liter) *'), 'water');
    assert.equal(ikon('No. WhatsApp Darurat'), 'logo-whatsapp');
    assert.equal(ikon('Akun aktif'), 'power');
    assert.equal(ikon('Label tak dikenal'), 'create');
});

test('semua isian di aplikasi memakai ikon Ionicons yang ada', () => {
    const label = sumber.flatMap(s => [...s.matchAll(/label[=:]\s*["']([^"']+)["']/g)].map(m => m[1]));
    assert.ok(label.length > 100);
    for (const l of label) assert.ok(ikonIsian(l).ikon in glyph, l);
    const eksplisit = sumber.flatMap(s => [...s.matchAll(/ikon[=:]\s*\{?\[?((?:["'][a-z-]+["'][,\s]*)+)/g)]
        .flatMap(m => [...m[1].matchAll(/["']([a-z-]+)["']/g)].map(x => x[1])));
    for (const i of eksplisit) assert.ok(i in glyph, i);
});

test('tanda wajib dan jarum jam', () => {
    assert.deepEqual(pecahLabel('Dombak *'), { teks: 'Dombak', wajib: true });
    assert.deepEqual(pecahLabel('Catatan'), { teks: 'Catatan', wajib: false });
    assert.deepEqual(sudutJam('15:30'), { jam: 105, menit: 180 });
    assert.equal(sudutJam(''), null);
});
