import { router } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import AppLayout from '../../Layouts/AppLayout';
import PageHeading from '../../Components/PageHeading';
import './RolePermission.css';

const options = [['Tolak', 'ban'], ['Lihat', 'eye'], ['Kelola', 'pen']];
const icon = name => <i className={'fas fa-' + name} aria-hidden="true" />;

export default function RolePermission({ positions, catalog, matrix, baseline, revision, active, hasDraft, needsReview, draftUrl, publishUrl, configUrl }) {
    const [values, setValues] = useState(matrix);
    const [channel, setChannel] = useState('Web');
    const [byRole, setByRole] = useState(false);
    const [menu, setMenu] = useState('home');
    const [role, setRole] = useState(positions[0]?.id);
    const [query, setQuery] = useState('');
    const [filter, setFilter] = useState('');
    const [busy, setBusy] = useState(false);
    const [notice, setNotice] = useState('');
    const [error, setError] = useState('');
    const dialog = useRef(null);

    const menus = Object.entries(catalog[channel]).map(([id, [group, name]]) => ({ id, group, name }));
    const match = (row, search) => [row.name, row.group].join(' ').toLowerCase().includes(search.trim().toLowerCase());
    const choices = byRole ? positions : menus;
    const visible = choices.filter(row => match(row, query));
    const selected = choices.find(c => c.id === (byRole ? role : menu)) || choices[0];
    const rows = (byRole ? menus : positions).map(row => {
        const id = byRole ? selected?.id : row.id;
        const key = byRole ? row.id : selected?.id;
        return { ...row, position: id, key, value: values[id]?.[channel]?.[key], saved: matrix[id]?.[channel]?.[key] };
    });
    const changes = [];
    let dirty = 0;
    for (const { id, name } of positions) {
        for (const [service, entries] of Object.entries(catalog)) {
            for (const [key, [group, label]] of Object.entries(entries)) {
                const value = values[id][service][key];
                if (value !== matrix[id][service][key]) dirty++;
                const from = baseline[id][service][key];
                if (value !== from) changes.push({ name, service, group, label, from, value });
            }
        }
    }

    useEffect(() => {
        if (!dirty) return;
        const warn = e => { e.preventDefault(); e.returnValue = ''; };
        window.addEventListener('beforeunload', warn);
        const off = router.on('before', e => {
            if (e.detail.visit.method === 'get' && !window.confirm('Perubahan belum disimpan. Tinggalkan halaman ini?')) e.preventDefault();
        });
        return () => { window.removeEventListener('beforeunload', warn); off(); };
    }, [!!dirty]);

    const resetSearch = () => { setFilter(''); setQuery(''); };
    const edit = (row, value) => {
        const id = row.position;
        setValues(old => ({ ...old, [id]: { ...old[id], [channel]: { ...old[id][channel], [row.key]: value } } }));
        setNotice('');
    };
    const submit = publish => {
        if (busy) return;
        dialog.current?.close();
        setBusy(true);
        setError('');
        setNotice('');
        const handlers = {
            preserveScroll: true, preserveState: true,
            onSuccess: page => {
                setValues(page.props.matrix);
                setNotice(publish ? 'Izin Web dan Mobile sudah aktif.' : 'Draf tersimpan. Akses pengguna belum berubah.');
            },
            onError: errors => setError(Object.values(errors)[0]),
            onFinish: () => setBusy(false),
        };
        if (publish) router.post(publishUrl, { revision, confirm: true }, handlers);
        else router.put(draftUrl, { revision, matrix: values }, handlers);
    };
    const saveRequired = !!dirty || !hasDraft || needsReview;
    const filtered = rows.filter(row => match(row, filter));
    const title = 'Role & Permission';
    return <AppLayout title={title}>
        <PageHeading title={title} breadcrumbs={[{ label: 'Konfigurasi', url: configUrl }]} />
        {!positions.length ? <div className="alert alert-warning">Belum ada jabatan aktif.</div> :
        <div className="rp">
            <div className="rp-bar">
                <div className="rp-summary">
                    <span className="rp-icon">{icon('user-shield')}</span>
                    <div><strong>{positions.length} jabatan aktif</strong>
                        <div>{active ? 'Izin Spatie aktif' : 'Aturan lama masih aktif'} · {hasDraft ? 'Draf tersimpan' : active ? 'Tanpa draf' : 'Usulan awal'}</div>
                    </div>
                </div>
                <div className="rp-actions">
                    {dirty > 0 && <button type="button" className="rp-reset" disabled={busy} onClick={() => {
                        if (window.confirm('Batalkan semua perubahan yang belum disimpan?')) { setValues(matrix); setError(''); }
                    }}>{icon('undo')} Batal ({dirty})</button>}
                    <button type="button" className="btn btn-primary" disabled={busy || (!needsReview && !dirty && (hasDraft || active))} onClick={() => submit(false)}>
                        {icon('save')} Simpan draf
                    </button>
                    <button type="button" className="btn btn-success" disabled={busy || saveRequired} onClick={() => dialog.current.showModal()}>
                        {icon('check-circle')} Tinjau & aktifkan
                    </button>
                </div>
            </div>
            {needsReview && <div className="alert alert-warning" role="alert">
                Daftar menu atau jabatan berubah. Izin baru diisi Tolak. Tinjau dan simpan ulang draf sebelum aktivasi.
            </div>}
            {error && <div className="alert alert-danger" role="alert">{error}</div>}
            {notice && <div className="alert alert-success" role="status">{notice}</div>}
            <div className="rp-nav">
                <div className="rp-switch">
                    {Object.keys(catalog).map(c => <button key={c} aria-pressed={channel === c} onClick={() => {
                        setChannel(c); setMenu(Object.keys(catalog[c])[0]); resetSearch();
                    }}>{icon(c === 'Web' ? 'desktop' : 'mobile-alt')} {c} <small>{Object.keys(catalog[c]).length}</small></button>)}
                </div>
                <div className="rp-switch">
                    {['Per menu', 'Per jabatan'].map((label, i) => <button key={label} aria-pressed={byRole === !!i} onClick={() => {
                        setByRole(!!i); resetSearch();
                    }}>{label}</button>)}
                </div>
            </div>
            <div className="rp-grid">
                <aside className="rp-list">
                    <div className="rp-search">
                        <input type="search" className="form-control" value={query} onChange={e => setQuery(e.target.value)}
                            aria-label="Cari pilihan" placeholder={byRole ? 'Cari jabatan' : 'Cari menu atau modul'} />
                    </div>
                    <div className="rp-scroll">
                        {visible.map((item, i) => <div key={item.id}>
                            {item.group && item.group !== visible[i - 1]?.group && <div className="rp-group">{item.group}</div>}
                            <button className="rp-item" aria-pressed={selected.id === item.id} onClick={() => {
                                if (byRole) setRole(item.id); else setMenu(item.id);
                                setFilter('');
                            }}>{item.name} {selected.id === item.id && icon('chevron-right')}</button>
                        </div>)}
                        {!visible.length && <p>Tidak ditemukan.</p>}
                    </div>
                </aside>
                <section className="rp-panel">
                    <div className="rp-heading">
                        <span>{channel} / {selected.group || 'Jabatan'}</span>
                        <h2>{selected.name}</h2>
                        <div className="rp-counts">{options.map(([opt, glyph]) => <span key={opt} className={'rp-' + opt}>
                            {icon(glyph)} {rows.filter(row => row.value === opt).length} {opt}
                        </span>)}</div>
                    </div>
                    <div className="rp-search">
                        <input type="search" className="form-control" value={filter} onChange={e => setFilter(e.target.value)}
                            aria-label="Saring izin" placeholder={byRole ? 'Saring menu' : 'Saring jabatan'} />
                    </div>
                    {filtered.map(row => <div className="rp-row" key={row.id}>
                        <div>{row.group && <small>{row.group}</small>}<strong>{row.name}</strong>
                            {row.saved !== row.value && <small className="rp-changed">Belum disimpan</small>}</div>
                        <div className="rp-options" role="group" aria-label={row.name}>
                            {options.map(([opt, glyph]) => <button type="button" key={opt} disabled={busy}
                                aria-pressed={row.value === opt} className={'rp-' + opt} onClick={() => edit(row, opt)}>
                                {icon(glyph)} {opt}
                            </button>)}
                        </div>
                    </div>)}
                    {!filtered.length && <p>Tidak ada hasil yang cocok.</p>}
                    <p>Kelola mencakup Lihat dan perubahan sesuai aturan proses. Jika pegawai memiliki beberapa jabatan, izin tertinggi berlaku. Pengaturan ini hanya dapat dibuka Super Admin.</p>
                </section>
            </div>
            <dialog ref={dialog} className="rp-review" aria-labelledby="rp-confirm">
                <h2 id="rp-confirm">Aktifkan izin Web dan Mobile?</h2>
                <p>{active ? 'Draf akan menggantikan izin aktif.' : 'Draf akan menggantikan aturan akses lama untuk seluruh jabatan.'} Perubahan berlaku pada permintaan berikutnya.</p>
                <strong>{changes.length} perbedaan dari {active ? 'izin aktif' : 'usulan awal'}</strong>
                <div className="rp-diff">
                    {changes.map((change, i) => <div className="rp-row" key={i}>
                        <div><small>{change.service} / {change.group} / {change.label}</small><strong>{change.name}</strong></div>
                        <span>{change.from} → {change.value}</span>
                    </div>)}
                </div>
                <div className="rp-actions">
                    <button type="button" className="rp-reset" onClick={() => dialog.current.close()}>Kembali</button>
                    <button type="button" className="btn btn-success" disabled={busy || saveRequired} onClick={() => submit(true)}>Aktifkan sekarang</button>
                </div>
            </dialog>
        </div>}
    </AppLayout>;
}
