import { confirmAction } from '../../../confirmation';
import { useState } from 'react';
import Isian from '../../Components/Isian';
import { Bagian } from '../../Components/LembarForm';
import PageHeading from '../../Components/PageHeading';
import AppLayout from '../../Layouts/AppLayout';
import MonthCalendar from '../../Components/MonthCalendar';

// Penjadwalan Pegawai — port halaman fullCalendar + fireModal lama:
//  - klik pegawai  -> POST api/jadwalkerja/cek {member_id} -> events kalender
//  - "Jadwalkan"   -> panel form: jabatan + baris [tanggal|jam kerja|nozzle]
//                     (tambah/hapus baris) -> POST api jadwal -> events baru
//  - klik event    -> konfirmasi -> POST api/jadwalkerja/delete -> events baru
const todayStr = () => {
    const d = new Date();
    const p = (n) => (n < 10 ? '0' + n : n);
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

export default function Index({ title, breadcrumbs = [], employees = [], jamKerjaOptions = [], nozzleOptions = [], api, links }) {
    const csrf = document.querySelector('meta[name="csrf-token"]')?.content;

    const [selected, setSelected] = useState(null); // {id, nama, jabatan[]}
    const [events, setEvents] = useState([]);
    const [showForm, setShowForm] = useState(false);
    const [jabatan, setJabatan] = useState('');
    const [rows, setRows] = useState([]);
    const [alert, setAlert] = useState(null);
    const [busy, setBusy] = useState(false);

    const defaultRow = () => ({
        tanggal: todayStr(),
        jam_kerja: jamKerjaOptions[0] ? String(jamKerjaOptions[0].value) : '',
        nozzle: nozzleOptions[0] ? String(nozzleOptions[0].value) : '',
    });

    const apiPost = (url, body) =>
        fetch(url, {
            method: 'POST',
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                'X-CSRF-TOKEN': csrf,
            },
            body: JSON.stringify(body),
        }).then(async (r) => {
            const res = await r.json().catch(() => ({}));
            if (r.ok) return res;
            const errors = Object.values(res.errors || {}).flat();
            const messages = {
                403: 'Anda tidak memiliki izin untuk mengubah jadwal.',
                419: 'Sesi berakhir. Muat ulang halaman lalu coba lagi.',
            };
            throw new Error([...new Set(errors)].join(' ') || messages[r.status] || 'Terjadi kesalahan di server. Coba lagi.');
        });

    const showError = (error) =>
        setAlert({
            color: 'danger',
            text: error instanceof TypeError ? 'Server tidak dapat dihubungi. Periksa koneksi anda.' : error.message,
        });

    const pickEmployee = (emp) => {
        setSelected(emp);
        setShowForm(false);
        setAlert(null);
        setJabatan(emp.jabatan[0] ?? '0');
        apiPost(api.cek, { member_id: emp.id })
            .then((res) => setEvents(res.schedule || []))
            .catch((error) => {
                setEvents([]);
                showError(error);
            });
    };

    const submitJadwal = () => {
        if (rows.some((r) => !r.tanggal)) {
            setAlert({ color: 'danger', text: 'Tanggal Wajib Diisi!' });
            return;
        }
        if (!selected.jabatan.length) {
            setAlert({ color: 'danger', text: 'Pegawai Tidak Memiliki Jabatan!' });
            return;
        }
        setBusy(true);
        apiPost(api.store, {
            member_id: selected.id,
            jabatan,
            tanggal: rows.map((r) => r.tanggal),
            jam_kerja: rows.map((r) => r.jam_kerja),
            nozzle: rows.map((r) => r.nozzle),
        })
            .then((res) => {
                setEvents(res.schedule || []);
                setAlert({ color: res.created ? 'success' : 'warning', text: res.message });
                setRows([defaultRow()]);
            })
            .catch(showError)
            .finally(() => setBusy(false));
    };

    const onEventClick = async (ev) => {
        if (!await confirmAction('Jadwal kerja terpilih akan dihapus.', true)) return;
        apiPost(api.delete, {
            penjadwalan_id: ev.id,
            member_id: selected.id,
        })
            .then((res) => {
                setEvents(res.schedule || []);
                setAlert({ color: 'success', text: res.message });
            })
            .catch(showError);
    };

    const setRow = (i, k, v) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

    return (
        <AppLayout title={title}>
            <style dangerouslySetInnerHTML={{ __html: CSS }} />
            <PageHeading title={title} breadcrumbs={breadcrumbs} />

            <div className="section-body">
                <div className="card">
                    <div className="card-header">
                        <h4>Pegawai</h4>
                        <div className="card-header-action">
                            <a href={links.qr} className="btn btn-primary btn-sm mr-2">
                                <i className="fas fa-qrcode mr-1"></i> Kode QR
                            </a>
                            <a href={links.upload} className="btn btn-primary btn-sm">
                                <i className="fas fa-upload mr-1"></i> Upload File
                            </a>
                        </div>
                    </div>
                    <div className="card-body">
                        <div className="row">
                            {employees.map((emp) => (
                                <div key={emp.id} className="col-lg-3 col-md-4 col-sm-6 col-12 mb-3">
                                    <button
                                        type="button"
                                        onClick={() => pickEmployee(emp)}
                                        className={`schedule-employee w-100 text-left ${selected?.id === emp.id ? 'active' : ''}`}
                                    >
                                        <div className="schedule-employee-name">{emp.nama}</div>
                                        <div className="schedule-employee-role">
                                            {emp.jabatan.length ? emp.jabatan.join(', ') : 'Tidak ada Jabatan'}
                                        </div>
                                    </button>
                                </div>
                            ))}
                            {employees.length === 0 && <p className="text-muted ml-3">Tidak ada pegawai.</p>}
                        </div>
                    </div>
                </div>

                {selected && (
                    <div className="card">
                        <div className="card-header">
                            <h4>Jadwal kerja {selected.nama}</h4>
                            <div className="card-header-action">
                                <button
                                    type="button"
                                    className="btn btn-primary btn-sm"
                                    onClick={() => {
                                        setShowForm(!showForm);
                                        setAlert(null);
                                        if (!showForm) setRows([defaultRow()]);
                                    }}
                                >
                                    <i className={`fas ${showForm ? 'fa-times' : 'fa-plus'} mr-1`}></i>
                                    {showForm ? 'Tutup' : 'Jadwalkan'}
                                </button>
                            </div>
                        </div>
                        <div className="card-body">
                            {alert && <div className={`alert alert-${alert.color}`}>{alert.text}</div>}

                            {showForm && (
                                <div className="f3 polos mb-4">
                                    <div className="f3-lembar">
                                        <Bagian judul="Jadwal baru" ikon="user-clock" urut={1}>
                                            <Isian id="jabatan" label="Jabatan" tipe="select" lebar={6} kosong={null} value={jabatan} disabled={!selected.jabatan.length} onChange={setJabatan}
                                                opsi={selected.jabatan.length ? selected.jabatan.map((j) => ({ value: j, label: j })) : [{ value: '0', label: 'Tidak ada Jabatan' }]} />
                                        </Bagian>
                                        {rows.map((r, i) => (
                                            <Bagian key={i} judul={`Pengaturan #${i + 1}`} ikon="calendar-alt" urut={i + 2}>
                                                <Isian id={`tanggal-${i}`} label="Tanggal" tipe="date" lebar={2} value={r.tanggal} onChange={(v) => setRow(i, 'tanggal', v)} />
                                                <Isian id={`jam-${i}`} label="Jam Kerja" tipe="select" lebar={2} kosong={null} value={r.jam_kerja} opsi={jamKerjaOptions} onChange={(v) => setRow(i, 'jam_kerja', v)} />
                                                <Isian id={`nozzle-${i}`} label="Nozzle" tipe="select" lebar={2} kosong={null} value={r.nozzle}
                                                    opsi={[{ value: 'all', label: 'Semua Nozzle' }, ...nozzleOptions]} onChange={(v) => setRow(i, 'nozzle', v)} />
                                            </Bagian>
                                        ))}
                                        <div className="f3-pilihan">
                                            <button type="button" className="f3-tombol teal" onClick={() => setRows([...rows, defaultRow()])}>
                                                <i className="fas fa-plus" aria-hidden="true" /> Tambah Pengaturan
                                            </button>
                                            {rows.length > 1 && (
                                                <button type="button" className="f3-tombol merah" onClick={() => setRows(rows.slice(0, -1))}>
                                                    <i className="fas fa-minus" aria-hidden="true" /> Hapus Pengaturan
                                                </button>
                                            )}
                                            <button type="button" className="f3-tombol ujung" disabled={busy} onClick={submitJadwal}>
                                                <i className={'fas fa-' + (busy ? 'circle-notch fa-spin' : 'save')} aria-hidden="true" /> {busy ? 'Menyimpan…' : 'Simpan Jadwal'}
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            )}

                            <MonthCalendar events={events} onEventClick={onEventClick} />
                            <small className="text-muted d-block mt-2">Klik event pada kalender untuk menghapus jadwal.</small>
                        </div>
                    </div>
                )}
            </div>
        </AppLayout>
    );
}

const CSS = `
.schedule-employee{
    color:var(--foreground);
    background:var(--surface);
    border:1px solid var(--border);
    border-radius:12px;
    padding:12px 14px;
    cursor:pointer;
    transition:background .15s ease,border-color .15s ease,box-shadow .15s ease,transform .15s ease;
}
.schedule-employee:hover{
    background:var(--surface-soft);
    border-color:color-mix(in srgb, var(--border) 70%, var(--foreground));
    transform:translateY(-1px);
}
.schedule-employee.active{
    background:rgba(103,119,239,.10);
    border-color:#6777ef;
    box-shadow:0 0 0 1px rgba(103,119,239,.35);
}
.schedule-employee-name{
    color:var(--foreground);
    font-size:14px;
    font-weight:700;
    line-height:1.35;
}
.schedule-employee-role{
    color:var(--muted);
    font-size:12px;
    line-height:1.35;
    margin-top:3px;
}
html[data-theme="dark"] .schedule-employee.active{
    background:rgba(129,140,248,.16);
    border-color:#a5b4fc;
    box-shadow:0 0 0 1px rgba(165,180,252,.38);
}
`;
