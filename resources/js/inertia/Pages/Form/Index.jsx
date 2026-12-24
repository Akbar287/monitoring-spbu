import PageHeading from '../../Components/PageHeading';
import { confirmAction } from '../../../confirmation';
import { router, useForm } from '@inertiajs/react';
import Isian, { IsianDaftar } from '../../Components/Isian';
import LembarForm, { Bagian } from '../../Components/LembarForm';
import { angkaPolos } from '../../lib/angka.mjs';
import { bagiIsian, lebarIsian } from '../../lib/isian.mjs';
import AppLayout from '../../Layouts/AppLayout';
import FileDropzone from '../../Components/FileDropzone';

// Halaman form CRUD generik (create & edit).
// Props dari controller:
//   title, breadcrumbs: [{label,url?}], backUrl,
//   method: 'post' | 'put', action: url tujuan submit,
//   fields: [{name, label, type: text|angka|number|date|time|textarea|select|multiselect|list|file|hidden,
//             (angka: desimal?, presisi?, negatif? — lihat AngkaInput)
//             value, options?: [{value,label}], placeholder?, hint?, rows?, col?: 'col-md-4'}]
// Error validasi Laravel otomatis tampil per-field lewat shared prop `errors`.
export default function Index({ title, breadcrumbs = [], backUrl, method = 'post', action, fields = [], downloads = [], deleteUrl }) {
    const { data, setData, post, put, processing, errors, transform } = useForm(
        Object.fromEntries(fields.map((f) => [f.name, f.type === 'angka' ? angkaPolos(f.value) : f.value ?? '']))
    );

    const submit = (e) => {
        e.preventDefault();
        if (processing) return; // cegah double-submit klik ganda cepat
        // multipart tidak bisa dikirim sebagai PUT asli — pakai POST + _method
        if (method === 'put' && fields.some((f) => f.type === 'file')) {
            transform((d) => ({ ...d, _method: 'put' }));
            post(action, { preserveScroll: true });
            return;
        }
        (method === 'put' ? put : post)(action, { preserveScroll: true });
    };

    const renderField = (f, lebar) => {
        const ubah = (nilai) => {
            const dependentFields = fields.filter((field) => field.filterBy === f.name || field.when?.[f.name] !== undefined);
            setData({
                ...data,
                ...Object.fromEntries(dependentFields.map((field) => [field.name, ''])),
                [f.name]: nilai,
            });
        };
        const umum = { name: f.name, label: f.label, hint: f.hint, lebar, value: data[f.name] ?? '' };

        if (f.type === 'list') {
            return <IsianDaftar key={f.name} {...umum} max={f.max} addLabel={f.addLabel} placeholder={f.placeholder} onChange={(v) => setData(f.name, v)} />;
        }
        if (f.type === 'file') {
            const file = data[f.name] instanceof File ? data[f.name] : null;
            return (
                <Isian key={f.name} {...umum} value={file} className="unggah">
                    <div className="f3-banyak">
                        <FileDropzone value={file} onChange={(v) => setData(f.name, v)} accept={f.accept} maxSizeKb={f.maxKb} error={!!errors[f.name]} />
                    </div>
                </Isian>
            );
        }
        const opsi = (f.options || []).filter((o) => !f.filterBy || String(o.filterValue) === data[f.filterBy]);
        const angka = f.type === 'angka' ? { desimal: f.desimal, presisi: f.presisi, negatif: f.negatif } : {};
        return (
            <Isian key={f.name} {...umum} {...angka} tipe={f.type || 'text'} opsi={opsi} readOnly={f.readonly ? true : undefined}
                placeholder={f.placeholder || undefined} rows={f.type === 'textarea' ? f.rows : undefined} onChange={ubah} />
        );
    };

    const tampil = fields.filter((f) => f.type !== 'hidden' && Object.entries(f.when || {}).every(([key, value]) => data[key] === value));

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />
            <LembarForm judul={title} errors={errors} processing={processing} onSubmit={submit} backUrl={backUrl}
                kaki={deleteUrl && (
                    <button type="button" className="f3-tombol merah" onClick={async () => {
                        if (await confirmAction('Produk ini akan dihapus.', true)) router.delete(deleteUrl);
                    }}><i className="fas fa-trash" aria-hidden="true" /> Hapus</button>
                )}>
                {downloads.length > 0 && (
                    <div className="f3-unduhan">
                        {downloads.map((d) => (
                            <a key={d.url} href={d.url} className="f3-tombol hijau kecil"><i className="fas fa-download" aria-hidden="true" /> {d.label}</a>
                        ))}
                    </div>
                )}
                {bagiIsian(tampil, title).map((b, i) => {
                    const lebar = lebarIsian(b.fields);
                    return <Bagian key={b.fields[0].name} judul={b.judul} ikon={b.ikon} urut={i + 1}>{b.fields.map((f, n) => renderField(f, lebar[n]))}</Bagian>;
                })}
            </LembarForm>
        </AppLayout>
    );
}
