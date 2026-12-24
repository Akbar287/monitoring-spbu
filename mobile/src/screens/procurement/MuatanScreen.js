import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { Button, Card, ErrorState, Field, Halaman, Loading, Notice, Row } from '../../components/ui';
import { useAuth } from '../../auth/AuthContext';
import { boleh } from '../../auth/izin';
import { Procurement } from '../../api/endpoints';
import { useProses } from '../../hooks/useProses';
import { useMuat } from '../../hooks/useMuat';
import { liter } from '../../utils/format';
import { useTema } from '../../theme';
import SelectField from '../../components/SelectField';
import DateField from '../../components/DateField';
import DaftarData from '../../components/DaftarData';
import { Petak } from '../../components/Tata';
import { rapikanTeks } from '../../utils/angka';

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
    return <Halaman judul="Muatan truk" subjudul={bayar.judul} warna="biru" keyboard>
        <Text style={typography.heading}>{rapikanTeks(bayar.subjudul)}</Text>
        <Petak>
            {bayar.items.map(i => <Card key={i.id} tone={items.includes(i.id) ? 'teal' : 'abu'}>
                <Row label={i.produk} value={liter(i.jumlah)} />
                {kelola && <Button label={items.includes(i.id) ? '✓ Dalam truk ini' : 'Pilih muatan'} variant="outline"
                    onPress={() => pilih(old => old.includes(i.id) ? old.filter(v => v !== i.id) : [...old, i.id])} />}
            </Card>)}
        </Petak>
        {kelola && <>
            <Card>
                <Petak dalamKartu>
                    <DateField label="Tanggal pengiriman" value={tanggal} onChange={setTanggal} />
                    <Field label="Nomor polisi" value={pol} onChangeText={setPol} maxLength={16} autoCapitalize="characters" />
                    {supir.map((nama, i) => <Field key={i} label={'Nama supir' + (supir.length > 1 ? ' ' + (i + 1) : '')} value={nama}
                        onChangeText={v => setSupir(old => old.map((s, n) => (n === i ? v : s)))} maxLength={255} autoCapitalize="words" />)}
                    {supir.length < 10 && <Button label="+ Tambah supir" variant="outline" onPress={() => setSupir(old => [...old, ''])} />}
                    <Field label="Nomor DO" value={doKirim} onChangeText={setDo} maxLength={32} />
                    <Field label="Catatan" value={catatan} onChangeText={setCatatan} multiline />
                </Petak>
            </Card>
            <Button label="Simpan dan lengkapi LO" loading={sibuk} onPress={simpan} disabled={!items.length || !tanggal || !pol.trim()} />
        </>}
    </Halaman>;
}
