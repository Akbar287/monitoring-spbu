import RecordTable from '../../Components/RecordTable';
import { router } from '@inertiajs/react';
import { useState } from 'react';
import Isian from '../../Components/Isian';
import { Saringan } from '../../Components/LembarForm';
import PageHeading from '../../Components/PageHeading';
import AppLayout from '../../Layouts/AppLayout';
import TeksAngka from '../../Components/TeksAngka';

// Halaman laporan keuangan generik (Buku Besar, Neraca Saldo, Laba Rugi, dst).
// Props dari controller:
//   title, breadcrumbs: [{label,url?}], action: url GET laporan,
//   filters: [{name, label, type: 'select'|'date'|'month', options?: [{value,label}],
//              value, allowAll?: bool (select dengan opsi "Semua")}]
//   summary?: [{label, value}]          // ringkasan di atas tabel
//   tables?: [{title?, columns: [..], alignRight?: [idx..],
//              rows: [[..] | {cells:[..], bold?:true}]}]
//   notice?: {text, color}
// Filter dikirim sebagai kunjungan GET Inertia -> server merender ulang halaman
// yang sama beserta data laporannya.
export default function Laporan({ title, breadcrumbs = [], action, filters = [], summary = [], tables = [], notice }) {
    const [values, setValues] = useState(Object.fromEntries(filters.map((f) => [f.name, f.value ?? ''])));

    const tampilkan = (e) => {
        e.preventDefault();
        const params = Object.fromEntries(Object.entries(values).filter(([, v]) => v !== '' && v !== null));
        router.get(action, params, { preserveState: true, preserveScroll: true });
    };

    const cellsOf = (row) => (Array.isArray(row) ? row : row.cells);
    const isBold = (row) => !Array.isArray(row) && row.bold;

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />

            <div className="section-body">
                <div className="row">
                    <div className="col-12 col-lg-4">
                        <div className="card">
                            <div className="card-header">
                                <h4>
                                    <i className="fas fa-filter mr-2"></i> Filter
                                </h4>
                            </div>
                            <div className="card-body">
                                <Saringan className="tegak" onSubmit={tampilkan} ikon="search">
                                    {filters.map((f) => (
                                        <Isian key={f.name} id={f.name} label={f.label} tipe={f.type || 'date'} value={values[f.name]} opsi={f.options || []}
                                            kosong={f.allowAll ? 'Semua' : null} onChange={(v) => setValues({ ...values, [f.name]: v })} />
                                    ))}
                                </Saringan>
                            </div>
                        </div>
                    </div>

                    <div className="col-12 col-lg-8">
                        {notice && (
                            <div className={`alert alert-${notice.color || 'info'}`}>{notice.text}</div>
                        )}
                        {summary.length > 0 && (
                            <div className="card">
                                <div className="card-body py-3">
                                    <div className="row">
                                        {summary.map((s) => (
                                            <div className="col-6 col-md-4 mb-2" key={s.label}>
                                                <div className="text-muted small">{s.label}</div>
                                                <div className="font-weight-bold"><TeksAngka nilai={s.value} label={s.label} /></div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        )}
                        {tables.map((t, ti) => (
                            <div className="card" key={t.title || ti}>
                                {t.title && (
                                    <div className="card-header">
                                        <h4>{t.title}</h4>
                                    </div>
                                )}
                                <div className="card-body p-0">
                                    <div className="table-responsive">
                                        <RecordTable name={t.title || title} className="table table-striped table-sm mb-0">
                                            <thead>
                                                <tr>
                                                    {t.columns.map((c, ci) => (
                                                        <th key={c} className={(t.alignRight || []).includes(ci) ? 'text-right' : ''}>
                                                            {c}
                                                        </th>
                                                    ))}
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {t.rows.length === 0 && (
                                                    <tr>
                                                        <td colSpan={t.columns.length} className="text-center text-muted py-4">
                                                            Tidak ada data pada periode ini.
                                                        </td>
                                                    </tr>
                                                )}
                                                {t.rows.map((row, ri) => (
                                                    <tr key={ri} className={isBold(row) ? 'font-weight-bold bg-light' : ''}>
                                                        {cellsOf(row).map((cell, ci) => (
                                                            <td key={ci} className={(t.alignRight || []).includes(ci) ? 'text-right' : ''}>
                                                                <TeksAngka nilai={cell} label={t.columns[ci]} />
                                                            </td>
                                                        ))}
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </RecordTable>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
