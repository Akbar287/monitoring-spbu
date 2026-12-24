import { useCallback, useState } from 'react';
import { ErrorState, Halaman, Loading } from '../../components/ui';
import { BagianForm, KakiForm } from '../../components/Form';
import AngkaField from '../../components/AngkaField';
import { Procurement } from '../../api/endpoints';
import { useProses } from '../../hooks/useProses';
import { useMuat } from '../../hooks/useMuat';
import { angkaPolos } from '../../utils/angka';
import SelectField from '../../components/SelectField';
import { Petak } from '../../components/Tata';

export default function BarisFormScreen({ route, navigation }) {
    const { id, mode, detail } = route.params;
    const lama = mode === 'harga';
    const { sibuk, jalankan } = useProses();
    const { data, error, muatUlang } = useMuat(useCallback(() =>
        lama ? {} : Procurement.perencanaan.opsi(id, detail?.id), [id, lama, detail?.id]));
    const [jenis, setJenis] = useState(detail?.kitir_produk_id ? 'subsidi' : 'nonsubsidi');
    const [tanggal, setTanggal] = useState(detail?.tanggal_kitir);
    const [kitir, setKitir] = useState(detail?.kitir_produk_id);
    const [produk, setProduk] = useState(detail?.produk_id);
    const [jumlah, setJumlah] = useState(angkaPolos(detail?.jumlah));
    const [harga, setHarga] = useState(angkaPolos(detail?.harga));
    const [rit, setRit] = useState(angkaPolos(detail?.rit));
    const dates = [...new Set(data?.kitir?.map(k => k.tanggal))].sort().reverse();
    const simpan = () => jalankan(async () => {
        const payload = { jumlah, harga: harga || undefined, rit: rit || undefined };
        if (lama) await Procurement.pembelian.ubahHarga(id, detail.id, payload);
        else {
            const baris = { ...payload, jenis, produk_id: produk, kitir_produk_id: kitir, tanggal_kitir: tanggal };
            if (detail) await Procurement.perencanaan.ubahProduk(id, detail.id, baris);
            else await Procurement.perencanaan.tambahProduk(id, baris);
        }
        navigation.goBack();
    });
    return <Halaman judul={detail ? 'Ubah produk' : 'Tambah produk'} warna="oranye" keyboard
        form={{ gambar: 'mobil', pesan: lama ? 'Sesuaikan jumlah dan harga ' + detail.produk + '.' : 'Pilih produk, lalu isi jumlah yang dipesan.' }}>
        {error ? <ErrorState pesan={error.message} onCoba={muatUlang} /> : !data ? <Loading /> : <>
            {!lama && <BagianForm nomor={1} judul="Produk" ikon="water" warna="oranye">
                <SelectField cepat label="Jenis produk *" ikon="funnel" warna="ungu" value={jenis} onChange={setJenis}
                    options={[{ value: 'subsidi', label: 'Subsidi' }, { value: 'nonsubsidi', label: 'Nonsubsidi' }]} />
                {jenis === 'subsidi' ? <Petak dalamKartu>
                    <SelectField label="Tanggal Kitir *" options={dates.map(v => ({ value: v, label: v }))} value={tanggal}
                        onChange={v => { setTanggal(v); setKitir(null); }} />
                    <SelectField label="Produk Kitir *" options={data.kitir.filter(k => k.tanggal === tanggal)} value={kitir} onChange={setKitir} />
                </Petak> : <SelectField label="Produk nonsubsidi *" value={produk} options={data.produk} onChange={setProduk} />}
            </BagianForm>}
            <BagianForm nomor={lama ? undefined : 2} judul={lama ? detail.produk : 'Jumlah & harga'} ikon="cash" warna="hijau">
                <Petak dalamKartu>
                    <AngkaField label="Jumlah (liter) *" value={jumlah} onChangeText={setJumlah} />
                    <AngkaField label="Harga beli per liter" value={harga} onChangeText={setHarga}
                        hint={lama ? undefined : 'Kosongkan untuk memakai harga beli bawaan.'} />
                    <AngkaField label="Rit" value={rit} desimal={2} presisi onChangeText={setRit} hint="Kosongkan untuk perhitungan otomatis." />
                </Petak>
            </BagianForm>
            <KakiForm label="Simpan produk" warna="oranye" loading={sibuk} onPress={simpan} />
        </>}
    </Halaman>;
}
