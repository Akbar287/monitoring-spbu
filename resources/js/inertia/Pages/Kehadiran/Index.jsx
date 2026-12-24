import { router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import Isian from '../../Components/Isian';
import { Saringan } from '../../Components/LembarForm';
import PageHeading from '../../Components/PageHeading';
import AppLayout from '../../Layouts/AppLayout';
import DataTable from '../../Components/DataTable';

// Kehadiran operator: kartu "jadwal sedang berjalan" (jika ada presensi yang
// belum ditutup) + tabel jadwal + filter tanggal. Halaman detail/QR scanner
// (kehadiran.show) tetap Blade — link dari sini full page load.
export default function Index({ title, breadcrumbs = [], dateFilter, ongoing, table }) {
    const currentPath = usePage().url.split('?')[0];
    const [mulai, setMulai] = useState(dateFilter?.mulai ?? '');
    const [selesai, setSelesai] = useState(dateFilter?.selesai ?? '');

    const applyFilter = (e) => {
        e.preventDefault();
        router.get(currentPath, { waktu_mulai: mulai, waktu_selesai: selesai }, { preserveScroll: true });
    };

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />

            <div className="section-body">
                {ongoing && (
                    <div className="card mb-3" style={{ borderLeft: '4px solid #47c363' }}>
                        <div className="card-body py-3 d-flex flex-wrap align-items-center justify-content-between" style={{ gap: 12 }}>
                            <div>
                                <h6 className="mb-1 text-success">
                                    <i className="fas fa-business-time mr-1"></i> Jadwal kerja Anda sedang berjalan
                                </h6>
                                <div className="text-muted" style={{ fontSize: 13.5 }}>
                                    {ongoing.nama} · {ongoing.jamKerja} · mulai {ongoing.startTime} ({ongoing.tanggal})
                                </div>
                            </div>
                            <a href={ongoing.url} className="btn btn-success">
                                <i className="fas fa-arrow-right mr-1"></i> Lanjutkan Presensi
                            </a>
                        </div>
                    </div>
                )}

                <div className="card mb-3">
                    <div className="card-body py-3">
                        <Saringan onSubmit={applyFilter} label="Filter">
                            <Isian id="waktu_mulai" label="Dari" ikon="calendar-alt" warna="merah" tipe="date" value={mulai} onChange={setMulai} />
                            <Isian id="waktu_selesai" label="Sampai" ikon="calendar-alt" warna="merah" tipe="date" value={selesai} onChange={setSelesai} />
                        </Saringan>
                    </div>
                </div>

                <div className="card">
                    <div className="card-header">
                        <h4>Jadwal Kehadiran</h4>
                    </div>
                    <div className="card-body">
                        <DataTable name="Jadwal Kehadiran" url={table.url} columns={table.columns} />
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
