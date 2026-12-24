import { useCallback, useEffect, useState } from 'react';
import { Alert, Image, Pressable, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { usePreventRemove } from '@react-navigation/native';
import { API_URL, getToken } from '../../api/client';
import { Persediaan } from '../../api/endpoints';
import { useAuth } from '../../auth/AuthContext';
import { boleh } from '../../auth/izin';
import { Badge, Button, Card, ErrorState, Field, Halaman, Loading, Notice, Row } from '../../components/ui';
import DaftarData from '../../components/DaftarData';
import { useMuat } from '../../hooks/useMuat';
import { useProses } from '../../hooks/useProses';
import { LinearGradient } from 'expo-linear-gradient';
import { IkonTimbul } from '../../components/Dimensi';
import { Petak } from '../../components/Tata';
import { ditekan, spacing, useTema, buatGaya } from '../../theme';
import { rapikanTeks } from '../../utils/angka';

const layanan = Persediaan.validasi;

function ProgresFoto({ terisi, wajib, terang = false }) {
    const { aksen, styles } = useTema(gaya);
    if (!wajib) return null;
    const a = terisi >= wajib ? aksen.teal : aksen.ungu;
    return (
        <View accessibilityRole="progressbar" accessibilityLabel="Foto wajib tersimpan"
            accessibilityValue={{ min: 0, now: terisi, max: wajib }}
            style={[styles.jalur, { backgroundColor: terang ? '#FFFFFF40' : a.lembut }]}>
            <LinearGradient colors={terang ? ['#FFFFFF', '#92FFE7'] : [a.kilau, a.solid]}
                style={[styles.progres, { width: (100 * terisi / wajib) + '%' }]} />
        </View>
    );
}

export function ValidasiScreen({ route, navigation }) {
    const { typography, styles } = useTema(gaya);
    const pengiriman = route.params?.pengiriman;
    const ambil = useCallback((page, cari, per_page) => layanan.daftar({ page, cari, per_page, pengiriman }), [pengiriman]);
    return <Halaman judul="Validasi Penerimaan" subjudul="Foto dan catatan per nomor LO" warna="ungu" scroll={false}>
        {pengiriman && <Button label="Tampilkan semua pengiriman" variant="outline"
            onPress={() => navigation.setParams({ pengiriman: null })} />}
        <DaftarData ambil={ambil} cariPlaceholder="Cari nomor LO" segarkanSaatFokus
            kosong={{ judul: 'Tidak ada LO menunggu', pesan: 'LO muncul setelah kedua konfirmasi dan pengiriman selesai.' }}
            render={item => <Pressable style={({ pressed }) => pressed && ditekan} onPress={() => navigation.navigate('Bukti', { id: item.id })}>
                <Card tone={item.lengkap ? 'teal' : 'oranye'}>
                    <View style={styles.baris}>
                        <Text style={[typography.heading, styles.judul]}>{rapikanTeks(item.judul)}</Text>
                        <Badge label={item.lengkap ? 'Lengkap' : item.terisi + '/' + item.wajib + ' wajib'} tone={item.lengkap ? 'hijau' : 'oranye'} />
                    </View>
                    <Text style={typography.body}>{rapikanTeks(item.subjudul)}</Text>
                    <Text style={typography.caption}>{item.tanggal} · Faktur {item.faktur}</Text>
                    <ProgresFoto terisi={item.terisi} wajib={item.wajib} />
                </Card>
            </Pressable>} />
    </Halaman>;
}

export function BuktiScreen({ route, navigation }) {
    const { typography, styles } = useTema(gaya);
    const { id } = route.params;
    const { user } = useAuth();
    const { data, setData, error, muatUlang } = useMuat(useCallback(() => layanan.detail(id), [id]), [id]);
    const [token, setToken] = useState('');
    const [draf, setDraf] = useState({});
    const { sibuk, jalankan } = useProses();
    const kelola = boleh(user, 'persediaan/validasi-penerimaan', true) && !data?.arsip;
    const penerimaan = boleh(user, 'persediaan/penerimaan', true);
    const bisaTerima = penerimaan && boleh(user, 'opsi') && boleh(user, 'persediaan/dombak');
    const berubah = Object.keys(draf).length > 0;
    useEffect(() => { getToken().then(setToken); }, []);
    usePreventRemove(berubah || sibuk, ({ data: aksi }) => {
        if (!sibuk) Alert.alert('Tinggalkan bukti?', 'Perubahan yang belum disimpan akan hilang.', [
            { text: 'Kembali', style: 'cancel' },
            { text: 'Buang perubahan', style: 'destructive', onPress: () => navigation.dispatch(aksi.action) },
        ]);
    });

    const ubah = (key, patch) => setDraf(old => ({ ...old, [key]: { ...old[key], ...patch } }));
    const bersihkan = key => setDraf(old => {
        const next = { ...old };
        delete next[key];
        return next;
    });
    const pilih = (key, kamera) => jalankan(async () => {
        if (kamera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) throw new Error('Izinkan akses kamera atau pilih dari galeri.');
        const opsi = { mediaTypes: ['images'], quality: 0.7 };
        const hasil = kamera ? await ImagePicker.launchCameraAsync(opsi) : await ImagePicker.launchImageLibraryAsync(opsi);
        if (hasil.canceled) return;
        const foto = hasil.assets[0];
        if (foto.fileSize > data.max_kb * 1024) throw new Error('Ukuran maksimum foto ' + data.max_kb + ' KB.');
        ubah(key, { foto });
    });
    const simpan = (item, catatan) => jalankan(async () => {
        const terbaru = await layanan.simpan(id, item.id, draf[item.id].foto, catatan);
        setData(terbaru);
        bersihkan(item.id);
    });
    const wajib = data?.komponen.filter(i => i.wajib) || [];
    const terisi = wajib.filter(i => i.foto).length;
    return <Halaman judul={data?.judul || 'Bukti penerimaan'} subjudul={data?.subjudul} warna="ungu" lebar keyboard>
        {error ? <ErrorState pesan={error.message} onCoba={muatUlang} /> : !data ? <Loading /> : <>
            <Card gradien={data.lengkap ? 'teal' : 'ungu'}>
                <Row terang label="Faktur" value={data.faktur} />
                <Row terang label="Foto wajib tersimpan" value={terisi + ' / ' + wajib.length} />
                <ProgresFoto terisi={terisi} wajib={wajib.length} terang />
            </Card>
            {data.arsip && <Notice tone="success">LO sudah diterima. Bukti diarsipkan.</Notice>}
            {!kelola && !data.arsip && <Notice tone="warning">Akses lihat saja untuk bukti penerimaan.</Notice>}
            <Petak>{data.komponen.map((item, index) => {
                const edit = draf[item.id];
                const catatan = edit?.catatan ?? item.catatan ?? '';
                const source = edit?.foto || (item.foto && token ? {
                    uri: API_URL + '/persediaan/validasi-penerimaan/' + id + '/foto/' + item.foto + '?v=' + encodeURIComponent(item.versi),
                    headers: { Authorization: 'Bearer ' + token }, cache: 'reload',
                } : null);
                return <Card key={item.id} tone={item.foto ? 'teal' : 'abu'}>
                    <View style={styles.baris}>
                        <IkonTimbul nama={item.foto ? 'checkmark' : 'camera'} warna={item.foto ? 'teal' : 'ungu'} ukuran={32} />
                        <Text style={[typography.heading, styles.judul]}>{index + 1}. {item.nama}</Text>
                        <Badge label={item.wajib ? 'Wajib' : 'Opsional'} tone={item.wajib ? 'oranye' : 'abu'} />
                    </View>
                    {!!item.petunjuk && <Text style={typography.caption}>{item.petunjuk}</Text>}
                    {!!source && <Image source={source} style={styles.foto} resizeMode="contain" accessibilityLabel={item.nama} />}
                    {kelola ? <>
                        <View style={styles.baris}>
                            <Button label="Kamera" warna="ungu" style={styles.judul} disabled={sibuk} onPress={() => pilih(item.id, true)} />
                            <Button label="Galeri" style={styles.judul} variant="outline" disabled={sibuk} onPress={() => pilih(item.id, false)} />
                        </View>
                        <Field label="Catatan" multiline maxLength={2000} value={catatan} editable={!sibuk}
                            onChangeText={v => ubah(item.id, { catatan: v })} />
                        {edit ? <>
                            <Button label="Simpan bukti" variant="success" onPress={() => simpan(item, catatan)}
                                disabled={sibuk || !(item.foto || edit.foto)} />
                            <Button label="Batalkan perubahan" variant="ghost" onPress={() => bersihkan(item.id)} disabled={sibuk} />
                        </> : !!item.foto && <Badge label="Tersimpan" tone="hijau" />}
                    </> : !!catatan && <Text style={typography.body}>{catatan}</Text>}
                </Card>;
            })}</Petak>
            {!data.arsip && <>
                <Notice tone={data.lengkap && !berubah ? 'success' : 'warning'}>
                    {berubah ? 'Simpan atau batalkan perubahan terlebih dahulu.' : !data.lengkap ? 'Lengkapi semua foto wajib.'
                        : bisaTerima ? 'Bukti lengkap. LO siap diterima.' : penerimaan
                            ? 'Bukti lengkap. Untuk bongkar, minta akses Lihat pada Pilihan Formulir dan Dombak.'
                            : 'Bukti lengkap. Penerimaan dapat diproses petugas yang berwenang.'}
                </Notice>
                {bisaTerima && <Button label="Lanjut ke Penerimaan Minyak" variant="success" disabled={!data.lengkap || berubah || sibuk}
                    onPress={() => navigation.replace('PenerimaanForm', { loId: id, judul: data.judul })} />}
            </>}
        </>}
    </Halaman>;
}

const gaya = buatGaya(({ colors }) => ({
    baris: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    judul: { flex: 1 },
    jalur: { height: 9, borderRadius: 5 },
    progres: { height: 9, borderRadius: 5 },
    foto: { width: '100%', height: 210, backgroundColor: colors.background, borderRadius: 12 },
}));
