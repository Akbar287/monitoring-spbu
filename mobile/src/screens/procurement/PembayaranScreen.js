import { useAuth } from '../../auth/AuthContext';
import { boleh } from '../../auth/izin';
import { useCallback, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { Alert, Image, Pressable, ScrollView, Switch, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Halaman, Badge, Button, Card, ErrorState, Loading, Notice, Row } from '../../components/ui';
import { DuaPanel, useTata } from '../../components/Tata';
import { Procurement } from '../../api/endpoints';
import { useMuat } from '../../hooks/useMuat';
import { liter, rupiahRingkas, tanggalPendek } from '../../utils/format';
import { radius, spacing, useTema, buatGaya } from '../../theme';

/** Tahap 3 — daftar pembayaran satu dokumen beserta rekap sisa tagihan. */
export default function PembayaranScreen({ route, navigation }) {
    const { colors, typography, styles } = useTema(gaya);
    const { tablet } = useTata();
    const { user } = useAuth();
    const kelola = boleh(user, 'procurement/pembayaran', true);
    const { id } = route.params;
    const [proses, setProses] = useState(false);
    const [pesan, setPesan] = useState(null);
    const [pilihan, setPilihan] = useState(null); // produk yang sedang disimpan

    const { data, memuat, error, muatUlang } = useMuat(
        useCallback(() => Procurement.pembayaran.detail(id), [id])
    );

    useFocusEffect(useCallback(() => { muatUlang({ segarkan: true }); }, [muatUlang]));

    if (memuat && !data) return <Halaman judul="Pembayaran" subjudul={data?.kode_pembelian} warna="oranye" lebar><Loading /></Halaman>;
    if (error && !data) {
        return <Halaman judul="Pembayaran" subjudul={data?.kode_pembelian} warna="oranye" lebar><ErrorState pesan={error.message} onCoba={muatUlang} /></Halaman>;
    }

    const jalankan = async (fn, sukses) => {
        setProses(true);
        setPesan(null);
        try {
            await fn();
            setPesan({ tone: 'success', teks: sukses });
            await muatUlang({ segarkan: true });
        } catch (e) {
            setPesan({ tone: 'danger', teks: e.message });
        } finally {
            setProses(false);
        }
    };

    const pilihProduk = async (produk, lanjut) => {
        setPilihan({ id: produk.id, lanjut });
        await jalankan(
            () => Procurement.pembayaran.pilihProduk(id, produk.id, lanjut),
            produk.produk + (lanjut ? ' lanjut dibayar.' : ' dibatalkan.') + ' Tagihan dihitung ulang.'
        );
        setPilihan(null);
    };

    const unggahBukti = async (bayar) => {
        const izin = await ImagePicker.requestCameraPermissionsAsync();
        if (!izin.granted) {
            setPesan({ tone: 'danger', teks: 'Izin kamera ditolak.' });
            return;
        }
        const hasil = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.6 });
        if (hasil.canceled) return;

        jalankan(
            () => Procurement.pembayaran.lampiran.unggah(id, bayar.id, hasil.assets[0], 'Bukti ' + bayar.no_cek_bg),
            'Bukti pembayaran diunggah.'
        );
    };

    const rekap = data.rekap_pembayaran || {};

    return (
        <Halaman judul="Pembayaran" subjudul={data?.kode_pembelian} warna="oranye" lebar>
                {!!pesan && <Notice tone={pesan.tone}>{pesan.teks}</Notice>}

                <DuaPanel
                    kiri={<>
                        <Card>
                            <View style={styles.barisAtas}>
                                <Text style={typography.heading}>{data.kode_pembelian}</Text>
                                <Badge label={data.status || '-'} tone="primary" />
                            </View>
                            <Row label="SPBU" value={data.spbu} />
                            <Row label="Tanggal pembelian" value={tanggalPendek(data.tanggal_pembelian)} />
                        </Card>

                        <Card>
                            <Text style={typography.heading}>Produk yang dibayar</Text>
                            <Text style={typography.caption}>
                                {data.pilihan_produk?.alasan || (kelola && data.pilihan_produk?.boleh
                                    ? 'Matikan produk yang batal dibeli. Tersimpan otomatis; tagihan dan kode SMS MS2 ikut berubah.'
                                    : 'Anda hanya bisa melihat pilihan produk ini.')}
                            </Text>
                            {(data.detail || []).map((d) => {
                                const menyimpan = pilihan?.id === d.id;
                                const lanjut = menyimpan ? pilihan.lanjut : d.is_lanjut_bayar !== false;
                                return (
                                    <View key={d.id} style={styles.produk}>
                                        <View style={styles.produkIsi}>
                                            <Text style={[typography.body, styles.produkNama, !lanjut && styles.batal]}>{d.produk}</Text>
                                            <Text style={typography.caption}>{liter(d.jumlah)} · {rupiahRingkas(d.total_harga)}</Text>
                                            <Text style={typography.caption}>
                                                {menyimpan ? 'Menyimpan…' : lanjut ? 'Lanjut dibayar' : 'Dibatalkan'}
                                            </Text>
                                        </View>
                                        <Switch
                                            accessibilityLabel={'Lanjut bayar ' + d.produk}
                                            value={lanjut}
                                            onValueChange={(v) => pilihProduk(d, v)}
                                            disabled={!kelola || !data.pilihan_produk?.boleh || proses}
                                            trackColor={{ true: colors.primary, false: colors.border }}
                                        />
                                    </View>
                                );
                            })}
                            {!!data.kode_sms && <>
                                <Text style={typography.caption}>Kode SMS MS2 (kirim ulang jika sudah terkirim)</Text>
                                <Text selectable style={typography.body}>{data.kode_sms}</Text>
                            </>}
                        </Card>

                        {Number(rekap.sisa) < 0 && <Notice tone="warning">
                            Pembayaran yang dicatat melebihi tagihan. Sesuaikan nilai pembayarannya.
                        </Notice>}

                        <Card>
                            <Text style={typography.heading}>Rekap tagihan</Text>
                            <Row label="Net price" value={rupiahRingkas(data.pajak?.net_price)} />
                            <Row label="PPN" value={rupiahRingkas(data.pajak?.ppn)} />
                            <Row label="PPBKB" value={rupiahRingkas(data.pajak?.ppbkb)} />
                            <Row label="PPh" value={rupiahRingkas(data.pajak?.pph)} />
                            <Row label="Tagihan (total amount)" value={rupiahRingkas(rekap.tagihan)} valueStyle={styles.tebal} />
                            <Row label="Sudah dibayar" value={rupiahRingkas(rekap.dibayar)} />
                            <Row label="Dibayar & terkonfirmasi" value={rupiahRingkas(rekap.dibayar_terkonfirmasi)} />
                            <Row label="Sisa" value={rupiahRingkas(rekap.sisa)} valueStyle={styles.tebal} />
                            <Row label="Sisa (versi terkonfirmasi)" value={rupiahRingkas(rekap.sisa_terkonfirmasi)} />
                            <Row label="Menunggu konfirmasi" value={`${rekap.menunggu_konfirmasi ?? 0} transaksi`} />
                        </Card>
                    </>}
                    kanan={<>
                        <Card>
                            <View style={styles.barisAtas}>
                                <Text style={typography.heading}>Transaksi pembayaran</Text>
                                <Text style={typography.caption}>{rekap.jumlah_transaksi ?? 0}</Text>
                            </View>

                            {(data.pembayaran || []).length === 0 ? (
                                <Text style={typography.muted}>Belum ada pembayaran dicatat.</Text>
                            ) : (
                                data.pembayaran.map((p) => (
                                    <View key={p.id} style={styles.kotakBayar}>
                                        <View style={[styles.barisAtas, tablet && styles.bolehTurun]}>
                                            <Text style={styles.nominal}>{rupiahRingkas(p.total_setoran)}</Text>
                                            <Badge
                                                label={p.terkonfirmasi ? 'Terkonfirmasi' : 'Menunggu'}
                                                tone={p.terkonfirmasi ? 'success' : 'warning'}
                                            />
                                        </View>
                                        <Row label="Tanggal" value={tanggalPendek(p.tanggal)} />
                                        <Row label="No. Cek/BG" value={p.no_cek_bg} />
                                        <Row label="Rekening" value={`${p.no_rekening} · ${p.nama_rekening}`} />
                                        <Row label="Konfirmasi Admin" value={p.is_confirmation_admin ? 'Sudah' : 'Belum'} />
                                        <Row label="Konfirmasi Top" value={p.is_confirmation_top ? 'Sudah' : 'Belum'} />

                                        {(p.lampiran || []).length > 0 && (
                                            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                                                <View style={styles.galeri}>
                                                    {p.lampiran.map((l) => (
                                                        <Pressable
                                                            key={l.id}
                                                            disabled={!kelola}
                                                            onLongPress={() => Alert.alert('Hapus bukti?', l.nama_dokumen, [
                                                                { text: 'Batal', style: 'cancel' },
                                                                {
                                                                    text: 'Hapus',
                                                                    style: 'destructive',
                                                                    onPress: () => jalankan(
                                                                        () => Procurement.pembayaran.lampiran.hapus(id, p.id, l.id),
                                                                        'Bukti dihapus.'
                                                                    ),
                                                                },
                                                            ])}
                                                        >
                                                            {l.is_gambar
                                                                ? <Image source={{ uri: l.url }} style={styles.thumb} />
                                                                : (
                                                                    <View style={[styles.thumb, styles.thumbBerkas]}>
                                                                        <Ionicons name="document-text-outline" size={22} color={colors.textMuted} />
                                                                    </View>
                                                                )}
                                                        </Pressable>
                                                    ))}
                                                </View>
                                            </ScrollView>
                                        )}

                                        {kelola && !p.terpakai && ['admin', 'top'].filter(peran => data[peran]).map(peran => {
                                            const aktif = p['is_confirmation_' + peran];
                                            const label = (aktif ? 'Batalkan konfirmasi ' : 'Konfirmasi ') + (peran === 'admin' ? 'Admin' : 'Top Manajemen');
                                            return <Button key={peran} label={label} variant="outline" loading={proses}
                                                onPress={() => Alert.alert(label + '?', rupiahRingkas(p.total_setoran), [
                                                    { text: 'Batal', style: 'cancel' },
                                                    { text: 'Lanjutkan', onPress: () => jalankan(() => Procurement.pembayaran.konfirmasi(id, p.id, peran, !aktif), 'Status diperbarui.') },
                                                ])} />;
                                        })}

                                        {kelola && <View style={styles.tombolBaris}>
                                            <Button label="Bukti" icon="📷" variant="ghost" style={styles.tombol}
                                                onPress={() => unggahBukti(p)} />
                                            {!p.is_confirmation_admin && !p.is_confirmation_top && data.status === 'Pembayaran' && (
                                                <>
                                                    <Button label="Ubah" variant="ghost" style={styles.tombol}
                                                        onPress={() => navigation.navigate('PembayaranForm', { id, bayar: p })} />
                                                    <Button label="Hapus" variant="ghost" style={styles.tombol}
                                                        onPress={() => Alert.alert('Hapus pembayaran?', rupiahRingkas(p.total_setoran), [
                                                            { text: 'Batal', style: 'cancel' },
                                                            {
                                                                text: 'Hapus',
                                                                style: 'destructive',
                                                                onPress: () => jalankan(() => Procurement.pembayaran.hapus(id, p.id), 'Pembayaran dihapus.'),
                                                            },
                                                        ])} />
                                                </>
                                            )}
                                        </View>}
                                    </View>
                                ))
                            )}

                            {kelola && data.status === 'Pembayaran' && <Button label="Catat Pembayaran" variant="outline"
                                onPress={() => navigation.navigate('PembayaranForm', { id, sisa: rekap.sisa })} />}
                        </Card>

                        {boleh(user, 'procurement/delivery') && data.pembayaran.some(p => p.terkonfirmasi) &&
                            <Button label="Buka antrean pengiriman" variant="success"
                                onPress={() => navigation.navigate('Antrian', { rencana: id })} />}
                        {kelola && data.pengelola && data.status === 'Pembayaran' && !data.pembayaran.some(p => p.is_confirmation_admin || p.is_confirmation_top) &&
                            <Button label="Tolak & kembalikan ke Perencanaan" variant="danger" loading={proses}
                                onPress={() => Alert.alert('Kembalikan ke Perencanaan?', data.kode_pembelian, [
                                    { text: 'Batal', style: 'cancel' },
                                    { text: 'Tolak', onPress: () => jalankan(async () => { await Procurement.pembayaran.tolak(id); navigation.goBack(); }, 'Dikembalikan.') },
                                ])} />}
                    </>}
                />
            </Halaman>
    );
}

const gaya = buatGaya(({ colors }) => ({
    screen: { flex: 1, backgroundColor: colors.background },
    isi: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
    barisAtas: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
    bolehTurun: { flexWrap: 'wrap' }, // kolom tablet bisa lebih sempit dari ponsel
    tebal: { fontWeight: '800', color: colors.primaryDark },
    produk: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm },
    produkIsi: { flex: 1, gap: 2 },
    produkNama: { fontWeight: '700' },
    batal: { textDecorationLine: 'line-through', color: colors.textMuted },
    kotakBayar: {
        borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
        padding: spacing.md, gap: 2, backgroundColor: colors.background,
    },
    nominal: { fontSize: 16, fontWeight: '800', color: colors.text },
    tombolBaris: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm, flexWrap: 'wrap' },
    tombol: { flex: 1, minWidth: 120 },
    galeri: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
    thumb: { width: 60, height: 60, borderRadius: radius.sm, backgroundColor: colors.border },
    thumbBerkas: { alignItems: 'center', justifyContent: 'center' },
    aksi: { gap: spacing.sm },
}));
