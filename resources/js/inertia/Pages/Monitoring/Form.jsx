import Isian from '../../Components/Isian';
import LembarForm, { Bagian, Catatan } from '../../Components/LembarForm';
import PageHeading from '../../Components/PageHeading';
import { useForm } from '@inertiajs/react';
import { angkaPolos } from '../../lib/angka.mjs';
import AppLayout from '../../Layouts/AppLayout';

export default function Form({
    title,
    breadcrumbs = [],
    action,
    method = 'post',
    backUrl,
    products = [],
    product,
    dombaks = [],
    warning,
}) {
    const { data, setData, post, put, processing, errors } = useForm({
        produk_id: product?.id || products[0]?.value || '',
        dombak_id: dombaks.map((d) => d.id),
        stok: dombaks.map((d) => angkaPolos(d.stok ?? 0)),
    });

    const submit = (e) => {
        e.preventDefault();
        (method === 'put' ? put : post)(action, { preserveScroll: true });
    };

    const setStok = (idx, value) => {
        const next = [...data.stok];
        next[idx] = value;
        setData('stok', next);
    };

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />
            <LembarForm judul={title} errors={errors} processing={processing} onSubmit={submit} backUrl={backUrl} backLabel="Kembali">
                <Bagian judul={product ? 'Produk' : 'Pilih produk'} ikon="gas-pump" urut={1} warna="oranye">
                    {product
                        ? <Isian id="produk_id" label="Produk" lebar={6} value={product.label} readOnly />
                        : <Isian name="produk_id" label="Produk" tipe="select" lebar={6} kosong={null} value={data.produk_id} opsi={products} onChange={(v) => setData('produk_id', v)} />}
                </Bagian>
                <Bagian judul="Atur dombak" ket="Pemisah ribuan muncul otomatis. Gunakan koma untuk desimal, contoh: 24.000,5 liter." ikon="database" urut={2} warna="teal">
                    {warning && <Catatan warna="merah" ikon="exclamation-triangle">{warning}</Catatan>}
                    {dombaks.map((d, idx) => (
                        <Isian key={d.id} name={`stok.${idx}`} label={`Stok awal ${d.name}`} tipe="angka" value={data.stok[idx]}
                            hint={`ID dombak: ${d.id}`} onChange={(v) => setStok(idx, v)} />
                    ))}
                </Bagian>
            </LembarForm>
        </AppLayout>
    );
}
