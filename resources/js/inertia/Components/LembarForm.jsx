import { usePage } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { recordArt } from '../../recordViews.mjs';
import { GalatForm } from './Isian';
import './form3d.css';

const gulir = (el, block) => el.scrollIntoView({
    block, behavior: window.matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth',
});
const RONA = ['biru', 'ungu', 'teal', 'oranye', 'pink', 'hijau', 'indigo', 'merah'];

/** Kartu bagian form. `urut` menentukan nomor, warna, dan giliran animasinya. */
export function Bagian({ judul, ket, ikon = 'clipboard-list', urut = 1, warna, aksi, children, className = '' }) {
    return (
        <section className={`f3-bagian rona-${warna ?? RONA[(urut - 1) % RONA.length]} ${className}`} style={{ '--urut': Math.min(urut, 6) }}
            data-judul={judul} aria-label={judul}>
            <header>
                <span className="f3-lencana" aria-hidden="true"><i className={'fas fa-' + ikon} /></span>
                <div><h2>{judul}</h2>{ket && <p>{ket}</p>}</div>
                {aksi && <div className="f3-aksi">{aksi}</div>}
            </header>
            <div className="f3-kolom">{children}</div>
        </section>
    );
}

export function TombolSimpan({ processing, label = 'Simpan', menyimpan = 'Menyimpan…', ikon = 'save', ...props }) {
    return (
        <button type="submit" className="f3-tombol" {...props} disabled={props.disabled || processing}>
            <i className={'fas fa-' + (processing ? 'circle-notch fa-spin' : ikon)} aria-hidden="true" />
            <span>{processing ? menyimpan : label}</span>
        </button>
    );
}

const Kubus = ({ className }) => <span className={'f3-kubus ' + className}>{[0, 1, 2, 3, 4, 5].map((n) => <i key={n} />)}</span>;

function Panggung({ judul, kemajuan, children }) {
    const { url } = usePage();
    const el = useRef(null);
    const { isi, total, bagian } = kemajuan;
    const penuh = total > 0 && isi === total;
    // Adegan miring mengikuti kursor.
    const miring = (e) => {
        const r = el.current.getBoundingClientRect();
        el.current.style.setProperty('--mx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
        el.current.style.setProperty('--my', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
    };
    return (
        <aside className={'f3-panggung' + (penuh ? ' penuh' : '')} aria-label="Kemajuan pengisian">
            {children ?? (
                <div className="f3-adegan" aria-hidden="true" ref={el} onPointerMove={miring}
                    onPointerLeave={() => { el.current.style.removeProperty('--mx'); el.current.style.removeProperty('--my'); }}>
                    <div className="f3-dunia">
                        <span className="f3-lantai" />
                        <Kubus className="satu" /><Kubus className="dua" />
                        <span className={'f3-seni module-art art-' + recordArt(judul, url)} />
                    </div>
                </div>
            )}
            {total > 0 && (
                <div className="f3-maju">
                    <span className="f3-cincin" style={{ '--isi': Math.round((isi / total) * 100) }} aria-hidden="true">
                        <b>{penuh ? <i className="fas fa-check" /> : `${Math.round((isi / total) * 100)}%`}</b>
                    </span>
                    <p><strong>{penuh ? 'Siap disimpan' : 'Kemajuan'}</strong>{isi} dari {total} isian terisi</p>
                </div>
            )}
            {bagian.length > 1 && (
                <ol className="f3-peta">
                    {bagian.map((b, i) => (
                        <li key={i} className={b.total > 0 && b.isi === b.total ? 'beres' : ''}>
                            <button type="button" onClick={(e) => gulir(e.currentTarget.closest('form').querySelectorAll('.f3-bagian')[i], 'start')}>
                                <span>{b.total > 0 && b.isi === b.total ? <i className="fas fa-check" aria-hidden="true" /> : i + 1}</span>
                                {b.judul}
                                {b.total > 0 && <small>{b.isi}/{b.total}</small>}
                            </button>
                        </li>
                    ))}
                </ol>
            )}
        </aside>
    );
}

/**
 * Kerangka form: kartu-kartu bagian, panggung 3D dengan kemajuan, dan batang simpan.
 *   errors    galat Inertia; dibagikan ke Isian, sisanya tampil di atas form
 *   samping   pengganti adegan 3D (mis. kartu pegawai)
 *   nonaktif  tombol simpan belum boleh ditekan; `alasan` menjelaskan sebabnya
 *   kaki      tombol tambahan di batang simpan
 */
export default function LembarForm({
    judul, errors = {}, processing, onSubmit, backUrl, backLabel = 'Batal', simpan, menyimpan, ikonSimpan, nonaktif, alasan,
    samping, kaki, children, ...props
}) {
    const form = useRef(null);
    const [kemajuan, setKemajuan] = useState({ isi: 0, total: 0, bagian: [] });
    const [sisa, setSisa] = useState([]);
    const jumlahGalat = Object.keys(errors).length;

    useEffect(() => {
        const hitung = (wadah) => {
            const semua = [...wadah.querySelectorAll('[data-terisi]')];
            return { isi: semua.filter((n) => n.dataset.terisi === '1').length, total: semua.length };
        };
        const baru = {
            ...hitung(form.current),
            bagian: [...form.current.querySelectorAll('.f3-bagian')].map((b) => ({ judul: b.dataset.judul, ...hitung(b) })),
        };
        setKemajuan((lama) => (JSON.stringify(lama) === JSON.stringify(baru) ? lama : baru));
    });

    // Galat tanpa isian yang cocok tetap terlihat; pengguna dibawa ke galat pertama.
    useEffect(() => {
        const nama = new Set([...form.current.querySelectorAll('[data-isian]')].map((n) => n.dataset.isian));
        setSisa([...new Set(Object.entries(errors).filter(([k]) => !nama.has(k)).map(([, pesan]) => pesan))]);
        if (jumlahGalat) {
            const tuju = form.current.querySelector('[aria-invalid=true]');
            if (tuju) tuju.focus({ preventScroll: true });
            gulir(tuju?.closest('.f3-isian') ?? form.current, tuju ? 'center' : 'start');
        }
    }, [errors]);

    return (
        <GalatForm.Provider value={errors}>
            <form className="f3 section-body" ref={form} onSubmit={onSubmit} aria-busy={!!processing} {...props}>
                <Panggung judul={judul} kemajuan={kemajuan}>{samping}</Panggung>
                <div className="f3-lembar">
                    {sisa.map((pesan) => <div className="f3-catatan rona-merah" role="alert" key={pesan}><i className="fas fa-exclamation-circle" aria-hidden="true" /><div>{pesan}</div></div>)}
                    {children}
                    <div className="f3-kaki">
                        {jumlahGalat > 0 ? <p className="f3-galat" role="alert">{jumlahGalat} isian perlu diperbaiki.</p>
                            : nonaktif && alasan && <p>{alasan}</p>}
                        {kaki}
                        {backUrl && <a href={backUrl} className="f3-tombol tipis">{backLabel}</a>}
                        <TombolSimpan processing={processing} disabled={nonaktif} label={simpan} menyimpan={menyimpan} ikon={ikonSimpan} />
                    </div>
                </div>
            </form>
        </GalatForm.Provider>
    );
}

/** Kartu Bagian di halaman tanpa form (detail, langkah presensi). */
export function Lembar({ children, className = '' }) {
    return <div className={'f3 polos section-body ' + className}><div className="f3-lembar">{children}</div></div>;
}

const WARNA_TOMBOL = { success: 'hijau', danger: 'merah', warning: 'oranye', info: 'teal', light: 'tipis', secondary: 'tipis' };

/** Kelas tombol 3D untuk nama warna Bootstrap yang dikirim server. */
export const kelasTombol = (color) => ('f3-tombol ' + (WARNA_TOMBOL[color] ?? '')).trim();

/** Catatan berwarna di dalam form. */
export function Catatan({ warna = 'biru', ikon = 'info-circle', children }) {
    return <div className={'f3-catatan rona-' + warna}><i className={'fas fa-' + ikon} aria-hidden="true" /><div>{children}</div></div>;
}

/** Batang saringan di atas tabel atau laporan. */
export function Saringan({ onSubmit, label = 'Tampilkan', ikon = 'filter', children, kaki, className = '', ...props }) {
    return (
        <form className={'f3-saring ' + className} onSubmit={onSubmit} {...props}>
            {children}
            <div className="f3-saring-aksi">
                <button type="submit" className="f3-tombol"><i className={'fas fa-' + ikon} aria-hidden="true" /><span>{label}</span></button>
                {kaki}
            </div>
        </form>
    );
}
