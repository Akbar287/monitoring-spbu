import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { Button, Card, Field, Halaman, Row } from '../../components/ui';
import { BagianForm, KakiForm, PilihKartu } from '../../components/Form';
import { Syarat } from '../../components/Isian';
import { useAuth } from '../../auth/AuthContext';
import { boleh } from '../../auth/izin';
import { Procurement } from '../../api/endpoints';
import { useProses } from '../../hooks/useProses';
import { liter } from '../../utils/format';
import { useTema } from '../../theme';
import DateField from '../../components/DateField';
import DaftarData from '../../components/DaftarData';
import { Petak } from '../../components/Tata';

export function AntrianScreen({ route, navigation }) {
    const id = route.params?.rencana;
    const ambil = useCallback((page, cari) => Procurement.delivery.antrian({ page, cari, rencana: id }), [id]);
    return <Halaman judul="Antrean pengiriman" subjudul="Pembayaran yang sudah disetujui" warna="biru" scroll={false}>
        <DaftarData ambil={ambil} onTekan={bayar => navigation.navigate('Muatan', { bayar })}
            cariPlaceholder="Cari kode pembelian" kosong={{ judul: 'Tidak ada muatan menunggu' }} />
    </Halaman>;
}

export function MuatanScreen({ route, navigation }) {
    const { typography } = useTema();
    const { bayar } = route.params;
    const kelola = boleh(useAuth().user, 'procurement/delivery', true);
    const [items, pilih] = useState([]);
    const [tanggal, setTanggal] = useState('');
    const [pol, setPol] = useState('');
    const [supir, setSupir] = useState(['']);
    const [doKirim, setDo] = useState('');
    const [catatan, setCatatan] = useState('');
    const { sibuk, pastikan } = useProses();
    const simpan = () => pastikan('Alokasikan produk ke truk ' + pol + '?', async () => {
        const hasil = await Procurement.delivery.buat(bayar.id, { tanggal, items, no_pol: pol.trim(), supir: supir.map(s => s.trim()).filter(Boolean), no_do: doKirim.trim(), catatan });
        navigation.replace('Delivery', { id: hasil.id });
    });
    return <Halaman judul="Muatan truk" subjudul={bayar.judul} warna="biru" keyboard
        form={{ gambar: 'mobil', pesan: kelola ? 'Pilih isi truk, lalu lengkapi data pengirimannya.' : bayar.subjudul }}>
        {!kelola ? <Petak>
            {bayar.items.map(i => <Card key={i.id} tone="biru"><Row label={i.produk} value={liter(i.jumlah)} /></Card>)}
        </Petak> : <>
            <Syarat terisi={items.length} />
            <BagianForm nomor={1} judul="Produk dalam truk" pesan={bayar.subjudul} ikon="water" warna="oranye">
                <Petak dalamKartu>
                    {bayar.items.map(i => <PilihKartu key={i.id} warna="teal" label={i.produk} aktif={items.includes(i.id)} mati={sibuk}
                        onPress={() => pilih(old => old.includes(i.id) ? old.filter(v => v !== i.id) : [...old, i.id])}>
                        <Text style={typography.heading}>{i.produk}</Text>
                        <Text style={typography.muted}>{liter(i.jumlah)}</Text>
                    </PilihKartu>)}
                </Petak>
            </BagianForm>
            <BagianForm nomor={2} judul="Truk & supir" ikon="car-sport" warna="biru">
                <Petak dalamKartu>
                    <DateField label="Tanggal pengiriman *" value={tanggal} onChange={setTanggal} />
                    <Field label="Nomor polisi *" value={pol} onChangeText={setPol} maxLength={16} autoCapitalize="characters" />
                    {supir.map((nama, i) => <Field key={i} label={'Nama supir' + (supir.length > 1 ? ' ' + (i + 1) : '')} value={nama}
                        onChangeText={v => setSupir(old => old.map((s, n) => (n === i ? v : s)))} maxLength={255} autoCapitalize="words" />)}
                </Petak>
                {supir.length < 10 && <Button label="Tambah supir" ikon="person-add" warna="ungu" variant="outline" onPress={() => setSupir(old => [...old, ''])} />}
            </BagianForm>
            <BagianForm nomor={3} judul="Dokumen" ikon="document-text" warna="pink">
                <Petak dalamKartu>
                    <Field label="Nomor DO" value={doKirim} onChangeText={setDo} maxLength={32} />
                    <Field label="Catatan" value={catatan} onChangeText={setCatatan} multiline />
                </Petak>
            </BagianForm>
            <KakiForm label="Simpan dan lengkapi LO" ikon="arrow-forward-circle" warna="biru" loading={sibuk} onPress={simpan}
                siap={!!(items.length && tanggal && pol.trim())} />
        </>}
    </Halaman>;
}
