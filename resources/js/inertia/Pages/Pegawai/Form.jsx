import { useForm } from '@inertiajs/react';
import Isian, { Saklar } from '../../Components/Isian';
import LembarForm, { Bagian } from '../../Components/LembarForm';
import AppLayout from '../../Layouts/AppLayout';
import PageHeading from '../../Components/PageHeading';
import './pegawai-form.css';

const tanggal = (iso) => iso && !Number.isNaN(Date.parse(iso))
    ? new Date(iso + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
const inisial = (nama) => (nama || '').trim().split(/\s+/).slice(0, 2).map((kata) => kata[0]).join('').toUpperCase();

export default function Form({ title, breadcrumbs, backUrl, method, action, avatar, statuses, values }) {
    const form = useForm(Object.fromEntries(Object.entries(values).map(([k, v]) => [k, v ?? ''])));
    const { data, setData, errors, processing } = form;
    const baru = method === 'post';
    const status = statuses.find((s) => s.value === data.status_member_id);

    const submit = (e) => {
        e.preventDefault();
        if (processing) return;
        form[method](action, { preserveScroll: true });
    };

    const isian = (name, label, atribut) => <Isian name={name} label={label} value={data[name]} onChange={(v) => setData(name, v)} {...atribut} />;
    const telepon = (name, label, dari) => isian(name, label, {
        tipe: 'tel', inputMode: 'tel', maxLength: 16, opsional: true, placeholder: '08…', autoComplete: 'off',
        aksi: dari && data[dari] && data[dari] !== data[name] && (
            <button type="button" className="f3-kecil" aria-label={'Salin nomor HP ke ' + label} onClick={() => setData(name, data[dari])}>Salin HP</button>
        ),
    });
    const sakelar = (name, label, ya, tidak) => (
        <Saklar name={name} label={label} ket={data[name] ? ya : tidak} checked={data[name]} onChange={(v) => setData(name, v)} lebar={6} />
    );

    const kartu = (
        <div className="pg-kartu">
            <div className="f3-orang">
                {avatar ? <img src={avatar} alt="" /> : <span className="pg-inisial">{inisial(data.nama) || <i className="fas fa-user" aria-hidden="true" />}</span>}
                <strong>{data.nama || 'Nama pegawai'}</strong>
                <span>{data.username ? '@' + data.username : 'Username belum diisi'}</span>
            </div>
            <dl>
                <div><dt>NIK</dt><dd>{data.nik || '-'}</dd></div>
                <div><dt>Bergabung</dt><dd>{tanggal(data.bergabung_sejak) || '-'}</dd></div>
                <div><dt>Status</dt><dd>{status?.label || '-'}</dd></div>
                <div><dt>Darurat</dt><dd>{[data.nama_emergency, data.no_hp_emergency || data.no_wa_emergency].filter(Boolean).join(' · ') || '-'}</dd></div>
            </dl>
        </div>
    );

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />
            <LembarForm judul="Pegawai" errors={errors} processing={processing} onSubmit={submit} backUrl={backUrl} noValidate
                samping={kartu} simpan={baru ? 'Tambah pegawai' : 'Simpan perubahan'}>
                <Bagian ikon="id-card" judul="Data diri" ket="Isi sesuai KTP." urut={1}>
                    {isian('nama', 'Nama lengkap', { lebar: 6, maxLength: 128, autoComplete: 'off' })}
                    {isian('nik', 'NIK', { inputMode: 'numeric', maxLength: 16, autoComplete: 'off', hint: String(data.nik).length + ' dari 16 digit' })}
                    {isian('jenis_kelamin', 'Jenis kelamin', { tipe: 'select', kosong: null, opsi: [{ value: 'pria', label: 'Pria' }, { value: 'wanita', label: 'Wanita' }] })}
                    {isian('tempat_lahir', 'Tempat lahir', { maxLength: 128, autoComplete: 'off' })}
                    {isian('tanggal_lahir', 'Tanggal lahir', { tipe: 'date' })}
                    {sakelar('verified', 'KTP terverifikasi', 'Data sudah dicocokkan dengan KTP asli', 'Data belum dicocokkan dengan KTP asli')}
                </Bagian>

                <Bagian ikon="phone-alt" judul="Kontak" ket="Nomor dan email milik pegawai sendiri." urut={2} warna="teal">
                    {isian('email', 'Email', { tipe: 'email', lebar: 6, maxLength: 255, autoComplete: 'off' })}
                    {telepon('no_hp', 'Nomor HP')}
                    {telepon('no_wa', 'Nomor WhatsApp', 'no_hp')}
                </Bagian>

                <Bagian ikon="heartbeat" judul="Kontak darurat" ket="Keluarga atau orang terdekat yang dihubungi jika terjadi sesuatu saat bekerja." urut={3} warna="merah">
                    {isian('nama_emergency', 'Nama kontak darurat', { lebar: 6, opsional: true, maxLength: 255, autoComplete: 'off' })}
                    {telepon('no_hp_emergency', 'Nomor HP darurat')}
                    {telepon('no_wa_emergency', 'Nomor WhatsApp darurat', 'no_hp_emergency')}
                </Bagian>

                <Bagian ikon="briefcase" judul="Kepegawaian" ket="Jabatan diatur dari halaman detail pegawai." urut={4} warna="oranye">
                    {isian('bergabung_sejak', 'Bergabung sejak', { tipe: 'date' })}
                    {isian('status_member_id', 'Status pegawai', { tipe: 'select', kosong: 'Pilih status', hint: status?.hint, opsi: statuses })}
                </Bagian>

                <Bagian ikon="key" judul="Akun masuk" ket="Dipakai pegawai untuk masuk ke aplikasi." urut={5} warna="ungu">
                    {isian('username', 'Username', { maxLength: 32, autoComplete: 'off', autoCapitalize: 'none' })}
                    {isian('password', baru ? 'Password' : 'Password baru', {
                        tipe: 'password', autoComplete: 'new-password', opsional: !baru,
                        hint: baru ? 'Minimal 8 karakter.' : 'Kosongkan jika tidak diubah.',
                    })}
                    {sakelar('is_aktif', 'Akun aktif', 'Pegawai bisa masuk ke aplikasi', 'Pegawai tidak bisa masuk ke aplikasi')}
                </Bagian>
            </LembarForm>
        </AppLayout>
    );
}
