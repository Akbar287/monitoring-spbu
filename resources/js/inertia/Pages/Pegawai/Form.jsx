import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import AppLayout from '../../Layouts/AppLayout';
import PageHeading from '../../Components/PageHeading';
import './pegawai-form.css';

const tanggal = (iso) => iso && !Number.isNaN(Date.parse(iso))
    ? new Date(iso + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
const inisial = (nama) => (nama || '').trim().split(/\s+/).slice(0, 2).map((kata) => kata[0]).join('').toUpperCase();

function Bagian({ icon, judul, keterangan, children }) {
    return (
        <fieldset className="pg-bagian">
            <legend className="sr-only">{judul}</legend>
            <header>
                <i className={'fas fa-' + icon} aria-hidden="true" />
                <div><h2>{judul}</h2><p>{keterangan}</p></div>
            </header>
            <div className="pg-kolom">{children}</div>
        </fieldset>
    );
}

export default function Form({ title, breadcrumbs, backUrl, method, action, avatar, statuses, values }) {
    const form = useForm(Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v ?? ''])));
    const { data, setData, errors, processing } = form;
    const [lihat, setLihat] = useState(false);
    const baru = method === 'post';
    const status = statuses.find((s) => s.value === data.status_member_id);

    const submit = (e) => {
        e.preventDefault();
        if (processing) return;
        form[method](action, {
            preserveScroll: true,
            // Bawa pengguna ke isian pertama yang perlu diperbaiki.
            onError: () => requestAnimationFrame(() => document.querySelector('.pg [aria-invalid=true]')?.focus()),
        });
    };

    const atribut = (name, hint) => ({
        id: name,
        name,
        'aria-invalid': errors[name] ? true : undefined,
        'aria-describedby': errors[name] || hint ? name + '-ket' : undefined,
    });
    const isian = (name, label, { type = 'text', hint, wajib = true, lebar, aksi, ...lain } = {}, kontrol) => (
        <div className={'pg-isian' + (lebar ? ' lebar' : '')} key={name}>
            <div className="pg-label">
                <label htmlFor={name}>{label}{!wajib && <small> (opsional)</small>}</label>
                {aksi}
            </div>
            {kontrol || <input {...atribut(name, hint)} type={type} className={'form-control' + (errors[name] ? ' is-invalid' : '')}
                value={data[name]} onChange={(e) => setData(name, e.target.value)} {...lain} />}
            {errors[name] ? <p id={name + '-ket'} className="pg-salah">{errors[name]}</p>
                : hint && <p id={name + '-ket'} className="pg-hint">{hint}</p>}
        </div>
    );
    const telepon = (name, label, dari) => isian(name, label, {
        type: 'tel', inputMode: 'tel', maxLength: 16, wajib: false, placeholder: '08…', autoComplete: 'off',
        aksi: dari && data[dari] && data[dari] !== data[name] && (
            <button type="button" className="pg-salin" aria-label={'Salin nomor HP ke ' + label} onClick={() => setData(name, data[dari])}>Salin HP</button>
        ),
    });
    const sakelar = (name, label, ya, tidak) => (
        <div className="pg-isian">
            <label className="pg-sakelar" htmlFor={name}>
                <span><b>{label}</b><small>{data[name] ? ya : tidak}</small></span>
                <input {...atribut(name)} type="checkbox" role="switch" checked={!!data[name]} onChange={(e) => setData(name, e.target.checked)} />
            </label>
            {errors[name] && <p id={name + '-ket'} className="pg-salah">{errors[name]}</p>}
        </div>
    );

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />
            <form className="section-body pg" onSubmit={submit} noValidate>
                <aside className="pg-kartu" aria-label="Pratinjau kartu pegawai">
                    <div className="pg-pita"><span>Kartu Pegawai</span><i className="fas fa-gas-pump" aria-hidden="true" /></div>
                    <div className="pg-foto">
                        {avatar ? <img src={avatar} alt="" /> : inisial(data.nama) || <i className="fas fa-user" aria-hidden="true" />}
                    </div>
                    <strong>{data.nama || 'Nama pegawai'}</strong>
                    <span className="pg-akun">{data.username ? '@' + data.username : 'Username belum diisi'}</span>
                    <dl>
                        <div><dt>NIK</dt><dd>{data.nik || '-'}</dd></div>
                        <div><dt>Bergabung</dt><dd>{tanggal(data.bergabung_sejak) || '-'}</dd></div>
                        <div><dt>Status</dt><dd>{status?.label || '-'}</dd></div>
                        <div><dt>Darurat</dt><dd>{[data.nama_emergency, data.no_hp_emergency || data.no_wa_emergency].filter(Boolean).join(' · ') || '-'}</dd></div>
                    </dl>
                </aside>

                <div className="pg-form">
                    <Bagian icon="id-card" judul="Data diri" keterangan="Isi sesuai KTP.">
                        {isian('nama', 'Nama lengkap', { lebar: true, maxLength: 128, autoComplete: 'off' })}
                        {isian('nik', 'NIK', { inputMode: 'numeric', maxLength: 16, autoComplete: 'off', hint: String(data.nik).length + ' dari 16 digit' })}
                        {isian('jenis_kelamin', 'Jenis kelamin', {}, (
                            <div className="pg-pilihan" role="radiogroup" aria-label="Jenis kelamin">
                                {[['pria', 'Pria'], ['wanita', 'Wanita']].map(([value, label], i) => (
                                    <label key={value}>
                                        <input {...(i === 0 ? atribut('jenis_kelamin') : { name: 'jenis_kelamin' })} type="radio" value={value}
                                            checked={data.jenis_kelamin === value} onChange={() => setData('jenis_kelamin', value)} />
                                        <span>{label}</span>
                                    </label>
                                ))}
                            </div>
                        ))}
                        {isian('tempat_lahir', 'Tempat lahir', { maxLength: 128, autoComplete: 'off' })}
                        {isian('tanggal_lahir', 'Tanggal lahir', { type: 'date' })}
                        {sakelar('verified', 'KTP terverifikasi', 'Data sudah dicocokkan dengan KTP asli', 'Data belum dicocokkan dengan KTP asli')}
                    </Bagian>

                    <Bagian icon="phone-alt" judul="Kontak" keterangan="Nomor dan email milik pegawai sendiri.">
                        {isian('email', 'Email', { type: 'email', lebar: true, maxLength: 255, autoComplete: 'off' })}
                        {telepon('no_hp', 'Nomor HP')}
                        {telepon('no_wa', 'Nomor WhatsApp', 'no_hp')}
                    </Bagian>

                    <Bagian icon="heartbeat" judul="Kontak darurat" keterangan="Keluarga atau orang terdekat yang dihubungi jika terjadi sesuatu saat bekerja.">
                        {isian('nama_emergency', 'Nama kontak darurat', { lebar: true, wajib: false, maxLength: 255, autoComplete: 'off' })}
                        {telepon('no_hp_emergency', 'Nomor HP darurat')}
                        {telepon('no_wa_emergency', 'Nomor WhatsApp darurat', 'no_hp_emergency')}
                    </Bagian>

                    <Bagian icon="briefcase" judul="Kepegawaian" keterangan="Jabatan diatur dari halaman detail pegawai.">
                        {isian('bergabung_sejak', 'Bergabung sejak', { type: 'date' })}
                        {isian('status_member_id', 'Status pegawai', { hint: status?.hint }, (
                            <select {...atribut('status_member_id', status?.hint)} className={'custom-select' + (errors.status_member_id ? ' is-invalid' : '')}
                                value={data.status_member_id} onChange={(e) => setData('status_member_id', e.target.value)}>
                                <option value="">Pilih status</option>
                                {statuses.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
                            </select>
                        ))}
                    </Bagian>

                    <Bagian icon="key" judul="Akun masuk" keterangan="Dipakai pegawai untuk masuk ke aplikasi.">
                        {isian('username', 'Username', { maxLength: 32, autoComplete: 'off', autoCapitalize: 'none' })}
                        {isian('password', baru ? 'Password' : 'Password baru', {
                            type: lihat ? 'text' : 'password', autoComplete: 'new-password', wajib: baru,
                            hint: baru ? 'Minimal 8 karakter.' : 'Kosongkan jika tidak diubah.',
                            aksi: <button type="button" className="pg-salin" aria-pressed={lihat} onClick={() => setLihat(!lihat)}>{lihat ? 'Sembunyikan' : 'Tampilkan'}</button>,
                        })}
                        {sakelar('is_aktif', 'Akun aktif', 'Pegawai bisa masuk ke aplikasi', 'Pegawai tidak bisa masuk ke aplikasi')}
                    </Bagian>

                    <div className="pg-simpan">
                        {Object.keys(errors).length > 0 && <p role="alert">{Object.keys(errors).length} isian perlu diperbaiki.</p>}
                        <a href={backUrl} className="btn btn-light">Batal</a>
                        <button type="submit" className="btn btn-primary" disabled={processing}>
                            <i className={'fas ' + (processing ? 'fa-circle-notch fa-spin' : 'fa-save')} aria-hidden="true" />
                            {processing ? 'Menyimpan…' : baru ? 'Tambah pegawai' : 'Simpan perubahan'}
                        </button>
                    </div>
                </div>
            </form>
        </AppLayout>
    );
}
