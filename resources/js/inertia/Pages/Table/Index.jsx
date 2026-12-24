import PageHeading from '../../Components/PageHeading';
import { confirmAction } from '../../../confirmation';
import { router, usePage } from '@inertiajs/react';
import { actionAllowed } from '../../lib/inertiaRoutes';
import { useState } from 'react';
import Isian from '../../Components/Isian';
import { Saringan } from '../../Components/LembarForm';
import AppLayout from '../../Layouts/AppLayout';
import DataTable from '../../Components/DataTable';
import MemberImport from '../../Components/MemberImport';

// Halaman index generik untuk data Yajra atau baris yang dikirim bersama halaman.
// Props dari controller:
//   title, lead?, cardTitle?, breadcrumbs?: [{label, url?}],
//   createUrl?, createLabel?,
//   headerActions?: [{label, url, color?, icon?}],
//   dateFilter?: {mulai, selesai}   // nilai aktif filter waktu (Y-m-d)
//   selectFilters?: [{name, label, value, options: [{value,label}]}]
//   table: { url? | rows?, columns: [{label,data,...}] }
export default function Index({
    title,
    lead,
    cardTitle,
    breadcrumbs = [],
    createUrl,
    createLabel = 'Tambah',
    memberImport,
    headerActions: allActions = [],
    dateFilter,
    selectFilters = [],
    table,
}) {
    const { props, url } = usePage();
    const currentPath = url.split('?')[0];
    const headerActions = allActions.filter(action => actionAllowed(props, action));
    const canCreate = createUrl && !props.auth?.readOnly && actionAllowed(props, { url: createUrl });
    const [imported, setImported] = useState(null);

    const [mulai, setMulai] = useState(dateFilter?.mulai ?? '');
    const [selesai, setSelesai] = useState(dateFilter?.selesai ?? '');
    const [selects, setSelects] = useState(() =>
        Object.fromEntries(selectFilters.map((f) => [f.name, String(f.value ?? 'all')]))
    );

    const applyFilter = (e) => {
        e.preventDefault();
        const params = {};
        selectFilters.forEach((f) => {
            const v = selects[f.name];
            // filter "nullable": nilai Semua tidak dikirim (controller pakai is_null)
            if (f.nullable && v === 'all') return;
            params[f.name] = v;
        });
        if (dateFilter) {
            params.waktu_mulai = mulai;
            params.waktu_selesai = selesai;
        }
        router.get(currentPath, params, { preserveScroll: true });
    };

    const hasFilter = dateFilter || selectFilters.length > 0;

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />

            <div className="section-body">
                {Object.entries(props.errors || {}).map(([key, message]) => (
                    <div className="alert alert-danger" key={key}>{message}</div>
                ))}
                {lead && <p className="section-lead">{lead}</p>}

                {hasFilter && (
                    <div className="card mb-3">
                        <div className="card-body py-3">
                            <Saringan onSubmit={applyFilter} label="Filter">
                                {dateFilter && (
                                    <>
                                        <Isian id="waktu_mulai" label="Dari" ikon="calendar-alt" warna="merah" tipe="date" value={mulai} onChange={setMulai} />
                                        <Isian id="waktu_selesai" label="Sampai" ikon="calendar-alt" warna="merah" tipe="date" value={selesai} onChange={setSelesai} />
                                    </>
                                )}
                                {selectFilters.map((f) => (
                                    <Isian key={f.name} id={f.name} label={f.label} tipe="select" kosong={null} value={selects[f.name]} opsi={f.options || []}
                                        onChange={(v) => setSelects({ ...selects, [f.name]: v })} />
                                ))}
                            </Saringan>
                        </div>
                    </div>
                )}

                {imported && <div className="alert alert-success" role="status">{imported.message}</div>}
                <DataTable key={imported?.version} url={table.url} records={table.rows} columns={table.columns} name={title} heading={<>
                    <h2 className="section-title">{cardTitle || `Daftar ${title}`}</h2>
                    {(canCreate || headerActions.length > 0) && (
                        <div className="card-header-action">
                            {headerActions.map((a) =>
                                a.method === 'delete' ? (
                                    <button
                                        key={a.label}
                                        type="button"
                                        className={`btn btn-${a.color || 'danger'} mr-2`}
                                        onClick={async () => {
                                            if (await confirmAction(a.confirm || 'Data ini akan dihapus secara permanen.', true)) {
                                                router.delete(a.url);
                                            }
                                        }}
                                    >
                                        {a.icon && <i className={`fas fa-${a.icon} mr-1`}></i>}
                                        {a.label}
                                    </button>
                                ) : (
                                    <a key={a.label} href={a.url} className={`btn btn-${a.color || 'secondary'} mr-2`}>
                                        {a.icon && <i className={`fas fa-${a.icon} mr-1`}></i>}
                                        {a.label}
                                    </a>
                                )
                            )}
                            {canCreate && memberImport && (
                                <MemberImport config={memberImport} onImported={message => setImported({ message, version: Date.now() })} />
                            )}
                            {canCreate && (
                                <a href={createUrl} className="btn btn-primary">
                                    <i className="fas fa-plus mr-1"></i> {createLabel}
                                </a>
                            )}
                        </div>
                    )}
                </>} />
            </div>
        </AppLayout>
    );
}
