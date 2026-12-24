import { useForm, usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import AppLayout from '../../Layouts/AppLayout';
import './Validasi.css';
import { angkaRingkas } from '../../lib/angka.mjs';

function InfoLO({ lo }) {
    const tanggal = new Date(lo.tanggal + 'T00:00:00').toLocaleDateString('id-ID', { dateStyle: 'medium' });
    return <div className="vp-info">
        <span>{tanggal} · {lo.plat}</span>
        <h2>LO {lo.nomor}</h2>
        <strong>{lo.produk} · {angkaRingkas(lo.jumlah)} {lo.satuan}</strong>
        <div>Faktur {lo.faktur}</div>
    </div>;
}

function Progress({ count, total }) {
    return <div className="vp-progress" aria-live="polite">
        <div><strong>{count}/{total} foto wajib</strong>
            <span>{total === count ? 'Lengkap' : `${total - count} lagi`}</span>
        </div>
        <div className="vp-track"><div style={{ width: (total ? count / total * 100 : 100) + '%' }} /></div>
    </div>;
}

function Daftar({ daftar, jumlahWajib, filter, indexUrl, pengirimanUrl, penerimaanUrl }) {
    return <>
        <div className="vp-toolbar">
            <form action={indexUrl} className="vp-search">
                {filter.pengiriman && <input type="hidden" name="pengiriman" value={filter.pengiriman} />}
                <input className="form-control" name="cari" type="search" aria-label="Nomor LO" placeholder="Cari nomor LO" maxLength={100} defaultValue={filter.cari} />
                <button className="btn btn-primary">Cari</button>
            </form>
            {(filter.cari || filter.pengiriman) && <a href={indexUrl}>Semua LO</a>}
            <a href={pengirimanUrl}><i className="fas fa-truck" /> Pengiriman</a>
            <a href={penerimaanUrl}>Penerimaan BBM <i className="fas fa-arrow-right" /></a>
        </div>
        <p>{filter.pengiriman ? 'Pengiriman terpilih' : 'Pengiriman selesai'} · {daftar.total} LO menunggu penerimaan</p>
        <div className="vp-grid">
            {daftar.data.map(lo => <a className="vp-card vp-order" href={lo.url} key={lo.url}>
                <div className="vp-row">
                    <InfoLO lo={lo} />
                    <span className={'vp-icon' + (lo.terisi === jumlahWajib ? ' done' : '')}>
                        <i className={lo.terisi === jumlahWajib ? 'fas fa-check' : 'fas fa-camera'} />
                    </span>
                </div>
                <Progress count={lo.terisi} total={jumlahWajib} />
                <strong>{lo.terisi === jumlahWajib ? 'Tinjau dan lanjutkan' : 'Lengkapi foto'} <i className="fas fa-chevron-right" /></strong>
            </a>)}
        </div>
        {!daftar.total && <div className="vp-card vp-empty">{filter.cari ? 'Nomor LO tidak ditemukan dalam antrean.' : 'Belum ada LO yang menunggu penerimaan.'}</div>}
        {daftar.last_page > 1 && <nav className="vp-toolbar mt-3">
            {daftar.prev_page_url && <a href={daftar.prev_page_url}>Sebelumnya</a>}
            Halaman {daftar.current_page} dari {daftar.last_page}
            {daftar.next_page_url && <a href={daftar.next_page_url}>Selanjutnya</a>}
        </nav>}
    </>;
}

function KartuFoto({ item, nomor, busy, setBusy, markDirty, hidden }) {
    const { uploadMaxKb } = usePage().props;
    const { data, setData, post, errors, setError, clearErrors, processing, progress } = useForm({
        foto: null, catatan: item.catatan ?? '',
    });
    const [preview, setPreview] = useState(null);
    const dirty = !!data.foto || data.catatan !== (item.catatan ?? '');

    useEffect(() => {
        if (!data.foto) return setPreview(null);
        const src = URL.createObjectURL(data.foto);
        setPreview(src);
        return () => URL.revokeObjectURL(src);
    }, [data.foto]);

    function change(field, value) {
        const next = { ...data, [field]: value };
        setData(next);
        markDirty(item.id, !!next.foto || next.catatan !== (item.catatan ?? ''));
        clearErrors(field);
    }

    function choose(e) {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;
        if (file.size > uploadMaxKb * 1024) {
            change('foto', null);
            setError('foto', `Ukuran foto maksimal ${uploadMaxKb / 1024} MB. Pilih foto yang lebih kecil.`);
            return;
        }
        change('foto', file);
    }

    function submit(e) {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        post(item.simpan, {
            preserveScroll: true,
            onSuccess: page => {
                const saved = page.props.komponen?.find(c => c.id === item.id);
                setData({ foto: null, catatan: saved?.catatan ?? '' });
                markDirty(item.id, false);
            },
            onFinish: () => setBusy(false),
        });
    }

    const src = preview || item.foto;
    return <form data-no-inertia className="vp-card vp-photo" hidden={hidden} onSubmit={submit}>
        <div className="vp-row">
            <span className="vp-number">{String(nomor).padStart(2, '0')}</span>
            <span className={'vp-status ' + (dirty ? 'pending' : item.foto ? 'saved' : '')}>
                {dirty ? 'Belum disimpan' : item.foto ? '✓ Tersimpan' : item.simpan ? (item.wajib ? 'Wajib' : 'Opsional') : 'File tidak tersedia'}
            </span>
        </div>
        <h3>{item.nama}</h3>
        {item.petunjuk && <div className="vp-text">{item.petunjuk}</div>}
        {src && <a className="vp-preview" href={src} target="_blank" rel="noreferrer">
            <img src={src} alt={item.nama} loading="lazy" />
            <span><i className="fas fa-expand" /> Perbesar</span>
        </a>}
        {item.simpan ? <>
            <label className={'vp-picker' + (src ? ' small' : '')}>
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={choose} disabled={processing} aria-label={item.nama} />
                <i className="fas fa-camera" /> {src ? 'Ganti foto' : 'Ambil atau pilih foto'}
            </label>
            {errors.foto && <div role="alert">{errors.foto}</div>}
            <label className="vp-note">Catatan (opsional)
                <textarea rows={2} className="form-control" maxLength={2000} disabled={processing} value={data.catatan} onChange={e => change('catatan', e.target.value)} />
            </label>
            {errors.catatan && <div role="alert">{errors.catatan}</div>}
            <div className="vp-buttons">
                {dirty && <button type="button" className="btn btn-light" disabled={processing} onClick={() => {
                    setData({ foto: null, catatan: item.catatan ?? '' });
                    markDirty(item.id, false);
                    clearErrors();
                }}>Batal</button>}
                <button className="btn btn-primary" disabled={busy || !dirty || !(item.foto || data.foto)}>
                    {processing ? `Menyimpan ${progress?.percentage ?? 0}%` : 'Simpan'}
                </button>
            </div>
        </> : item.catatan && <div className="vp-text">{item.catatan}</div>}
    </form>;
}

function Detail({ lo, arsip, komponen, penerimaanUrl, indexUrl }) {
    const { uploadMaxKb } = usePage().props;
    const [busy, setBusy] = useState(false);
    const [dirty, setDirty] = useState({});
    const [missingOnly, setMissingOnly] = useState(false);
    const markDirty = (id, value) => setDirty(prev => ({ ...prev, [id]: value }));
    const unsaved = Object.values(dirty).filter(Boolean).length;
    const wajib = komponen.filter(c => c.wajib);
    const kurang = wajib.filter(c => !c.foto).length;
    const lanjut = penerimaanUrl && !unsaved && !busy;

    return <>
        <a href={indexUrl}><i className="fas fa-arrow-left" /> Daftar LO</a>
        <div className="vp-card vp-summary">
            <InfoLO lo={lo} />
            {arsip ? <strong>Arsip · {komponen.length} foto</strong> : <>
                <Progress count={wajib.length - kurang} total={wajib.length} />
                {lanjut ? <a className="btn btn-success" href={penerimaanUrl}>Lanjut ke Penerimaan BBM <i className="fas fa-arrow-right" /></a>
                    : <button className="btn btn-light" disabled><i className="fas fa-lock" /> Penerimaan BBM</button>}
            </>}
        </div>
        {!arsip && <div className="vp-toolbar">
            <span>JPG, PNG, atau WebP · Maks. {uploadMaxKb / 1024} MB per foto</span>
            {kurang > 0 && <label><input type="checkbox" checked={missingOnly} onChange={e => setMissingOnly(e.target.checked)} /> Hanya yang wajib dilengkapi</label>}
            {unsaved > 0 && <strong role="status">Simpan atau batalkan perubahan pada {unsaved} kartu.</strong>}
        </div>}
        {!komponen.length && <p>{arsip ? 'Belum ada foto untuk penerimaan ini.' : 'Belum ada komponen foto aktif.'}</p>}
        <div className="vp-grid">
            {komponen.map((item, i) => <KartuFoto key={item.id} item={item} nomor={i + 1}
                hidden={missingOnly && kurang > 0 && (!item.wajib || !!item.foto) && !dirty[item.id]}
                busy={busy} setBusy={setBusy} markDirty={markDirty} />)}
        </div>
        {lanjut && <div className="vp-end"><a className="btn btn-success" href={penerimaanUrl}>Lanjut ke Penerimaan BBM <i className="fas fa-arrow-right" /></a></div>}
    </>;
}

export default function Validasi(props) {
    const title = props.arsip ? 'Foto Validasi Penerimaan' : 'Validasi Penerimaan';
    return <AppLayout title={title}>
        <div className="section-header"><h1>{title}</h1></div>
        <div className="section-body vp">
            {props.lo ? <Detail {...props} /> : <Daftar {...props} />}
        </div>
    </AppLayout>;
}
