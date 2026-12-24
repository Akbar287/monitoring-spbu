import { useState } from 'react';
import Isian from '../../Components/Isian';
import LembarForm, { Bagian } from '../../Components/LembarForm';
import PageHeading from '../../Components/PageHeading';
import AppLayout from '../../Layouts/AppLayout';

// Generator laporan Margin: pilih SPBU/produk/bulan/jenis laporan lalu unduh.
// Unduhan memakai navigasi GET biasa (bukan kunjungan Inertia) karena server
// merespons file Excel — header X-Inertia justru akan merusaknya.
export default function Margin({ title, breadcrumbs = [], action, options, selected }) {
    const [spbu, setSpbu] = useState(selected.spbu ?? '');
    const [produk, setProduk] = useState(String(selected.produk ?? 'all'));
    const [month, setMonth] = useState(selected.month ?? '');
    const [typeReport, setTypeReport] = useState(String(selected.typeReport ?? '1'));

    const unduh = (e) => {
        e.preventDefault();
        const params = new URLSearchParams({ produk_id: produk, month, type_report_id: typeReport });
        if (spbu) params.set('spbu_id', spbu);
        window.location.href = action + '?' + params.toString();
    };

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />
            <LembarForm judul={title} onSubmit={unduh} simpan="Unduh Laporan" ikonSimpan="download">
                <Bagian judul="Unduh laporan margin" ket="Laporan diunduh sebagai file Excel." ikon="file-excel" urut={1} warna="hijau">
                    <Isian id="spbu" label="SPBU" tipe="select" kosong="Semua SPBU" opsional value={spbu} opsi={options.spbu} onChange={setSpbu} />
                    <Isian id="produk" label="Produk" tipe="select" kosong={null} value={produk} opsi={[{ value: 'all', label: 'Semua Produk' }, ...options.produk]} onChange={setProduk} />
                    <Isian id="bulan" label="Bulan" tipe="month" value={month} onChange={setMonth} />
                    <Isian id="jenis" label="Jenis Laporan" tipe="select" kosong={null} value={typeReport} opsi={options.typeReport} onChange={setTypeReport} />
                </Bagian>
            </LembarForm>
        </AppLayout>
    );
}
