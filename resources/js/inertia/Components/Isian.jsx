import { createContext, useContext, useId, useState } from 'react';
import AngkaInput from './AngkaInput';
import { rapikanTeks } from '../lib/angka.mjs';
import { ikonIsian, kosong as tanpaNilai, pecahLabel, pilihanPendek, sudutJam } from '../lib/isian.mjs';

// Galat validasi dari LembarForm; isian mengambil miliknya lewat `name`.
export const GalatForm = createContext({});

const BULAN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function MukaUbin({ ikon, tipe, value }) {
    const tgl = /^(date|month|datetime-local)$/.test(tipe) && /^\d{4}-(\d{2})(?:-(\d{2}))?/.exec(value ?? '');
    if (tgl) return <span className="f3-kalender" key={value}><small>{BULAN[tgl[1] - 1]}</small><b>{tgl[2] ? Number(tgl[2]) : value.slice(2, 4)}</b></span>;
    const jam = tipe === 'time' && sudutJam(value);
    if (jam) return <span className="f3-jam"><i style={{ rotate: jam.jam + 'deg' }} /><i style={{ rotate: jam.menit + 'deg' }} /></span>;
    return <i className={'fas fa-' + ikon} />;
}

function PilihTombol({ id, opsi, value, onChange, bolehKosong, disabled, label, atribut }) {
    return (
        <div className="f3-pilih" role="radiogroup" aria-labelledby={label}>
            {opsi.map((o, i) => {
                const aktif = String(o.value) === String(value ?? '');
                return (
                    <label key={String(o.value)}>
                        <input {...(i === 0 ? atribut : {})} id={i === 0 ? id : undefined} type="radio" name={id + '-pilihan'} value={String(o.value)}
                            checked={aktif} disabled={disabled} onChange={() => onChange(String(o.value))}
                            onClick={() => { if (aktif && bolehKosong) onChange(''); }} />
                        <span>{rapikanTeks(o.label)}</span>
                    </label>
                );
            })}
        </div>
    );
}

function PilihBanyak({ id, opsi, value, onChange, disabled, label, atribut }) {
    const [cari, setCari] = useState('');
    const dipilih = (Array.isArray(value) ? value : []).map(String);
    const tampil = opsi.filter((o) => String(o.label).toLowerCase().includes(cari.trim().toLowerCase()));
    const ubah = (v) => {
        const baru = dipilih.includes(v) ? dipilih.filter((n) => n !== v) : [...dipilih, v];
        onChange(opsi.map((o) => String(o.value)).filter((n) => baru.includes(n))); // urut sesuai daftar
    };
    return (
        <div className="f3-banyak">
            {opsi.length > 8 && (
                <div className="f3-cari">
                    <i className="fas fa-search" aria-hidden="true" />
                    <input type="search" value={cari} placeholder="Cari pilihan" aria-label="Cari pilihan" onChange={(e) => setCari(e.target.value)}
                        onKeyDown={(e) => { if (e.key === 'Enter') e.preventDefault(); }} />
                    <span aria-live="polite">{dipilih.length} dipilih</span>
                </div>
            )}
            <div className="f3-daftar" role="group" aria-labelledby={label}>
                {tampil.map((o, i) => (
                    <label key={String(o.value)}>
                        <input {...(i === 0 ? atribut : {})} id={i === 0 ? id : undefined} type="checkbox" disabled={disabled}
                            checked={dipilih.includes(String(o.value))} onChange={() => ubah(String(o.value))} />
                        <span><i className="fas fa-check" aria-hidden="true" />{rapikanTeks(o.label)}</span>
                    </label>
                ))}
                {!tampil.length && <p>{opsi.length ? 'Tidak ditemukan.' : 'Belum ada pilihan.'}</p>}
            </div>
        </div>
    );
}

/**
 * Satu isian form: label, ubin ikon berwarna, kontrol, petunjuk, dan galat.
 *   tipe      text | angka | select | multiselect | textarea | password | date | time | month | …
 *   onChange  menerima nilai, bukan event
 *   opsi      [{value, label}] untuk select/multiselect; pilihan pendek menjadi tombol
 *   kosong    teks pilihan kosong; null = harus ada yang terpilih
 *   lebar     jumlah kolom dari 6 (bawaan 3)
 *   aksi      tombol kecil di kanan label; children menggantikan kontrol
 */
export default function Isian({
    name, id, label, tipe = 'text', value, onChange, error, hint, lebar = 3, ikon, warna, opsi = [], kosong = 'Silakan pilih',
    aksi, awalan, children, className = '', opsional: tidakWajib, ...atribut
}) {
    const acak = useId();
    const galat = useContext(GalatForm);
    const [lihat, setLihat] = useState(false);
    const kunci = id ?? name ?? acak;
    const { teks, wajib, opsional } = pecahLabel(label);
    const tebakan = ikonIsian(teks);
    const pesan = error ?? (name ? galat[name] : undefined);
    const { readOnly, disabled } = atribut;
    const tombol = tipe === 'select' && !readOnly && pilihanPendek(opsi);
    const kelompok = tombol || tipe === 'multiselect';
    const isi = !tanpaNilai(value);
    const ket = pesan || hint ? kunci + '-ket' : undefined;
    const aria = { 'aria-invalid': pesan ? true : undefined, 'aria-describedby': ket };
    const dasar = { id: kunci, name, className: 'f3-input', ...aria };
    const ubah = (e) => onChange?.(e.target.value);

    let kontrol = children;
    if (!kontrol && tombol) {
        kontrol = <PilihTombol id={kunci} opsi={opsi} value={value} onChange={onChange} bolehKosong={kosong !== null} disabled={disabled} label={kunci + '-label'} atribut={aria} />;
    } else if (!kontrol && tipe === 'multiselect') {
        kontrol = <PilihBanyak id={kunci} opsi={opsi} value={value} onChange={onChange} disabled={disabled} label={kunci + '-label'} atribut={aria} />;
    } else if (!kontrol && tipe === 'select') {
        kontrol = (
            <select {...dasar} {...atribut} value={String(value ?? '')} onChange={ubah}>
                {kosong !== null && <option value="">{kosong}</option>}
                {opsi.map((o) => <option key={String(o.value)} value={String(o.value)}>{rapikanTeks(o.label)}</option>)}
            </select>
        );
    } else if (!kontrol && tipe === 'textarea') {
        kontrol = <textarea rows={3} {...dasar} {...atribut} value={value ?? ''} onChange={ubah} />;
    } else if (!kontrol && tipe === 'angka') {
        kontrol = <AngkaInput {...dasar} {...atribut} value={value ?? ''} onChange={onChange} />;
    } else if (!kontrol) {
        kontrol = <input {...dasar} {...atribut} type={tipe === 'password' && lihat ? 'text' : tipe} value={value ?? ''} onChange={ubah} />;
    }

    // Ketuk ubin ikon = masuk ke isiannya; pemilih tanggal/jam/daftar langsung terbuka.
    const buka = () => {
        const el = document.getElementById(kunci);
        if (!el || readOnly || disabled) return;
        el.focus();
        if (el.matches('select,[type=date],[type=time],[type=month],[type=datetime-local]')) {
            try { el.showPicker(); } catch { /* peramban lama: cukup fokus */ }
        }
    };

    const status = [readOnly && 'baca', disabled && 'mati', isi && 'terisi', pesan && 'salah', kelompok && 'kelompok', tipe === 'textarea' && 'panjang', className];
    const Label = kelompok ? 'span' : 'label';
    return (
        <div className={['f3-isian', `rona-${pesan ? 'merah' : warna ?? tebakan.warna}`, ...status].filter(Boolean).join(' ')}
            style={{ '--lebar': lebar }} data-isian={name ?? ''}
            data-terisi={readOnly || opsional || tidakWajib ? undefined : isi ? 1 : 0}>
            <div className="f3-label">
                <Label id={kunci + '-label'} htmlFor={kelompok ? undefined : kunci}>
                    {teks}{wajib && <b aria-hidden="true"> *</b>}{(opsional || tidakWajib) && <small>opsional</small>}
                </Label>
                {aksi}
            </div>
            <div className="f3-kotak">
                <span className="f3-ikon" aria-hidden="true" onClick={buka} key={readOnly ? String(value) : 'ubin'}>
                    <MukaUbin ikon={ikon ?? tebakan.ikon} tipe={tipe} value={value} />
                </span>
                {awalan && <span className="f3-awalan">{awalan}</span>}
                {kontrol}
                {tipe === 'password' && (
                    <button type="button" className="f3-mata" aria-label={lihat ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'} aria-pressed={lihat} onClick={() => setLihat(!lihat)}>
                        <i className={'fas fa-' + (lihat ? 'eye-slash' : 'eye')} />
                    </button>
                )}
                {readOnly && <i className="fas fa-lock f3-kunci" aria-hidden="true" />}
            </div>
            {pesan ? <p id={ket} className="f3-galat"><i className="fas fa-exclamation-circle" aria-hidden="true" /> {pesan}</p>
                : hint && <p id={ket} className="f3-hint">{hint}</p>}
        </div>
    );
}

/** Beberapa isian teks untuk satu nama; nilainya array. */
export function IsianDaftar({ name, label, value, onChange, max = Infinity, addLabel = 'Tambah', hint, placeholder, lebar = 6 }) {
    const galat = useContext(GalatForm);
    const items = Array.isArray(value) && value.length ? value : [''];
    return (
        <div className="f3-banyak-isi" style={{ '--lebar': lebar }}>
            {items.map((item, i) => (
                <Isian key={i} name={`${name}.${i}`} id={i ? `${name}_${i}` : name} lebar={6} maxLength={255} placeholder={placeholder}
                    label={items.length > 1 ? `${label} ${i + 1}` : label} value={item ?? ''}
                    error={galat[`${name}.${i}`] ?? (i === 0 ? galat[name] : undefined)}
                    hint={i === items.length - 1 ? hint : undefined}
                    onChange={(v) => onChange(items.map((n, k) => (k === i ? v : n)))}
                    aksi={items.length > 1 && (
                        <button type="button" className="f3-kecil hapus" aria-label={`Hapus ${label} ${i + 1}`} onClick={() => onChange(items.filter((_, k) => k !== i))}>
                            <i className="fas fa-times" aria-hidden="true" /> Hapus
                        </button>
                    )} />
            ))}
            {items.length < max && (
                <button type="button" className="f3-tambah" onClick={() => onChange([...items, ''])}>
                    <i className="fas fa-plus" aria-hidden="true" /> {addLabel}
                </button>
            )}
        </div>
    );
}

export function Saklar({ id, name, label, ket, checked, onChange, disabled, lebar = 3, warna = 'hijau' }) {
    const pesan = useContext(GalatForm)[name];
    const acak = useId();
    const kunci = id ?? name ?? acak;
    return (
        <div className={`f3-isian saklar rona-${warna}`} style={{ '--lebar': lebar }} data-isian={name ?? ''}>
            <label className="f3-saklar" htmlFor={kunci}>
                <span><b>{label}</b>{ket && <small>{ket}</small>}</span>
                <input id={kunci} name={name} type="checkbox" role="switch" checked={!!checked} disabled={disabled}
                    aria-invalid={pesan ? true : undefined} onChange={(e) => onChange(e.target.checked)} />
            </label>
            {pesan && <p className="f3-galat">{pesan}</p>}
        </div>
    );
}
