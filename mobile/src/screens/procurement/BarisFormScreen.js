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

const nilai = v => String(v ?? '').replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');

export default function BarisFormScreen({ route, navigation }) {
    const { typography } = useTema();
    const { id, mode, detail } = route.params;
    const lama = mode === 'harga';
    const { sibuk, jalankan } = useProses();
    const { data, error, muatUlang } = useMuat(useCallback(() =>
        lama ? {} : Procurement.perencanaan.opsi(id, detail?.id), [id, lama, detail?.id]));
    const [jenis, setJenis] = useState(detail?.kitir_produk_id ? 'subsidi' : 'nonsubsidi');
    const [tanggal, setTanggal] = useState(detail?.tanggal_kitir);
    const [kitir, setKitir] = useState(detail?.kitir_produk_id);
    const [produk, setProduk] = useState(detail?.produk_id);
    const [jumlah, setJumlah] = useState(nilai(detail?.jumlah));
    const [harga, setHarga] = useState(nilai(detail?.harga));
    const [rit, setRit] = useState(nilai(detail?.rit));
    const dates = [...new Set(data?.kitir?.map(k => k.tanggal))].sort().reverse();
    const simpan = () => jalankan(async () => {
        const payload = { jumlah: jumlah.replace(',', '.'), harga: harga.replace(',', '.') || undefined, rit: rit.replace(',', '.') || undefined };
        if (lama) await Procurement.pembelian.ubahHarga(id, detail.id, payload);
        else {
            const baris = { ...payload, jenis, produk_id: produk, kitir_produk_id: kitir, tanggal_kitir: tanggal };
            if (detail) await Procurement.perencanaan.ubahProduk(id, detail.id, baris);
            else await Procurement.perencanaan.tambahProduk(id, baris);
        }
        navigation.goBack();
    });
    return <Halaman judul={detail ? 'Ubah produk' : 'Tambah produk'} warna="oranye" keyboard>
        {error ? <ErrorState pesan={error.message} onCoba={muatUlang} /> : !data ? <Loading /> : <>
            <Card>
                {lama ? <Text style={typography.heading}>{detail.produk}</Text> : <>
                    <SelectField label="Jenis produk" value={jenis} onChange={setJenis}
                        options={[{ value: 'subsidi', label: 'Subsidi' }, { value: 'nonsubsidi', label: 'Nonsubsidi' }]} />
                    {jenis === 'subsidi' ? <>
                        <SelectField label="Tanggal Kitir" options={dates.map(v => ({ value: v, label: v }))} value={tanggal}
                            onChange={v => { setTanggal(v); setKitir(null); }} />
                        <SelectField label="Produk Kitir" options={data.kitir.filter(k => k.tanggal === tanggal)} value={kitir} onChange={setKitir} />
                    </> : <SelectField label="Produk nonsubsidi" value={produk} options={data.produk} onChange={setProduk} />}
                </>}
                <Field label="Jumlah (liter)" value={jumlah} keyboardType="decimal-pad" onChangeText={setJumlah} />
                <Field label="Harga beli per liter" value={harga} keyboardType="decimal-pad" onChangeText={setHarga}
                    hint={lama ? undefined : 'Kosongkan untuk memakai harga beli bawaan.'} />
                <Field label="Rit" value={rit} keyboardType="decimal-pad" onChangeText={setRit} hint="Kosongkan untuk perhitungan otomatis." />
            </Card>
            <Button label="Simpan produk" loading={sibuk} onPress={simpan} />
        </>}
    </Halaman>;
}
