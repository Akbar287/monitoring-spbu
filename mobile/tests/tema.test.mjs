import test from 'node:test';
import assert from 'node:assert/strict';
import { palet, temaAktif } from '../src/palet.js';

test('pilihan manual mengalahkan perubahan skema perangkat', () => {
    for (const mode of ['light', 'dark']) {
        assert.equal(temaAktif(mode, 'dark'), mode);
        assert.equal(temaAktif(mode, 'light'), mode);
    }
});

test('mode Sistem dan pilihan yang tidak dikenal mengikuti perangkat', () => {
    for (const mode of ['system', undefined, 'lama']) {
        assert.equal(temaAktif(mode, 'dark'), 'dark');
        assert.equal(temaAktif(mode, 'light'), 'light');
        assert.equal(temaAktif(mode, null), 'light');
    }
});

function luminansi(hex) {
    const [r, g, b] = hex.slice(1).match(/../g).map(x => parseInt(x, 16) / 255)
        .map(x => x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function cekKontras(teks, latar) {
    const [rendah, tinggi] = [luminansi(teks), luminansi(latar)].sort((a, b) => a - b);
    assert.ok((tinggi + 0.05) / (rendah + 0.05) >= 4.5, teks + ' pada ' + latar);
}

for (const [mode, { colors, aksen }] of Object.entries(palet)) {
    test('keterbacaan teks, label dan badge dalam tema ' + mode, () => {
        for (const latar of [colors.surface, colors.input, colors.background]) {
            for (const tinta of [colors.text, colors.textMuted, colors.primary]) cekKontras(tinta, latar);
        }
        for (const a of Object.values(aksen)) {
            cekKontras(a.teks, a.lembut);
            cekKontras(a.teks, colors.surface);
            cekKontras(colors.atasGradien, a.solid);
        }
    });
}
