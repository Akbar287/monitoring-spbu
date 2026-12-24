import Isian from '../../Components/Isian';
import LembarForm, { Bagian } from '../../Components/LembarForm';
import PageHeading from '../../Components/PageHeading';
import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import AppLayout from '../../Layouts/AppLayout';

// Konfirmasi MS2 -> Pengiriman (port konfirm_pengiriman.blade + blok JS
// btn-minus/plus-produk): semua produk default ikut; baris bisa dikeluarkan
// (merah) / dimasukkan lagi. Submit PUT update_pengiriman_to_delivery dengan
// detail_rencana_pembelian_id[] = baris yang masih aktif.
export default function Konfirm({ title, breadcrumbs = [], backUrl, action, member, tanggal, items = [] }) {
    const [excluded, setExcluded] = useState({});
    const { data, setData, put, processing, errors, transform } = useForm({
        tanggal: tanggal ?? '',
        no_do: '',
        no_pol: '',
        catatan: '',
    });

    const submit = (e) => {
        e.preventDefault();
        transform((d) => ({
            ...d,
            detail_rencana_pembelian_id: items.filter((it) => !excluded[it.id]).map((it) => it.id),
        }));
        put(action, { preserveScroll: true });
    };

    const ikut = items.filter((it) => !excluded[it.id]).length;

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />
            <LembarForm judul={title} errors={errors} processing={processing} onSubmit={submit} backUrl={backUrl}
                simpan="Lanjutkan ke Pengiriman" menyimpan="Memproses…" ikonSimpan="truck">
                <Bagian judul="Data pengiriman" ikon="truck" urut={1}>
                    <Isian label="Yang Menerima" value={member} readOnly />
                    <Isian name="tanggal" label="Tanggal" tipe="date" value={data.tanggal} onChange={(v) => setData('tanggal', v)} />
                    <Isian name="no_do" label="Nomor DO" value={data.no_do} onChange={(v) => setData('no_do', v)} />
                    <Isian name="no_pol" label="Nomor Polisi" value={data.no_pol} onChange={(v) => setData('no_pol', v)} />
                    <Isian name="catatan" label="Catatan" tipe="textarea" lebar={6} value={data.catatan} onChange={(v) => setData('catatan', v)} />
                </Bagian>
                <Bagian judul="Produk yang dikirim" ket={`${ikut} dari ${items.length} produk ikut dikirim. Matikan produk yang tidak ikut.`} ikon="gas-pump" urut={2} warna="oranye">
                    <div className="f3-barang">
                        {items.map((it) => (
                            <label key={it.id} className={excluded[it.id] ? 'keluar' : ''}>
                                <span><b>{it.nama_produk}</b><small>{it.kuantitas} · {it.kode_pembelian}</small></span>
                                <input type="checkbox" role="switch" className="f3-geser" checked={!excluded[it.id]} aria-label={`Kirim ${it.nama_produk}`}
                                    onChange={() => setExcluded({ ...excluded, [it.id]: !excluded[it.id] })} />
                            </label>
                        ))}
                    </div>
                </Bagian>
            </LembarForm>
        </AppLayout>
    );
}
