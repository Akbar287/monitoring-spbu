import { useCallback, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { Halaman, Button, Card, Loading, Notice, Row } from '../components/ui';
import { BagianForm, BingkaiFoto, KakiForm } from '../components/Form';
import { Syarat } from '../components/Isian';
import { IkonTimbul } from '../components/Dimensi';
import { Jadwal } from '../api/endpoints';
import { ambilLokasi } from '../utils/lokasi';
import { infoPerangkat, offsetGmt } from '../utils/device';
import { radius, spacing, useTema, buatGaya } from '../theme';

/**
 * Alur absen masuk: pindai QR -> ambil selfie -> kunci titik GPS -> kirim.
 * Ketiganya wajib karena server memvalidasi barcode, selfie, dan koordinat.
 */
export default function AbsenMasukScreen({ route, navigation }) {
    const { typography, styles } = useTema(gaya);
    const { id } = route.params;

    const [izinKamera, mintaIzinKamera] = useCameraPermissions();
    const [barcode, setBarcode] = useState(null);
    const [selfie, setSelfie] = useState(null);
    const [lokasi, setLokasi] = useState(null);
    const [memuatLokasi, setMemuatLokasi] = useState(false);
    const [proses, setProses] = useState(false);
    const [error, setError] = useState(null);

    const muatLokasi = useCallback(async () => {
        setMemuatLokasi(true);
        setError(null);
        try {
            setLokasi(await ambilLokasi());
        } catch (e) {
            setError(e.message);
        } finally {
            setMemuatLokasi(false);
        }
    }, []);

    // Ambil lokasi begitu QR terbaca supaya user tidak menunggu dua kali.
    useEffect(() => {
        if (barcode && !lokasi && !memuatLokasi) muatLokasi();
        // sengaja hanya bergantung pada barcode: percobaan ulang dilakukan
        // lewat tombol, bukan dengan menjalankan efek berulang
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [barcode]);

    const ambilSelfie = async () => {
        setError(null);
        const izin = await ImagePicker.requestCameraPermissionsAsync();
        if (!izin.granted) {
            setError('Izin kamera ditolak. Aktifkan di pengaturan perangkat.');
            return;
        }

        const hasil = await ImagePicker.launchCameraAsync({
            mediaTypes: ['images'],
            cameraType: ImagePicker.CameraType.front,
            quality: 0.5,          // tekan ukuran unggahan di jaringan SPBU
            allowsEditing: false,
        });

        if (!hasil.canceled) setSelfie(hasil.assets[0]);
    };

    const kirim = async () => {
        if (proses) return;
        setError(null);
        setProses(true);
        try {
            await Jadwal.absenMasuk(id, {
                barcode,
                latitude: lokasi.latitude,
                longitude: lokasi.longitude,
                gmt: offsetGmt(),
                selfie,
                device: infoPerangkat(),
                deskripsiLokasi: lokasi.palsu ? 'Terdeteksi lokasi palsu' : null,
            });
            navigation.goBack();
        } catch (e) {
            setError(e.message);
        } finally {
            setProses(false);
        }
    };

    // ---- tahap 1: pindai QR -------------------------------------------------
    if (!barcode) {
        if (!izinKamera) return <Halaman judul={'Absen Masuk'} warna="hijau"><Loading label="Menyiapkan kamera…" /></Halaman>;

        if (!izinKamera.granted) {
            return (
                <Halaman judul="Absen Masuk" warna="hijau">
                    <Card tone="hijau">
                        <View style={styles.tengah}>
                            <IkonTimbul nama="camera" warna="hijau" ukuran={68} />
                            <Text style={typography.heading}>Izin kamera diperlukan</Text>
                            <Text style={[typography.muted, styles.tengahTeks]}>
                                Kamera dipakai untuk memindai QR code absensi yang ditampilkan Penanggung Jawab.
                            </Text>
                            <Button label="Izinkan kamera" ikon="camera" warna="hijau" onPress={mintaIzinKamera} />
                        </View>
                    </Card>
                </Halaman>
            );
        }

        return (
            <SafeAreaView style={styles.screenGelap} edges={['bottom']}>
                <CameraView
                    style={styles.kamera}
                    facing="back"
                    barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                    onBarcodeScanned={({ data }) => {
                        if (!barcode) setBarcode(data); // hanya pindaian pertama yang dipakai
                    }}
                >
                    <View style={styles.overlay}>
                        <View style={styles.bingkai} />
                        <Text style={styles.overlayTeks}>
                            Arahkan kamera ke QR code absensi
                        </Text>
                    </View>
                </CameraView>

                <Pressable
                    onPress={() => navigation.goBack()}
                    hitSlop={12}
                    style={styles.kembaliMengambang}
                >
                    <Ionicons name="chevron-back" size={22} color="#fff" />
                </Pressable>
            </SafeAreaView>
        );
    }

    // ---- tahap 2: selfie + lokasi + kirim -----------------------------------
    const siap = !!barcode && !!selfie && !!lokasi;

    return (
        <Halaman judul="Absen Masuk" warna="hijau"
            form={{ ikon: ['qr-code', 'camera', 'location'], pesan: 'QR terbaca. Tinggal selfie dan lokasi.' }}>
            <Syarat terisi={barcode} />
            <Syarat terisi={selfie} />
            <Syarat terisi={lokasi} />

            <BagianForm nomor={1} judul="QR code" pesan="QR code terbaca." ikon="qr-code" warna="hijau">
                <Button label="Pindai ulang" ikon="scan" variant="outline" warna="hijau" disabled={proses}
                    onPress={() => { setBarcode(null); setError(null); }} />
            </BagianForm>

            <BagianForm nomor={2} judul="Foto selfie" pesan="Wajib sebagai bukti kehadiran." ikon="happy" warna="ungu">
                {selfie ? (
                    <BingkaiFoto key={selfie.uri} uri={selfie.uri}>
                        <Notice tone="success">Selfie siap dikirim.</Notice>
                        <Button label="Ambil ulang" ikon="camera-reverse" variant="outline" warna="ungu" disabled={proses} onPress={ambilSelfie} />
                    </BingkaiFoto>
                ) : <Button label="Ambil selfie" ikon="camera" warna="ungu" onPress={ambilSelfie} />}
            </BagianForm>

            <BagianForm nomor={3} judul="Lokasi" pesan={memuatLokasi ? 'Mengambil titik GPS…' : 'Titik GPS tempat Anda absen.'} ikon="location" warna="merah">
                {!!lokasi && (
                    <>
                        <Row label="Koordinat" value={`${lokasi.latitude.toFixed(5)}, ${lokasi.longitude.toFixed(5)}`} />
                        <Row label="Akurasi" value={lokasi.akurasi ? `± ${Math.round(lokasi.akurasi)} m` : '-'} />
                        {lokasi.palsu && <Notice tone="warning">Perangkat melaporkan lokasi palsu (mock location).</Notice>}
                    </>
                )}
                {!lokasi && !memuatLokasi && (
                    <Button label="Coba ambil lokasi lagi" ikon="refresh" variant="outline" warna="merah" onPress={muatLokasi} />
                )}
            </BagianForm>

            <KakiForm error={error} label="Kirim Absen Masuk" ikon="send" warna="hijau" siap={siap} loading={proses} onPress={kirim}
                catatan="QR code hanya berlaku beberapa saat. Bila gagal, minta Penanggung Jawab menampilkan ulang QR." />
        </Halaman>
    );
}

const gaya = buatGaya(() => ({
    screenGelap: { flex: 1, backgroundColor: '#000' },
    kembaliMengambang: {
        position: 'absolute',
        top: spacing.xl,
        left: spacing.lg,
        width: 40,
        height: 40,
        borderRadius: 20,
        backgroundColor: 'rgba(0,0,0,0.45)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    kamera: { flex: 1 },
    overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg },
    bingkai: {
        width: 240,
        height: 240,
        borderWidth: 3,
        borderColor: '#fff',
        borderRadius: radius.lg,
        backgroundColor: 'transparent',
    },
    overlayTeks: { color: '#fff', fontSize: 15, fontWeight: '600', textAlign: 'center', paddingHorizontal: spacing.xl },

    tengah: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl, gap: spacing.md },
    tengahTeks: { textAlign: 'center' },
}));
