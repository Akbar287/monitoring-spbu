import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Halaman, Button, EmptyState, ErrorState, Field, Loading, Notice } from '../../components/ui';
import { BagianForm, BingkaiFoto, KakiForm, PilihKartu, TombolFoto } from '../../components/Form';
import { Syarat } from '../../components/Isian';
import { Petak } from '../../components/Tata';
import { Procurement } from '../../api/endpoints';
import { useMuat } from '../../hooks/useMuat';
import { ringkas } from '../../utils/format';
import { useTema } from '../../theme';

/**
 * Unggah dokumen LO untuk satu baris produk. Kuantitas & satuan tidak
 * diketik ulang — server menyalinnya dari baris rencana pembelian supaya
 * angka LO persis sama dengan dokumen asalnya.
 */
export default function LoFormScreen({ route, navigation }) {
    const { typography } = useTema();
    const { id } = route.params;

    const [detailId, setDetailId] = useState('');
    const [noFaktur, setNoFaktur] = useState('');
    const [noLo, setNoLo] = useState('');
    const [foto, setFoto] = useState(null);
    const [proses, setProses] = useState(false);
    const [error, setError] = useState(null);

    const { data, memuat, error: gagalMuat, muatUlang } = useMuat(
        useCallback(() => Procurement.delivery.detail(id), [id])
    );

    if (memuat && !data) return <Halaman judul={'Unggah Dokumen LO'} warna="oranye" keyboard><Loading /></Halaman>;
    if (gagalMuat && !data) {
        return <Halaman judul={'Unggah Dokumen LO'} warna="oranye" keyboard><ErrorState pesan={gagalMuat.message} onCoba={muatUlang} /></Halaman>;
    }

    const kandidat = data?.items.filter(i => !i.diunggah) || [];

    const ambilFoto = async (dariKamera) => {
        setError(null);
        const izin = dariKamera
            ? await ImagePicker.requestCameraPermissionsAsync()
            : await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!izin.granted) {
            setError({ message: dariKamera ? 'Izin kamera ditolak.' : 'Izin galeri ditolak.' });
            return;
        }

        const opsi = { mediaTypes: ['images'], quality: 0.6 };
        const hasil = dariKamera
            ? await ImagePicker.launchCameraAsync(opsi)
            : await ImagePicker.launchImageLibraryAsync(opsi);

        if (!hasil.canceled) setFoto(hasil.assets[0]);
    };

    const kirim = async () => {
        if (proses) return;
        setError(null);
        setProses(true);
        try {
            await Procurement.delivery.lo.unggah(id, {
                file_lo_id: detailId,
                no_faktur: noFaktur.trim(),
                no_lo: noLo.trim(),
                berkas: foto,
            });
            navigation.goBack();
        } catch (e) {
            setError(e);
        } finally {
            setProses(false);
        }
    };

    return (
        <Halaman judul="Unggah Dokumen LO" subjudul={data.no_pol} warna="oranye" keyboard
            form={{ gambar: 'mobil', pesan: 'Pilih produk, isi nomor LO, lalu foto dokumennya.' }}>
            <Syarat terisi={detailId} />
            <Syarat terisi={foto} />

            <BagianForm nomor={1} judul="Pilih produk" ikon="water" warna="oranye">
                {kandidat.length === 0 ? (
                    <EmptyState
                        judul="Semua produk sudah punya LO"
                        pesan="Tidak ada baris yang menunggu dokumen LO pada pengiriman ini."
                    />
                ) : (
                    <Petak dalamKartu>{kandidat.map((k) => (
                        <PilihKartu key={k.id} jenis="radio" warna="oranye" label={k.produk} aktif={detailId === k.id} mati={proses}
                            onPress={() => setDetailId(k.id)}>
                            <Text style={typography.heading}>{k.produk}</Text>
                            <Text style={typography.muted}>{ringkas(k.jumlah)} L</Text>
                        </PilihKartu>
                    ))}</Petak>
                )}
            </BagianForm>

            <BagianForm nomor={2} judul="Nomor dokumen" ikon="barcode" warna="biru">
                <Petak dalamKartu>
                    <Field label="No. Faktur *" value={noFaktur} onChangeText={setNoFaktur} maxLength={16}
                        autoCapitalize="characters" editable={!proses} error={error?.fieldError?.('no_faktur')} />
                    <Field label="No. LO *" ikon="document" warna="teal" value={noLo} onChangeText={setNoLo} maxLength={16}
                        autoCapitalize="characters" editable={!proses} error={error?.fieldError?.('no_lo')} />
                </Petak>
            </BagianForm>

            <BagianForm nomor={3} judul="Foto dokumen" ikon="camera" warna="ungu">
                {foto ? (
                    <BingkaiFoto key={foto.uri} uri={foto.uri}>
                        <Notice tone="success">Foto siap diunggah.</Notice>
                        <Button label="Ambil ulang" ikon="camera-reverse" variant="outline" warna="ungu" disabled={proses} onPress={() => ambilFoto(true)} />
                    </BingkaiFoto>
                ) : <TombolFoto onKamera={() => ambilFoto(true)} onGaleri={() => ambilFoto(false)} disabled={proses} />}
            </BagianForm>

            <KakiForm
                error={error && (error.fieldError?.('gambar') || error.fieldError?.('no_lo') || error.message)}
                label="Unggah LO" ikon="cloud-upload" warna="oranye"
                onPress={kirim}
                loading={proses}
                siap={!!(detailId && noFaktur.trim() && noLo.trim() && foto)}
            />
        </Halaman>
    );
}
