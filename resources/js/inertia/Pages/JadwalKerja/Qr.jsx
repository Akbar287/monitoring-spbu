import RecordTable from '../../Components/RecordTable';
import { router } from '@inertiajs/react';
import { useState } from 'react';
import Isian from '../../Components/Isian';
import { Saringan } from '../../Components/LembarForm';
import PageHeading from '../../Components/PageHeading';
import AppLayout from '../../Layouts/AppLayout';

export default function Qr({ title, breadcrumbs = [], backUrl, filters, members = [], statuses = [], items = [] }) {
    const [tanggal, setTanggal] = useState(filters?.tanggal || '');
    const [member, setMember] = useState(filters?.member || 'all');
    const [status, setStatus] = useState(filters?.status_kehadiran_id || 'all');

    const submit = (e) => {
        e.preventDefault();
        router.get(
            window.location.pathname,
            { tanggal, member, status_kehadiran_id: status },
            { preserveScroll: true }
        );
    };

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />

            <div className="section-body">
                <div className="card">
                    <div className="card-header">
                        <h4>Filter QR Code</h4>
                    </div>
                    <div className="card-body">
                        <Saringan onSubmit={submit} label="Filter">
                            <Isian id="tanggal" label="Tanggal" tipe="date" value={tanggal} onChange={setTanggal} />
                            <Isian id="status" label="Status Kehadiran" tipe="select" kosong={null} value={status} onChange={setStatus}
                                opsi={[{ value: 'all', label: 'Semua Status Kehadiran' }, ...statuses]} />
                            <Isian id="member" label="Pegawai" tipe="select" kosong={null} value={member} onChange={setMember}
                                opsi={[{ value: 'all', label: 'Semua Pegawai' }, ...members]} />
                        </Saringan>
                    </div>
                </div>

                <div className="row justify-content-center">
                    {items.length === 0 ? (
                        <div className="col-12">
                            <div className="card">
                                <div className="card-body">
                                    <p className="mb-0">Tidak ada QR Code pada tanggal terpilih.</p>
                                </div>
                            </div>
                        </div>
                    ) : (
                        items.map((item) => (
                            <div key={item.barcode} className="col-12 col-sm-6 col-md-4 col-lg-4 col-xl-3">
                                <div className="card" style={{ overflowX: 'auto' }}>
                                    <div className="card-header">
                                        <h4>{item.nama}</h4>
                                    </div>
                                    <div className="card-body" dangerouslySetInnerHTML={{ __html: item.qr }} />
                                    <div className="card-footer">
                                        <RecordTable name="Jadwal Kerja" className="table-hover">
                                            <tbody>
                                                <tr>
                                                    <th>Tanggal / Jam Kerja</th>
                                                    <td>{item.tanggalJam}</td>
                                                </tr>
                                                <tr>
                                                    <th>Jabatan</th>
                                                    <td>{item.jabatan}</td>
                                                </tr>
                                                <tr>
                                                    <th>Validasi Akhir</th>
                                                    <td>{item.finish}</td>
                                                </tr>
                                            </tbody>
                                        </RecordTable>
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </div>

                <div className="card">
                    <div className="card-header">
                        <h4>Pilihan</h4>
                    </div>
                    <div className="card-body">
                        <a href={backUrl} className="btn btn-primary">
                            <i className="fas fa-arrow-left mr-1"></i> Kembali
                        </a>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
