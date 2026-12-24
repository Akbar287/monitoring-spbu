import RecordTable from '../../Components/RecordTable';
import PageHeading from '../../Components/PageHeading';
import { confirmAction, confirmNavigation } from '../../../confirmation';
import { useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import { actionAllowed } from '../../lib/inertiaRoutes';
import '../../Components/form3d.css';
import AppLayout from '../../Layouts/AppLayout';
import DataTable from '../../Components/DataTable';
import TeksAngka from '../../Components/TeksAngka';

// Halaman detail (show) generik.
// Props dari controller:
//   title, breadcrumbs: [{label,url?}], backUrl,
//   fields: [{label, value}],
//   actions?: [{label, url, color?, icon?, method?: 'put'|'post'|'delete', confirm?}]
//   confirm pada tombol method bisa berupa teks atau {title, text, confirmButtonText} untuk SweetAlert.
//     - tanpa method: link biasa; dengan method: tombol router[method] + konfirmasi
//   deleteUrl?: url DELETE (tombol Hapus + konfirmasi)
//   deleteConfirm?: pesan konfirmasi kustom
//   notice?: {text, color}  // alert peringatan di atas tombol (mis. sebelum konfirmasi)
//   image?: url             // preview gambar (halaman file/lampiran)
//   tables?: [{title?, columns: [..], rows: [[..]]}]  // tabel statis embedded
//     - sel {url, label} menjadi tautan; sel {toggle, name, checked, disabled?, label} menjadi centang simpan otomatis (PUT)
//     - hint?: keterangan di atas tabel
//   table?: {title?, url, columns}  // DataTable server-side (Yajra) embedded
export default function Index({
    title,
    breadcrumbs = [],
    backUrl,
    fields = [],
    actions: allActions = [],
    deleteUrl,
    deleteConfirm,
    notice,
    image,
    tables = [],
    table,
}) {
    const { props } = usePage();
    const { errors = {} } = props;
    const actions = allActions.filter(action => actionAllowed(props, action));

    // Kunci semua centang selama menyimpan supaya angka di halaman selalu dari server.
    const [saving, setSaving] = useState(null);
    const toggle = (cell) => {
        setSaving({ url: cell.toggle, checked: !cell.checked });
        router.put(cell.toggle, { [cell.name]: !cell.checked }, {
            preserveScroll: true,
            preserveState: true,
            onFinish: () => setSaving(null),
        });
    };

    const renderCell = (cell, label) => {
        if (cell?.toggle) {
            const busy = saving?.url === cell.toggle;
            return (
                <span className="d-inline-flex align-items-center">
                    <input
                        type="checkbox"
                        aria-label={cell.label}
                        role="switch"
                        className="f3-geser"
                        checked={busy ? saving.checked : cell.checked}
                        disabled={cell.disabled || saving !== null || !actionAllowed(props, { url: cell.toggle, method: 'put' })}
                        onChange={() => toggle(cell)}
                    />
                    {busy && <small className="text-muted ml-2" role="status">Menyimpan…</small>}
                </span>
            );
        }
        return cell?.url ? <a href={cell.url}>{cell.label}</a> : <TeksAngka nilai={cell} label={label} />;
    };

    const onDelete = async () => {
        if (await confirmAction(deleteConfirm || 'Data ini akan dihapus secara permanen.', true)) {
            router.delete(deleteUrl);
        }
    };

    const runAction = async (action) => {
        if (await confirmAction(action.confirm, action.method === 'delete')) {
            router[action.method](action.url);
        }
    };

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />

            <div className="section-body">
                {Object.entries(errors).map(([key, message]) => (
                    <div className="alert alert-danger" key={key}>{message}</div>
                ))}

                <div className="row justify-content-center">
                    <div className="col-12 col-lg-9">
                        <div className="card">
                            <div className="card-header">
                                <h4>Detail</h4>
                                <div className="card-header-action">
                                    {actions.map((a) =>
                                        a.method ? (
                                            <button
                                                key={a.label}
                                                type="button"
                                                onClick={() => runAction(a)}
                                                className={`btn btn-${a.color || 'primary'} mr-2`}
                                            >
                                                {a.icon && <i className={`fas fa-${a.icon} mr-1`}></i>}
                                                {a.label}
                                            </button>
                                        ) : (
                                            <a
                                                key={a.label}
                                                href={a.url}
                                                onClick={(event) => confirmNavigation(event, event.currentTarget, a.confirm)}
                                                className={`btn btn-${a.color || 'primary'} mr-2`}
                                            >
                                                {a.icon && <i className={`fas fa-${a.icon} mr-1`}></i>}
                                                {a.label}
                                            </a>
                                        )
                                    )}
                                    {deleteUrl && !props.auth?.readOnly && (
                                        <button type="button" onClick={onDelete} className="btn btn-danger">
                                            <i className="fas fa-trash mr-1"></i> Hapus
                                        </button>
                                    )}
                                </div>
                            </div>
                            <div className="card-body">
                                {notice && (
                                    <div className={`alert alert-${notice.color || 'warning'}`}>{notice.text}</div>
                                )}
                                {fields.map((f) => (
                                    <div key={f.label} className="row py-2" style={{ borderBottom: '1px solid rgba(31,36,64,.05)' }}>
                                        <div className="col-md-4 text-muted">{f.label}</div>
                                        <div className="col-md-8" style={{ fontWeight: 600, overflowWrap: 'break-word' }}>
                                            {f.value === null || f.value === '' || f.value === undefined ? '-' : <TeksAngka nilai={String(f.value)} label={f.label} />}
                                        </div>
                                    </div>
                                ))}

                                {tables.map((t, ti) => (
                                    <div key={ti} className="mt-4">
                                        {t.title && <h6 className="text-primary border-bottom pb-2">{t.title}</h6>}
                                        {t.hint && <p className="text-muted small mb-2">{t.hint}</p>}
                                        <div className="table-responsive">
                                            <RecordTable name={t.title || title} className="table table-hover table-striped">
                                                <thead>
                                                    <tr>
                                                        {t.columns.map((c) => (
                                                            <th key={c} style={{ whiteSpace: 'nowrap' }}>{c}</th>
                                                        ))}
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {t.rows.length === 0 ? (
                                                        <tr>
                                                            <td colSpan={t.columns.length} className="text-center text-muted py-3">
                                                                Tidak ada data
                                                            </td>
                                                        </tr>
                                                    ) : (
                                                        t.rows.map((r, ri) => (
                                                            <tr key={ri}>
                                                                {r.map((cell, ci) => (
                                                                    <td key={ci}>{renderCell(cell, ci === 1 ? `${t.columns[ci]} ${r[0]}` : t.columns[ci])}</td>
                                                                ))}
                                                            </tr>
                                                        ))
                                                    )}
                                                </tbody>
                                            </RecordTable>
                                        </div>
                                    </div>
                                ))}

                                {table && (
                                    <div className="mt-4">
                                        {table.title && <h6 className="text-primary border-bottom pb-2">{table.title}</h6>}
                                        <DataTable name={table.title || title} url={table.url} columns={table.columns} />
                                    </div>
                                )}

                                {image && (
                                    <div className="row py-3">
                                        <div className="col-md-4 text-muted">File Preview</div>
                                        <div className="col-md-8">
                                            <a href={image} target="_blank" rel="noreferrer">
                                                <img
                                                    src={image}
                                                    alt="preview"
                                                    className="img-thumbnail"
                                                    style={{ maxWidth: '100%', maxHeight: 420 }}
                                                />
                                            </a>
                                        </div>
                                    </div>
                                )}

                                {backUrl && (
                                    <div className="mt-4">
                                        <a href={backUrl} className="btn btn-light">
                                            <i className="fas fa-arrow-left mr-1"></i> Kembali
                                        </a>
                                    </div>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
