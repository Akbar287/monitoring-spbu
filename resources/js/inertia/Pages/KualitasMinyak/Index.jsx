import { router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import Isian from '../../Components/Isian';
import { Saringan } from '../../Components/LembarForm';
import AppLayout from '../../Layouts/AppLayout';
import { PageHeader, Pagination, PemeriksaanTable } from './common';

export default function Index({ title, riwayat, filters, records, dombak, produk, bolehMencatat, baseUrl }) {
    const { errors = {} } = usePage().props;
    const [values, setValues] = useState({ mulai: '', selesai: '', dombak_id: '', produk_id: '', ...filters });
    const filter = (event) => {
        event.preventDefault();
        router.get(riwayat ? `${baseUrl}/riwayat` : baseUrl, Object.fromEntries(Object.entries(values).filter(([,v]) => v)));
    };
    return <AppLayout title={title}>
        <PageHeader title={title}>
            <a className="btn btn-info" href={riwayat ? baseUrl : `${baseUrl}/riwayat`}>{riwayat ? 'Menunggu Validasi' : 'Riwayat Disetujui'}</a>
            <a className="btn btn-light" href={`${baseUrl}/astm`}>Tabel ASTM</a>
            {bolehMencatat && <a className="btn btn-primary" href={`${baseUrl}/create`}>Isi / Buka Catatan Harian</a>}
        </PageHeader>
        <p>{riwayat ? 'Density yang sudah disetujui Administrasi atau Manajer. Buka catatan untuk menambah Penerimaan atau Akhir pada tanggal yang sama.' : 'Pemeriksaan density yang menunggu validasi dan pemeriksaan Akhir yang belum diisi. Persetujuan berlaku per pemeriksaan.'}</p>
        <div className="card d-print-none"><div className="card-body">
            <Saringan onSubmit={filter} label="Filter" kaki={<a className="f3-tombol tipis" href={riwayat ? `${baseUrl}/riwayat` : baseUrl}>Reset</a>}>
                {[['mulai', 'Dari Tanggal'], ['selesai', 'Sampai Tanggal']].map(([key, label]) => <Isian key={key} id={key} label={label} tipe="date"
                    value={values[key]} onChange={v => setValues({ ...values, [key]: v })} />)}
                {[['dombak_id', 'Dombak', dombak, 'nama_dombak'], ['produk_id', 'Produk', produk, 'nama_produk']].map(([key, label, options, name]) => <Isian key={key} id={key}
                    label={label} tipe="select" kosong={`Semua ${label}`} value={values[key]} opsi={options.map(o => ({ value: o[key], label: o[name] }))}
                    onChange={v => setValues({ ...values, [key]: v })} />)}
            </Saringan>
            {Object.values(errors).map((e,i) => <div className="text-danger" role="alert" key={i}>{e}</div>)}
        </div></div>
        <div className="card"><div className="card-body"><PemeriksaanTable records={records.data} riwayat={riwayat} baseUrl={baseUrl} /><Pagination data={records} /></div></div>
    </AppLayout>;
}
