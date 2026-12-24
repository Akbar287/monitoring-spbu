import { useAuth } from '../../auth/AuthContext';
import { boleh, persediaan } from '../../auth/izin';
import { useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Pressable, Text, View } from 'react-native';
import { IkonTimbul, Miniatur } from '../../components/Dimensi';
import { Card, ErrorState, Halaman, Loading, Row, SectionTitle } from '../../components/ui';
import { DuaPanel, Petak, useTata } from '../../components/Tata';
import { Persediaan } from '../../api/endpoints';
import { useMuat } from '../../hooks/useMuat';
import { liter } from '../../utils/format';
import { ditekan, radius, spacing, useTema, buatGaya } from '../../theme';

const MENU = [
    { key: 'Monitoring', label: 'Monitoring Stok', ikon: 'analytics-outline', warna: 'indigo', ket: 'Saldo per produk & dombak' },
    { key: 'VolumeDombak', label: 'Volume Dombak', ikon: 'water-outline', warna: 'biru', ket: 'Volume, suhu & riwayat ATG' },
    { key: 'Validasi', label: 'Validasi Penerimaan', ikon: 'camera-outline', warna: 'ungu', ket: 'Foto dan catatan per LO' },
    { key: 'Penerimaan', label: 'Penerimaan BBM', ikon: 'download-outline', warna: 'hijau', ket: 'Bongkar muatan LO' },
    { key: 'StokTaking', label: 'Stok Taking', ikon: 'speedometer-outline', warna: 'oranye', ket: 'Pengukuran fisik dombak' },
    { key: 'StokTransfer', label: 'Stok Transfer', ikon: 'swap-horizontal-outline', warna: 'ungu', ket: 'Pindah antar dombak' },
    { key: 'StokSummary', label: 'Stok Summary', ikon: 'document-text-outline', warna: 'biru', ket: 'Rekap gerakan harian' },
    { key: 'Totalisator', label: 'Totalisator', ikon: 'speedometer', warna: 'pink', ket: 'Angka meter nozzle per shift' },
    { key: 'Setoran', label: 'Setoran', ikon: 'cash-outline', warna: 'hijau', ket: 'Open → Closing → Setor bank' },
];

/** Ukuran ubin menu di tablet. */
const UBIN = { min: 195, maks: 5 };

export default function PersediaanHomeScreen({ navigation }) {
    const { aksen, typography, styles } = useTema(gaya);
    const { user } = useAuth();
    const { tablet, ubin } = useTata(true);
    const ringkasan = boleh(user, 'persediaan/ringkasan');
    const { data, memuat, menyegarkan, error, segarkan, muatUlang } = useMuat(
        useCallback(() => ringkasan ? Persediaan.ringkasan() : {}, [ringkasan])
    );

    useFocusEffect(useCallback(() => { muatUlang({ segarkan: true }); }, [muatUlang]));

    const bungkus = (isi) => (
        <Halaman judul="Manajemen Persediaan" subjudul={data?.spbu} warna="teal" kembali={false} lebar
            onRefresh={segarkan} refreshing={menyegarkan}>
            {isi}
        </Halaman>
    );

    const antre = data?.menunggu_konfirmasi ?? {};

    return bungkus(
        <>
            {ringkasan && memuat && !data && <Loading />}
            {ringkasan && error && !data && <ErrorState pesan={error.message} onCoba={muatUlang} />}
            {ringkasan && data && <Card gradien="teal">
                <DuaPanel
                    kiri={<>
                        <View style={styles.baris}>
                            <View style={{ flex: 1 }}>
                                <Text style={styles.labelTerang}>Total stok tercatat</Text>
                                <Text style={styles.angkaBesar} adjustsFontSizeToFit numberOfLines={1}>{liter(data?.total_stok)}</Text>
                            </View>
                            <Miniatur jenis="tangki" style={{ width: '32%', maxWidth: 128 }} />
                        </View>
                        {!tablet && <View style={styles.pemisahTerang} />}
                    </>}
                    kanan={<>
                        <Row terang label="Menunggu konfirmasi" value={`${antre.total ?? 0} dokumen`} />
                        <Row terang label="Losses hari ini" value={`− ${liter(data?.losses_hari_ini?.kurang)}`} />
                        <Row terang label="Profit hari ini" value={`+ ${liter(data?.losses_hari_ini?.lebih)}`} />
                    </>}
                />
            </Card>}

            <SectionTitle>Operasional</SectionTitle>
            <View style={styles.grid}>
                {MENU.filter(m => boleh(user, persediaan[m.key])).map((m) => {
                    const a = aksen[m.warna] || aksen.indigo;
                    const badge = m.key === 'StokTaking' ? antre.stok_taking
                        : m.key === 'Penerimaan' ? antre.penerimaan
                        : m.key === 'StokTransfer' ? antre.transfer : 0;

                    return (
                        <Pressable
                            key={m.key}
                            style={({ pressed }) => [styles.tile, ubin(UBIN), { borderColor: a.solid + '20' }, pressed && ditekan]}
                            onPress={() => navigation.navigate(m.key)}
                        >
                            <IkonTimbul nama={m.ikon} warna={m.warna} />
                            <Text style={styles.tileJudul}>{m.label}</Text>
                            <Text style={typography.caption} numberOfLines={2}>{m.ket}</Text>
                            {badge > 0 && (
                                <View style={[styles.badge, { backgroundColor: aksen.merah.solid }]}>
                                    <Text style={styles.badgeTeks}>{badge}</Text>
                                </View>
                            )}
                        </Pressable>
                    );
                })}
            </View>

            {ringkasan && data && <SectionTitle>Saldo per produk</SectionTitle>}
            <Petak maks={3} rapat>{ringkasan && (data?.stok || []).map((s) => (
                <Card key={s.produk_id} tone={Number(s.stok) > 0 ? 'teal' : 'abu'}>
                    <View style={styles.baris}>
                        <Text style={typography.heading}>{s.produk}</Text>
                        <Text style={styles.stok}>{liter(s.stok)}</Text>
                    </View>
                    {s.dombak.length === 0
                        ? <Text style={typography.caption}>Belum ada dombak terhubung.</Text>
                        : s.dombak.map((d) => <Row key={d.dombak} label={d.dombak} value={liter(d.stok)} />)}
                </Card>
            ))}</Petak>
        </>
    );
}

const gaya = buatGaya(({ colors, bayangan }) => ({
    labelTerang: { fontSize: 13, color: 'rgba(255,255,255,0.9)', fontWeight: '600' },
    angkaBesar: { fontSize: 26, fontWeight: '800', color: '#fff' },
    pemisahTerang: { height: 1, backgroundColor: 'rgba(255,255,255,0.25)', marginVertical: spacing.xs },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
    tile: {
        width: '47.5%', ...bayangan.kartu, backgroundColor: colors.surface, borderRadius: radius.lg,
        borderWidth: 1, borderColor: colors.border, padding: spacing.lg, gap: 2,
    },
    tileJudul: { marginTop: spacing.sm, fontSize: 15, fontWeight: '800', color: colors.text },
    badge: {
        position: 'absolute', top: spacing.md, right: spacing.md,
        minWidth: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center',
        paddingHorizontal: 6,
    },
    badgeTeks: { color: '#fff', fontSize: 11, fontWeight: '800' },
    baris: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    stok: { fontSize: 15, fontWeight: '800', color: colors.text },
}));
