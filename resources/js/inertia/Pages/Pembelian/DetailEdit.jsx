import { useForm } from '@inertiajs/react';
import Isian from '../../Components/Isian';
import LembarForm, { Bagian } from '../../Components/LembarForm';
import PageHeading from '../../Components/PageHeading';
import { angkaPolos } from '../../lib/angka.mjs';
import AppLayout from '../../Layouts/AppLayout';

// Ubah harga detail pembelian — port blok `pembelian.detail.edit` custom.js:
// ketik Harga -> Total Harga = jumlah x harga (live). Server hanya membaca
// `harga`; total dihitung ulang di server saat update.
const num = (v) => parseFloat(String(v ?? '').replace(/,/g, '')) || 0;

export default function DetailEdit({ title, breadcrumbs = [], backUrl, action, info }) {
    const { data, setData, put, processing, errors } = useForm({ harga: angkaPolos(info.harga) });

    const total = (num(info.jumlah) * num(data.harga)).toFixed(6);

    const submit = (e) => {
        e.preventDefault();
        put(action, { preserveScroll: true });
    };

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />
            <LembarForm judul={title} errors={errors} processing={processing} onSubmit={submit} backUrl={backUrl}>
                <Bagian judul="Produk" ikon="gas-pump" urut={1} warna="oranye">
                    <Isian label="Produk" value={info.produk} readOnly />
                    <Isian label="Satuan" value={info.satuan} readOnly />
                    <Isian label="Rit" tipe="angka" presisi value={info.rit} readOnly />
                    <Isian label="Quantity" tipe="angka" value={info.jumlah} readOnly />
                </Bagian>
                <Bagian judul="Harga" ket="Total dihitung langsung saat Anda mengetik." ikon="coins" urut={2} warna="hijau">
                    <Isian name="harga" label="Harga" tipe="angka" awalan="Rp" value={data.harga} onChange={(v) => setData('harga', v)} />
                    <Isian label="Total Harga" tipe="angka" awalan="Rp" value={total} readOnly />
                </Bagian>
            </LembarForm>
        </AppLayout>
    );
}
