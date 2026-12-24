import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { Persediaan } from '../../api/endpoints';
import { Miniatur } from '../../components/Dimensi';
import { Card, ErrorState, Halaman, Loading, Notice, SectionTitle } from '../../components/ui';
import { Petak, useTata } from '../../components/Tata';
import { useMuat } from '../../hooks/useMuat';
import { buatGaya, ditekan, radius, spacing, useTema } from '../../theme';
import { liter, tanggalPendek } from '../../utils/format';

const WARNA = ['biru', 'hijau', 'teal', 'oranye', 'ungu'];
const UKURAN = [
    ['volume_l', 'Volume', 'L'],
    ['tc_volume_l', 'Vol. TC', 'L'],
    ['temp_c', 'Suhu', '°C'],
    ['level_mm', 'Tinggi', 'mm'],
    ['water', 'Air', ''],
];

function nilai(n, unit) {
    if (!Number.isFinite(n)) return '—';
    return (n.toLocaleString('id-ID', { maximumFractionDigits: 2 }) + ' ' + unit).trim();
}

// Waktu dari server sudah dalam WIB, terlepas dari zona waktu perangkat.
function waktu(ts) {
    return tanggalPendek(ts.slice(0, 10)) + ' · ' + ts.slice(11, 19);
}

function Riwayat({ history, ukuran, aksen }) {
    const { styles, typography, colors } = useTema(gaya);
    const [kunci, label, unit] = ukuran;
    const { tablet } = useTata();
    const [pilihan, pilih] = useState(null);
    const titik = history.filter(p => Number.isFinite(p[kunci]));
    if (!titik.length) return <Text style={typography.muted}>Belum ada riwayat untuk {label.toLowerCase()}.</Text>;

    const aktif = titik.find(p => p.ts === pilihan) ?? titik[titik.length - 1];
    const angka = titik.map(p => p[kunci]);
    const min = Math.min(...angka);
    const max = Math.max(...angka);
    const x = i => titik.length === 1 ? 150 : 8 + (284 * i) / (titik.length - 1);
    const y = n => min === max ? 55 : 100 - 90 * (n - min) / (max - min);
    const garis = angka.map((n, i) => (i ? 'L' : 'M') + x(i) + ',' + y(n)).join(' ');

    return (
        <View style={styles.grafik}>
            <Text style={typography.caption}>{label} · {waktu(aktif.ts)} WIB</Text>
            <Text style={[typography.title, { color: aksen.teks }]}>{nilai(aktif[kunci], unit)}</Text>
            <Svg width="100%" height={tablet ? undefined : 110} style={tablet && { aspectRatio: 300 / 110 }} viewBox="0 0 300 110">
                {[10, 55, 100].map(h => <Line key={h} x1="8" x2="292" y1={h} y2={h} stroke={colors.border} strokeDasharray="4 4" />)}
                {angka.length > 1 && <>
                    <Path d={garis + ' L292,108 L8,108 Z'} fill={aksen.garis} fillOpacity={0.1} />
                    <Path d={garis} fill="none" stroke={aksen.garis} strokeWidth={2.5} strokeLinejoin="round" />
                </>}
                {titik.map((p, i) => <Circle key={p.ts} cx={x(i)} cy={y(p[kunci])} r={aktif === p ? 5 : 2.5}
                    fill={aktif === p ? aksen.garis : colors.surface} stroke={aksen.garis} strokeWidth={1.5} />)}
                {titik.map((p, i) => <Circle key={'tap-' + p.ts} cx={x(i)} cy={y(p[kunci])} r={9}
                    fill="transparent" onPress={() => pilih(p.ts)} />)}
            </Svg>
            <View style={styles.baris}>
                <Text style={typography.caption}>Min. {nilai(min, unit)}</Text>
                <Text style={typography.caption}>Maks. {nilai(max, unit)}</Text>
            </View>
            <Text style={typography.caption}>{titik.length > 1
                ? 'Ketuk titik untuk melihat waktu dan nilai.' : 'Baru ada satu pembacaan.'}</Text>
        </View>
    );
}

function Tangki({ item, terbuka, ubah }) {
    const { styles, typography, aksen } = useTema(gaya);
    const [ukuran, pilih] = useState(UKURAN[0]);
    const { tank, name, latest, history } = item;
    const warna = WARNA[tank - 1] || 'indigo';
    const a = aksen[warna];
    return (
        <Card tone={warna}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: terbuka, disabled: !latest }}
                style={({ pressed }) => [styles.baris, pressed && ditekan]} disabled={!latest} onPress={ubah}>
                <View style={[styles.nomor, { backgroundColor: a.lembut }]}>
                    <Text style={[typography.heading, { color: a.teks }]}>{tank}</Text>
                </View>
                <View style={styles.isi}>
                    <Text style={typography.heading}>{name}</Text>
                    <Text style={typography.caption}>{latest ? waktu(latest.ts) : 'Belum ada data'}</Text>
                </View>
                <View style={styles.kanan}>
                    <Text style={[styles.volume, { color: a.teks }]}>{nilai(latest?.volume_l, 'L')}</Text>
                    {latest && <Text style={typography.caption}>{terbuka ? 'Tutup ∧' : 'Detail ∨'}</Text>}
                </View>
            </Pressable>
            {terbuka && latest && <>
                <View style={styles.pilihan}>
                    {UKURAN.map(u => (
                        <Pressable key={u[0]} accessibilityRole="button" accessibilityState={{ selected: u === ukuran }}
                            onPress={() => pilih(u)} style={[styles.ukuran, u === ukuran && { borderColor: a.garis, backgroundColor: a.lembut }]}>
                            <Text style={typography.caption}>{u[1]}</Text>
                            <Text style={styles.angka}>{nilai(latest[u[0]], u[2])}</Text>
                        </Pressable>
                    ))}
                </View>
                <Riwayat key={ukuran[0]} history={history} ukuran={ukuran} aksen={a} />
            </>}
        </Card>
    );
}

export default function VolumeDombakScreen() {
    const { styles, typography } = useTema(gaya);
    const { data, memuat, menyegarkan, error, segarkan, muatUlang } = useMuat(Persediaan.volumeDombak);
    const [pilihan, pilih] = useState();
    const tangki = data?.tanks ?? [];
    const volume = tangki.map(t => t.latest?.volume_l).filter(Number.isFinite);
    const buka = pilihan === undefined ? tangki.find(t => t.latest)?.tank : pilihan;

    return (
        <Halaman judul="Volume Dombak" subjudul="Pembacaan ATG · WIB" warna="biru" lebar
            onRefresh={segarkan} refreshing={menyegarkan}>
            {memuat && !data ? <Loading /> : error ? <ErrorState pesan={error.message} onCoba={muatUlang} /> : <>
                {!data?.synced && <Notice tone="oranye">Sinkronisasi ATG belum lengkap. Periksa waktu pembacaan terakhir setiap tangki.</Notice>}
                <Card gradien="biru" style={styles.baris}>
                    <View style={styles.isi}>
                        <Text style={styles.putih}>Total volume terukur</Text>
                        <Text style={styles.total} adjustsFontSizeToFit numberOfLines={1}>
                            {volume.length ? liter(volume.reduce((a, b) => a + b, 0)) : '—'}
                        </Text>
                        <Text style={styles.putih}>{volume.length} dari {tangki.length} tangki</Text>
                    </View>
                    <Miniatur jenis="tangki" style={{ width: '32%', maxWidth: 124 }} />
                </Card>
                <SectionTitle>Volume per tangki</SectionTitle>
                <Text style={typography.muted}>Pilih tangki dan parameter untuk melihat grafik hingga 24 pembacaan terakhir.</Text>
                <Petak rapat>
                    {tangki.map(t => <Tangki key={t.tank} item={t} terbuka={buka === t.tank}
                        ubah={() => pilih(buka === t.tank ? null : t.tank)} />)}
                </Petak>
            </>}
        </Halaman>
    );
}

const gaya = buatGaya(({ colors }) => ({
    baris: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
    isi: { flex: 1, gap: 2 },
    putih: { color: '#fff', fontSize: 13, fontWeight: '600' },
    total: { color: '#fff', fontSize: 28, fontWeight: '900', marginVertical: spacing.xs },
    nomor: { width: 36, height: 42, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
    kanan: { alignItems: 'flex-end', maxWidth: '44%' },
    volume: { fontSize: 16, fontWeight: '800' },
    pilihan: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm },
    ukuran: { flexGrow: 1, minWidth: '30%', padding: spacing.sm, backgroundColor: colors.input,
        borderColor: colors.border, borderWidth: 1, borderRadius: radius.sm },
    angka: { fontSize: 13, fontWeight: '700', color: colors.text },
    grafik: { marginTop: spacing.md, gap: spacing.xs },
}));
