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
import { DuaPanel } from '../../components/Tata';

export default function Ms2Screen({ route, navigation }) {
    const { typography } = useTema();
    const { user } = useAuth();
    const { id } = route.params;
    const { data, error, muatUlang } = useMuat(useCallback(() => Procurement.ms2.detail(id), [id]));
    const [pilihan, setPilihan] = useState({});
    const { sibuk, jalankan, pastikan } = useProses();
    const kelola = boleh(user, 'procurement/ms2', true) && data?.aktif;
    const shift = item => pilihan[item.id] ?? item.shift;
    const berubah = data?.items.some(item => shift(item) !== item.shift);
    const simpan = () => jalankan(async () => {
        const payload = Object.fromEntries(data.items.map(item => ['shift_' + item.id, shift(item)]));
        await Procurement.ms2.kode(id, payload);
        await muatUlang();
        setPilihan({});
    });
    const lanjut = () => pastikan('Teruskan MS2 ke Pembayaran?', async () => {
        const hasil = await Procurement.ms2.lanjut(id);
        if (boleh(user, 'procurement/pembayaran')) navigation.replace('Pembayaran', { id: hasil.rencana_id });
        else navigation.goBack();
    });

    return <Halaman judul="MS2" subjudul={data?.kode} warna="oranye" lebar>
        {error ? <ErrorState pesan={error.message} onCoba={muatUlang} /> : !data ? <Loading /> : <>
            <DuaPanel
                kiri={<>
                    <Card gradien="oranye"><Row terang label="SPBU" value={data.spbu} /></Card>
                    {data.items.map(item => <Card key={item.id}>
                        <Row label={item.produk} value={liter(item.jumlah)} />
                        <SelectField label="Shift pengiriman" options={data.shifts} value={shift(item)}
                            onChange={v => setPilihan(old => ({ ...old, [item.id]: v }))} disabled={!kelola || sibuk} />
                    </Card>)}
                </>}
                kanan={<>
                    {kelola && <Button label={data.kode_sms ? 'Perbarui kode SMS' : 'Buat kode SMS'} onPress={simpan}
                        disabled={sibuk || !data.items.length || !data.items.every(shift)} />}
                    {!!data.kode_sms && <Card tone="teal">
                        <Text style={typography.heading}>Kode SMS tersimpan</Text>
                        <Text selectable style={typography.body}>{data.kode_sms}</Text>
                        {berubah && <Notice tone="warning">Simpan pilihan shift terbaru sebelum melanjutkan.</Notice>}
                        {kelola && <Button label="Lanjut ke Pembayaran" variant="success" onPress={lanjut} disabled={berubah || sibuk} />}
                    </Card>}
                </>}
            />
        </>}
    </Halaman>;
}
