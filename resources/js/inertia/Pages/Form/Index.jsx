import PageHeading from '../../Components/PageHeading';
import { confirmAction } from '../../../confirmation';
import { router, useForm } from '@inertiajs/react';
import AngkaInput from '../../Components/AngkaInput';
import { angkaPolos, rapikanTeks } from '../../lib/angka.mjs';
import AppLayout from '../../Layouts/AppLayout';
import FileDropzone from '../../Components/FileDropzone';

// Halaman form CRUD generik (create & edit).
// Props dari controller:
//   title, breadcrumbs: [{label,url?}], backUrl,
//   method: 'post' | 'put', action: url tujuan submit,
//   fields: [{name, label, type: text|angka|number|date|time|textarea|select|list,
//             (angka: desimal?, presisi?, negatif? — lihat AngkaInput)
//             value, options?: [{value,label}], placeholder?, hint?, rows?}]
// Error validasi Laravel otomatis tampil per-field lewat shared prop `errors`.
export default function Index({ title, breadcrumbs = [], backUrl, method = 'post', action, fields = [], downloads = [], deleteUrl }) {
    const { data, setData, post, put, processing, errors, transform } = useForm(
        Object.fromEntries(fields.map((f) => [f.name, f.type === 'angka' ? angkaPolos(f.value) : f.value ?? '']))
    );

    const hasFile = fields.some((f) => f.type === 'file');

    const submit = (e) => {
        e.preventDefault();
        if (processing) return; // cegah double-submit klik ganda cepat
        // multipart tidak bisa dikirim sebagai PUT asli — pakai POST + _method
        if (method === 'put' && hasFile) {
            transform((d) => ({ ...d, _method: 'put' }));
            post(action, { preserveScroll: true });
            return;
        }
        (method === 'put' ? put : post)(action, { preserveScroll: true });
    };

    const inputClass = (name) => `form-control ${errors[name] ? 'is-invalid' : ''}`;

    const renderField = (f) => {
        const value = data[f.name] ?? '';
        const ubah = (nilai) => {
            const dependentFields = fields.filter((field) => field.filterBy === f.name || field.when?.[f.name] !== undefined);
            setData({
                ...data,
                ...Object.fromEntries(dependentFields.map((field) => [field.name, ''])),
                [f.name]: nilai,
            });
        };
        const onChange = (e) => ubah(e.target.value);

        if (f.type === 'textarea') {
            return (
                <textarea
                    id={f.name}
                    className={inputClass(f.name)}
                    rows={f.rows || 3}
                    value={value}
                    placeholder={f.placeholder || ''}
                    onChange={onChange}
                />
            );
        }

        if (f.type === 'hidden') {
            return null; // nilai tetap terkirim via useForm data
        }

        if (f.type === 'file') {
            // drag-n-drop (react-dropzone); useForm mengirim File sbg multipart
            return (
                <FileDropzone
                    value={data[f.name] instanceof File ? data[f.name] : null}
                    onChange={(file) => setData(f.name, file)}
                    accept={f.accept}
                    error={!!errors[f.name]}
                />
            );
        }

        if (f.type === 'list') {
            // beberapa isian teks untuk satu nama; terkirim sebagai array
            const items = Array.isArray(value) && value.length ? value : [''];
            return (
                <>
                    {items.map((item, i) => (
                        <div className="mb-2" key={i}>
                            <div className="input-group">
                                <input
                                    id={i ? `${f.name}_${i}` : f.name}
                                    aria-label={`${f.label} ${i + 1}`}
                                    type="text"
                                    maxLength={255}
                                    className={`form-control ${errors[`${f.name}.${i}`] ? 'is-invalid' : ''}`}
                                    value={item ?? ''}
                                    placeholder={f.placeholder || ''}
                                    onChange={(e) => setData(f.name, items.map((v, n) => (n === i ? e.target.value : v)))}
                                />
                                {items.length > 1 && (
                                    <div className="input-group-append">
                                        <button
                                            type="button"
                                            className="btn btn-outline-danger"
                                            aria-label={`Hapus ${f.label} ${i + 1}`}
                                            onClick={() => setData(f.name, items.filter((_, n) => n !== i))}
                                        >
                                            <i className="fas fa-times"></i>
                                        </button>
                                    </div>
                                )}
                            </div>
                            {errors[`${f.name}.${i}`] && (
                                <div className="invalid-feedback d-block">{errors[`${f.name}.${i}`]}</div>
                            )}
                        </div>
                    ))}
                    {items.length < (f.max || Infinity) && (
                        <button type="button" className="btn btn-light btn-sm" onClick={() => setData(f.name, [...items, ''])}>
                            <i className="fas fa-plus mr-1"></i> {f.addLabel || 'Tambah'}
                        </button>
                    )}
                </>
            );
        }

        if (f.type === 'multiselect') {
            const selected = Array.isArray(value) ? value.map(String) : [];
            return (
                <>
                    <select
                        id={f.name}
                        multiple
                        size={f.size || 6}
                        className={`custom-select ${errors[f.name] ? 'is-invalid' : ''}`}
                        value={selected}
                        onChange={(e) => setData(f.name, Array.from(e.target.selectedOptions).map((o) => o.value))}
                    >
                        {(f.options || []).filter((o) => !f.filterBy || String(o.filterValue) === data[f.filterBy]).map((o) => (
                            <option key={String(o.value)} value={String(o.value)}>
                                {rapikanTeks(o.label)}
                            </option>
                        ))}
                    </select>
                    <small className="form-text text-muted">Tahan Ctrl/Cmd untuk memilih lebih dari satu.</small>
                </>
            );
        }

        if (f.type === 'select') {
            return (
                <select
                    id={f.name}
                    className={`custom-select ${errors[f.name] ? 'is-invalid' : ''}`}
                    value={String(value)}
                    onChange={onChange}
                >
                    <option value="">— Silakan Pilih —</option>
                    {(f.options || []).filter((o) => !f.filterBy || String(o.filterValue) === data[f.filterBy]).map((o) => (
                        <option key={String(o.value)} value={String(o.value)}>
                            {rapikanTeks(o.label)}
                        </option>
                    ))}
                </select>
            );
        }

        if (f.type === 'angka') {
            return (
                <AngkaInput
                    id={f.name}
                    className={inputClass(f.name)}
                    value={value}
                    placeholder={f.placeholder || ''}
                    readOnly={!!f.readonly}
                    desimal={f.desimal}
                    presisi={f.presisi}
                    negatif={f.negatif}
                    onChange={ubah}
                />
            );
        }

        return (
            <input
                id={f.name}
                type={f.type || 'text'}
                className={inputClass(f.name)}
                value={value}
                placeholder={f.placeholder || ''}
                readOnly={!!f.readonly}
                onChange={onChange}
            />
        );
    };

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />

            <div className="section-body">
                <div className="row justify-content-center">
                    <div className="col-12 col-lg-9">
                        <div className="card">
                            <div className="card-body">
                                {downloads.length > 0 && (
                                    <div className="mb-3 d-flex flex-wrap" style={{ gap: 8 }}>
                                        {downloads.map((d) => (
                                            <a
                                                key={d.url}
                                                href={d.url}
                                                className="btn btn-outline-primary btn-sm"
                                            >
                                                <i className="fas fa-file-download mr-1"></i> {d.label}
                                            </a>
                                        ))}
                                    </div>
                                )}
                                <form onSubmit={submit}>
                                    {Object.entries(errors).filter(([key]) => !fields.some((field) => key === field.name || (field.type === 'list' && key.startsWith(`${field.name}.`)))).map(([key, message]) => (
                                        <div className="alert alert-danger" key={key}>{message}</div>
                                    ))}
                                    <div className="row">
                                        {fields.filter((f) => f.type !== 'hidden' && Object.entries(f.when || {}).every(([key, value]) => data[key] === value)).map((f) => (
                                            <div key={f.name} className={f.col || 'col-12'}>
                                                <div className="form-group">
                                                    <label htmlFor={f.name}>{f.label}</label>
                                                    {renderField(f)}
                                                    {errors[f.name] && (
                                                        <div className="invalid-feedback d-block">{errors[f.name]}</div>
                                                    )}
                                                    {f.hint && <small className="form-text text-muted">{f.hint}</small>}
                                                </div>
                                            </div>
                                        ))}
                                    </div>

                                    <div className="d-flex align-items-center mt-2" style={{ gap: 10 }}>
                                        {deleteUrl && (
                                            <button type="button" className="btn btn-outline-danger mr-2" onClick={async () => {
                                                if (await confirmAction('Produk ini akan dihapus.', true)) router.delete(deleteUrl);
                                            }}>Hapus</button>
                                        )}
                                        <button type="submit" className="btn btn-primary" disabled={processing}>
                                            {processing ? (
                                                <>
                                                    <i className="fas fa-circle-notch fa-spin mr-1"></i> Menyimpan...
                                                </>
                                            ) : (
                                                <>
                                                    <i className="fas fa-save mr-1"></i> Simpan
                                                </>
                                            )}
                                        </button>
                                        {backUrl && (
                                            <a href={backUrl} className="btn btn-light">
                                                Batal
                                            </a>
                                        )}
                                    </div>
                                </form>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
