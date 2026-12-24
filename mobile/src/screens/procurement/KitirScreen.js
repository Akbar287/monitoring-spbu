import { useCallback, useState } from 'react';
import { Text } from 'react-native';
import { Button, Card, ErrorState, Field, Halaman, Loading, Notice, Row } from '../../components/ui';
import AngkaField from '../../components/AngkaField';
import { useAuth } from '../../auth/AuthContext';
import { boleh } from '../../auth/izin';
import { Procurement } from '../../api/endpoints';
import { useProses } from '../../hooks/useProses';
import { useMuat } from '../../hooks/useMuat';
import { liter } from '../../utils/format';
import { useTema } from '../../theme';
import SelectField from '../../components/SelectField';
import DateField from '../../components/DateField';
import { Petak } from '../../components/Tata';

export default function KitirScreen({ route, navigation }) {
    const { typography } = useTema();
    const id = route.params?.id;
    const kelola = boleh(useAuth().user, 'procurement/kitir', true);
    const { sibuk, jalankan, pastikan } = useProses();
    const { data, error, muatUlang } = useMuat(useCallback(() => id ? Procurement.kitir.detail(id) : {}, [id]));
    const [header, setHeader] = useState({});
    const [item, setItem] = useState(null);
    const tanggal = header.tanggal ?? data?.tanggal ?? '';
    const keterangan = header.keterangan ?? data?.keterangan ?? '';
    const simpan = () => jalankan(async () => {
        if (!id) {
            const hasil = await Procurement.kitir.buat({ tanggal, keterangan });
            navigation.replace('Kitir', { id: hasil.id });
        } else {
            await Procurement.kitir.ubah(id, { tanggal, keterangan });
            await muatUlang();
            setHeader({});
        }
    });

    return <Halaman judul={id ? 'Detail Kitir' : 'Kitir baru'} warna="teal" keyboard>
        {error ? <ErrorState pesan={error.message} onCoba={muatUlang} /> : !data ? <Loading /> : <>
            <Card>
                <Petak dalamKartu>
                    <DateField label="Tanggal Kitir" value={tanggal} disabled={!kelola}
                        onChange={v => setHeader({ ...header, tanggal: v })} />
                    <Field label="Keterangan" editable={kelola} value={keterangan} onChangeText={v => setHeader({ ...header, keterangan: v })} />
                </Petak>
                {kelola && (!id || Object.keys(header).length > 0) &&
                    <Button label="Simpan Kitir" disabled={!tanggal || sibuk} onPress={simpan} />}
            </Card>
            <Petak>
                {(data.items || []).map(i => <Card key={i.id} tone="teal">
                    <Text style={typography.heading}>{i.nama}</Text>
                    <Row label="Alokasi" value={liter(i.stok_lo)} />
                    <Row label="Sisa" value={liter(i.sisa)} />
                    {!!i.keterangan && <Text style={typography.caption}>{i.keterangan}</Text>}
                    {kelola && !item && <>
                        <Button label="Ubah alokasi" variant="outline" onPress={() => setItem(i)} />
                        <Button label="Hapus alokasi" variant="ghost" disabled={sibuk} onPress={() => pastikan('Hapus alokasi?', async () => {
                            await Procurement.kitir.hapusProduk(id, i.id);
                            await muatUlang();
                        })} />
                    </>}
                </Card>)}
            </Petak>
            {kelola && !!id && (item ? <Card>
                <SelectField label="Produk subsidi" options={data.produk} value={item.produk_id}
                    onChange={v => setItem({ ...item, produk_id: v })} />
                <AngkaField label="Alokasi (liter)" value={String(item.stok_lo ?? '')}
                    onChangeText={v => setItem({ ...item, stok_lo: v })} />
                <Field label="Catatan" value={item.keterangan || ''} onChangeText={v => setItem({ ...item, keterangan: v })} />
                <Button label="Simpan alokasi" loading={sibuk} onPress={() => jalankan(async () => {
                    await Procurement.kitir.simpan(id, item.id, { produk_id: item.produk_id, stok_lo: item.stok_lo, keterangan: item.keterangan });
                    setItem(null);
                    await muatUlang();
                })} />
                <Button label="Batal" variant="ghost" onPress={() => setItem(null)} />
            </Card> : <>
                <Button label="Tambah produk subsidi" onPress={() => setItem({})} />
                <Button label="Hapus Kitir" variant="danger" disabled={sibuk} onPress={() => pastikan('Hapus Kitir ini?', async () => {
                    await Procurement.kitir.hapus(id);
                    navigation.goBack();
                })} />
            </>)}
        </>}
    </Halaman>;
}
