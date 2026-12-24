import { useAuth } from '../../auth/AuthContext';
import { boleh } from '../../auth/izin';
import { useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Pressable, Text, View } from 'react-native';
import { IkonTimbul, Miniatur } from '../../components/Dimensi';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Button, Card, ErrorState, Halaman, Loading, Notice, Row, Statistik } from '../../components/ui';
import { DuaPanel } from '../../components/Tata';
import { Procurement } from '../../api/endpoints';
import { useMuat } from '../../hooks/useMuat';
import { DAFTAR_TAHAP } from '../../procurement/tahap';
import { presisi } from '../../utils/format';
import { ditekan, radius, spacing, useTema, buatGaya } from '../../theme';

export default function ProcurementHomeScreen({ navigation }) {
    const { colors, aksen, typography, styles } = useTema(gaya);
    const { user } = useAuth();
    const ringkasan = boleh(user, 'procurement/ringkasan');
    const { data, memuat, menyegarkan, error, segarkan, muatUlang } = useMuat(
        useCallback(() => ringkasan ? Procurement.ringkasan() : {}, [ringkasan])
    );

    useFocusEffect(useCallback(() => { muatUlang({ segarkan: true }); }, [muatUlang]));

    if (memuat && !data) {
        return <Halaman judul="Procurement" warna="oranye" kembali={false} lebar><Loading /></Halaman>;
    }
    if (error && !data) {
        return (
            <Halaman judul="Procurement" warna="oranye" kembali={false} lebar>
                <ErrorState pesan={error.message} onCoba={muatUlang} />
            </Halaman>
        );
    }

    const jumlahTahap = Object.fromEntries((data?.per_tahap || []).map((t) => [t.tahap, t.jumlah]));
    // nama tahap di tabel status_purchase vs kunci layar
    const petaJumlah = {
        perencanaan: jumlahTahap['Rencana'] ?? 0,
        pembelian: jumlahTahap['Pembelian'] ?? 0,
        pembayaran: jumlahTahap['Pembayaran'] ?? 0,
        ms2: jumlahTahap.MS2 ?? 0,
        delivery: data?.delivery_berjalan ?? 0,
    };

    return (
        <Halaman
            judul="Procurement"
            subjudul={data?.spbu}
            warna="oranye"
            kembali={false}
            lebar
            onRefresh={segarkan}
            refreshing={menyegarkan}
        >
            {ringkasan && !data?.tarif_pajak && (
                <Notice tone="warning">
                    Belum ada tarif pajak aktif. Perhitungan PPN/PPBKB/PPh tidak bisa dijalankan —
                    atur dulu di Kelola Data → Tarif Pajak.
                </Notice>
            )}

            <DuaPanel
                kiri={<>
                    <Card gradien="oranye" style={styles.sampul}>
                        <View style={styles.tahapIsi}>
                            <Text style={styles.judulTerang}>Alur pengadaan</Text>
                            <Text style={styles.keterangan}>{ringkasan
                                ? (data?.delivery_berjalan ?? 0) + ' pengiriman berjalan'
                                : 'Pilih tahap untuk membuka dokumen.'}</Text>
                        </View>
                        <Miniatur jenis="mobil" style={{ width: '38%', maxWidth: 140 }} />
                    </Card>

                    <View style={styles.alur}>
                        {DAFTAR_TAHAP.filter(t => t.key !== 'pembelian' && boleh(user, 'procurement/' + t.key)).map((t, i) => {
                            const a = aksen[t.warna] || aksen.oranye;

                            return (
                                <Pressable
                                    key={t.key}
                                    style={({ pressed }) => [
                                        styles.tahap,
                                        { backgroundColor: colors.surface, borderColor: a.solid + '24' },
                                        pressed && ditekan,
                                    ]}
                                    onPress={() => navigation.navigate('ProcurementList', { tahap: t.key })}
                                >
                                    <IkonTimbul nama={t.ikon} warna={t.warna} />

                                    <View style={styles.tahapIsi}>
                                        <Text style={[styles.tahapJudul, { color: a.teks }]}>{i + 1}. {t.label}</Text>
                                        <Text style={typography.caption}>{t.deskripsi}</Text>
                                    </View>

                                    {ringkasan && t.key !== 'kitir' && <View style={[styles.jumlahBulat, { backgroundColor: a.solid }]}>
                                        <Text style={styles.jumlahTeks}>{petaJumlah[t.key]}</Text>
                                    </View>}

                                    <Ionicons name="chevron-forward" size={16} color={a.teks} />
                                </Pressable>
                            );
                        })}
                    </View>
                </>}
                kanan={<>
                    {boleh(user, 'persediaan/validasi-penerimaan') &&
                        <Button label="Validasi Penerimaan" warna="ungu"
                            onPress={() => navigation.navigate('PersediaanTab', { screen: 'Validasi', params: { pengiriman: null }, initial: false })} />}
                    {boleh(user, 'persediaan/penerimaan') &&
                        <Button label="Penerimaan Minyak" warna="hijau"
                            onPress={() => navigation.navigate('PersediaanTab', { screen: 'Penerimaan', initial: false })} />}
                    {boleh(user, 'procurement/pembelian') &&
                        <Button label="Tinjau Pembelian lama" variant="outline"
                            onPress={() => navigation.navigate('ProcurementList', { tahap: 'pembelian' })} />}

                    {ringkasan && <>
                        <Text style={typography.heading}>Perlu perhatian</Text>
                        <View style={styles.statistik}>
                            <Statistik
                                label="Rencana ditolak"
                                nilai={data?.perencanaan_ditolak ?? 0}
                                warna={data?.perencanaan_ditolak ? 'merah' : 'abu'}
                                ikon="close-circle-outline"
                            />
                            <Statistik
                                label="Bayar menunggu"
                                nilai={data?.pembayaran_menunggu ?? 0}
                                warna={data?.pembayaran_menunggu ? 'oranye' : 'abu'}
                                ikon="hourglass-outline"
                            />
                            <Statistik
                                label="Pengiriman berjalan"
                                nilai={data?.delivery_berjalan ?? 0}
                                warna={data?.delivery_berjalan ? 'biru' : 'abu'}
                                ikon="bus-outline"
                            />
                        </View>
                    </>}

                    {ringkasan && !!data?.tarif_pajak && (
                        <Card gradien="teal">
                            <Text style={styles.judulTerang}>Tarif pajak berlaku</Text>
                            <Row terang label="PPN" value={presisi(data.tarif_pajak.ppn) + ' %'} />
                            <Row terang label="PPBKB" value={presisi(data.tarif_pajak.ppbkb) + ' %'} />
                            <Row terang label="PPh 22" value={presisi(data.tarif_pajak.pph) + ' %'} />
                            <Text style={styles.catatanTerang}>
                                Semua perhitungan memakai presisi 6 angka di belakang koma.
                            </Text>
                        </Card>
                    )}
                </>}
            />
        </Halaman>
    );
}

const gaya = buatGaya(({ colors, bayangan, typography }) => ({
    alur: { gap: spacing.md },
    tahap: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        borderRadius: radius.lg,
        borderWidth: 1,
        padding: spacing.md,
        ...bayangan.kartu,
    },
    sampul: { flexDirection: 'row', alignItems: 'center', paddingVertical: spacing.sm },
    keterangan: { ...typography.muted, color: colors.atasGradienRedup, marginTop: spacing.xs },
    tahapIsi: { flex: 1 },
    tahapJudul: { fontSize: 15, fontWeight: '800' },
    jumlahBulat: { minWidth: 28, height: 24, borderRadius: radius.pill, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
    jumlahTeks: { color: '#fff', fontWeight: '800', fontSize: 12 },
    statistik: { flexDirection: 'row', gap: spacing.md },
    judulTerang: { fontSize: 19, fontWeight: '800', color: '#fff' },
    catatanTerang: { fontSize: 11, color: 'rgba(255,255,255,0.85)', marginTop: spacing.xs },
}));
