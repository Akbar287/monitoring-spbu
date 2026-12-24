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
import { Image } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';

export default function DeliveryScreen({ route, navigation }) {
    const { typography } = useTema();
    const { id } = route.params;
    const { user } = useAuth();
    const kelola = boleh(user, 'procurement/delivery', true);
    const validasi = boleh(user, 'persediaan/validasi-penerimaan');
    const { data, error, muatUlang } = useMuat(useCallback(() => Procurement.delivery.detail(id), [id]));
    const { pastikan, sibuk } = useProses();
    useFocusEffect(useCallback(() => { muatUlang({ segarkan: true }); }, [muatUlang]));
    const buka = (screen, params) => navigation.navigate('PersediaanTab', { screen, params, initial: false });
    const sisa = data?.items.filter(i => !i.diunggah).length;
    const editor = kelola && data?.editor;
    const konfirmasi = peran => {
        const label = (data[peran] ? 'Batalkan konfirmasi ' : 'Konfirmasi ') + (peran === 'admin' ? 'Admin' : 'Top Manajemen');
        return <Button key={peran} label={label} variant="outline" disabled={sibuk}
            onPress={() => pastikan(label + '?', async () => {
                await Procurement.delivery.konfirmasi(id, peran, !data[peran]);
                await muatUlang();
            })} />;
    };
    return <Halaman judul="Pengiriman" subjudul={data?.no_pol} warna="biru" lebar>
        {error ? <ErrorState pesan={error.message} onCoba={muatUlang} /> : !data ? <Loading /> : <>
            <DuaPanel
                kiri={<>
                    <Card gradien="biru">
                        <Row terang label="Nomor DO" value={data.no_do || '—'} />
                        <Row terang label="Nama supir" value={data.supir?.join(', ') || '—'} />
                        <Row terang label="Tanggal" value={data.tanggal} />
                        <Row terang label="Dokumen LO" value={(data.items.length - sisa) + ' / ' + data.items.length} />
                        {!!data.catatan && <Row terang label="Catatan" value={data.catatan} />}
                    </Card>
                    {data.items.map(item => <Card key={item.id}>
                        <Row label={item.produk} value={liter(item.jumlah)} />
                        {item.diunggah ? <>
                            <Row label="LO / Faktur" value={item.no_lo + ' / ' + item.no_faktur} />
                            <Image source={{ uri: item.url }} style={{ width: '100%', height: 160, borderRadius: 12 }} resizeMode="contain" />
                            {editor && <Button variant="danger" label="Hapus dokumen LO" disabled={sibuk}
                                onPress={() => pastikan('Hapus dokumen dan pertahankan alokasi?', async () => {
                                    await Procurement.delivery.lo.hapus(id, item.id);
                                    await muatUlang();
                                })} />}
                            {data.selesai && validasi && <Button label={item.diterima ? 'Lihat arsip validasi' : 'Validasi penerimaan'}
                                onPress={() => buka('Bukti', { id: item.id })} />}
                        </> : <Text style={typography.caption}>Menunggu unggahan LO</Text>}
                    </Card>)}
                    {editor && sisa > 0 && <Button label="Unggah dokumen LO" onPress={() => navigation.navigate('LoForm', { id })} />}
                </>}
                kanan={<>
                    <Card>
                        <Row label="Admin" value={data.admin ? 'Disetujui' : 'Menunggu'} />
                        <Row label="Top Manajemen" value={data.top ? 'Disetujui' : 'Menunggu'} />
                        {kelola && !data.selesai && !sisa && data.items.length > 0 && <>
                            {data.boleh_admin && konfirmasi('admin')}
                            {data.boleh_top && konfirmasi('top')}
                            {data.admin && data.top && <Button label="Selesaikan pengiriman" variant="success" disabled={sibuk}
                                onPress={() => pastikan('Selesaikan pengiriman?', async () => {
                                    await Procurement.delivery.selesai(id);
                                    await muatUlang();
                                    if (validasi) buka('Validasi', { pengiriman: id });
                                })} />}
                        </>}
                        {data.selesai && <Notice tone="success">Pengiriman selesai. Foto wajib diperiksa per LO sebelum penerimaan.</Notice>}
                    </Card>
                    {editor && sisa === data.items.length && <Button label="Batalkan alokasi truk" variant="danger" disabled={sibuk}
                        onPress={() => pastikan('Kembalikan muatan ke antrean?', async () => {
                            await Procurement.delivery.hapus(id);
                            navigation.goBack();
                        })} />}
                </>}
            />
        </>}
    </Halaman>;
}
