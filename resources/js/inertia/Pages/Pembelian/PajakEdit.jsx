import { useForm } from '@inertiajs/react';
import Isian from '../../Components/Isian';
import LembarForm, { Bagian } from '../../Components/LembarForm';
import PageHeading from '../../Components/PageHeading';
import { angkaPolos } from '../../lib/angka.mjs';
import AppLayout from '../../Layouts/AppLayout';

// Ubah pajak pembelian — port blok `pembelian.detail.edit_pajak` custom.js:
// ketik PPN/PPH/PPBKB -> Total Amount = net + ppn + pph + ppbkb (live). Server menghitung totalnya sendiri.
const angka = (v) => parseFloat(String(v ?? '').replaceAll(',', '')) || 0;

export default function PajakEdit({ title, breadcrumbs = [], backUrl, action, values }) {
    const { data, setData, put, processing, errors } = useForm({
        net_price: angkaPolos(values.net_price),
        ppn: angkaPolos(values.ppn),
        pph: angkaPolos(values.pph),
        ppbkb: angkaPolos(values.ppbkb),
        total_amount: angkaPolos(values.total_amount),
        metode_posting_pajak: values.metode_posting_pajak ?? 'hpp',
    });

    const recompute = (patch) => {
        const next = { ...data, ...patch };
        next.total_amount = (angka(next.net_price) + angka(next.ppn) + angka(next.pph) + angka(next.ppbkb)).toFixed(6);
        setData(next);
    };

    const submit = (e) => {
        e.preventDefault();
        put(action, { preserveScroll: true });
    };

    const nominal = (name, label, atribut) => (
        <Isian name={name} label={label} tipe="angka" awalan="Rp" value={data[name]} onChange={(v) => recompute({ [name]: v })} {...atribut} />
    );

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />
            <LembarForm judul={title} errors={errors} processing={processing} onSubmit={submit} backUrl={backUrl}>
                <Bagian judul="Nilai pajak" ket="Total dihitung langsung saat Anda mengetik." ikon="coins" urut={1} warna="hijau">
                    {nominal('net_price', 'Net Price', { readOnly: true, lebar: 6 })}
                    {nominal('ppn', 'PPN', { lebar: 2 })}
                    {nominal('pph', 'PPH', { lebar: 2 })}
                    {nominal('ppbkb', 'PPBKB', { lebar: 2 })}
                    {nominal('total_amount', 'Total Amount', { readOnly: true, lebar: 6 })}
                </Bagian>
                <Bagian judul="Akuntansi" ikon="book" urut={2} warna="indigo">
                    <Isian name="metode_posting_pajak" label="Posting Pajak (Akuntansi)" tipe="select" lebar={6} kosong={null} value={data.metode_posting_pajak}
                        opsi={[
                            { value: 'hpp', label: 'Include ke HPP (PPN & PPBKB masuk nilai persediaan)' },
                            { value: 'terpisah', label: 'Terpisah (PPN Masukan & Beban PPBKB tersendiri)' },
                        ]}
                        hint="Menentukan jurnal pembelian ini. PPh 22 selalu dicatat sebagai Beban PPh Final sesuai standar akuntansi."
                        onChange={(v) => setData('metode_posting_pajak', v)} />
                </Bagian>
            </LembarForm>
        </AppLayout>
    );
}
