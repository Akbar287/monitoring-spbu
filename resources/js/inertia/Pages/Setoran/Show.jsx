import RecordTable from '../../Components/RecordTable';
import { confirmSubmission } from '../../../confirmation';
import { usePage } from '@inertiajs/react';
import Isian from '../../Components/Isian';
import { Bagian, Catatan, kelasTombol, Lembar } from '../../Components/LembarForm';
import PageHeading from '../../Components/PageHeading';
import { rapikanTeks } from '../../lib/angka.mjs';
import AppLayout from '../../Layouts/AppLayout';

// Detail setoran generik — dipakai tahap Penitipan / Closing / Setoran Bank.
// Semua aksi PUT memakai <form> HTML murni (full reload) karena target
// redirect antar-tahap sebagian masih Blade — paritas penuh dgn blade lama.
// Struktur props ditentukan controller per tahap (info, pj, standMeters,
// aksi per-baris utk konfirmasi closing, dan aksi global sesuai role/status).
const csrf = () => document.querySelector('meta[name="csrf-token"]')?.content ?? '';

function PutForm({ action, children, confirm, fields = {} }) {
    return (
        <form
            action={action}
            method="POST"
            onSubmit={(event) => confirmSubmission(event, confirm)}
        >
            <input type="hidden" name="_token" value={csrf()} />
            <input type="hidden" name="_method" value="put" />
            {Object.entries(fields).map(([k, v]) => (
                <input key={k} type="hidden" name={k} value={v} />
            ))}
            {children}
        </form>
    );
}

function ActionButton({ a }) {
    if (a.method === 'link') {
        return (
            <a href={a.url} className={kelasTombol(a.color)}>
                <i className={`fas fa-${a.icon}`} aria-hidden="true" /> {a.label}
            </a>
        );
    }
    return (
        <PutForm action={a.url} confirm={a.confirm} fields={a.fields || {}}>
            <button type="submit" className={kelasTombol(a.color)}>
                <i className={`fas fa-${a.icon}`} aria-hidden="true" /> {a.label}
            </button>
        </PutForm>
    );
}

export default function Show({ title, breadcrumbs = [], backUrl, notice, info = [], pj = [], standMeters = [], actions = [] }) {
    const { errors = {} } = usePage().props;

    const baca = (label, value, { prefix, type, lebar = 2 } = {}) => (
        <Isian key={label} label={label} tipe={type || 'text'} awalan={prefix} value={type ? value : rapikanTeks(value)} readOnly lebar={lebar} />
    );

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />
            <Lembar>
                {Object.entries(errors).map(([key, message]) => <Catatan warna="merah" ikon="exclamation-circle" key={key}>{message}</Catatan>)}
                <Bagian judul={`Detail ${title}`} ikon="clipboard-list" urut={1}>
                    {info.map((f) => baca(f.label, f.value, f))}
                </Bagian>

                <Bagian judul="PJ Operasional" ikon="users" urut={2}>
                    {pj.length > 0 ? (
                        <div className="table-responsive">
                            <RecordTable name="Penanggung jawab setoran" className="table table-hover">
                                <thead>
                                    <tr>
                                        <th>Jabatan</th>
                                        <th>Nama</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {pj.map((p, i) => (
                                        <tr key={i}>
                                            <td>{p.jabatan}</td>
                                            <td>
                                                <ul className="mb-0 pl-3">
                                                    {(p.namas || []).map((n, j) => (
                                                        <li key={j}>{n}</li>
                                                    ))}
                                                </ul>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </RecordTable>
                        </div>
                    ) : (
                        <p>PJ Operasional belum ditentukan</p>
                    )}
                </Bagian>

                {standMeters.length === 0 && (
                    <Bagian judul="Detail Penjualan" ikon="tachometer-alt" urut={3}><p>Tidak ada Stand Meter yang ditautkan</p></Bagian>
                )}
                {standMeters.map((sm, i) => (
                    <Bagian judul={`Stand Meter #${i + 1}`} ikon="tachometer-alt" urut={i + 3} key={i}
                        aksi={sm.badge && <span className={`badge badge-${sm.badge.color}`}>{sm.badge.label}</span>}>
                        {baca('Nozzle', sm.nozzle)}
                        {baca('Stand Meter Awal', sm.awal)}
                        {baca('Stand Meter Akhir', sm.akhir)}
                        {sm.selisih != null && baca('Selisih Stand Meter', sm.selisih)}
                        {sm.harga != null && baca('Harga Jual per Liter', sm.harga, { prefix: 'Rp' })}
                        {sm.total != null && baca('Total Uang Penjualan', sm.total, { prefix: 'Rp' })}
                        {sm.action && <div className="f3-pilihan"><ActionButton a={sm.action} /></div>}
                    </Bagian>
                ))}

                <Bagian judul="Pilihan" ikon="hand-pointer" urut={4} warna="indigo">
                    {notice && <Catatan warna={{ danger: 'merah', warning: 'oranye', success: 'hijau' }[notice.type]}>{notice.text}</Catatan>}
                    <div className="f3-pilihan">
                        <a href={backUrl} className="f3-tombol tipis"><i className="fas fa-arrow-left" aria-hidden="true" /> Kembali</a>
                        {actions.map((a, i) => <ActionButton a={a} key={i} />)}
                    </div>
                </Bagian>
            </Lembar>
        </AppLayout>
    );
}
