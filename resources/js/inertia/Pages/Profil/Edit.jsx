import { useForm } from '@inertiajs/react';
import Isian from '../../Components/Isian';
import LembarForm, { Bagian } from '../../Components/LembarForm';
import PageHeading from '../../Components/PageHeading';
import AppLayout from '../../Layouts/AppLayout';

// Ubah profil (port dari auth/profil_edit.blade.php). POST ke profil.store;
// error validasi Laravel tampil per-field otomatis lewat useForm errors.
export default function Edit({ title, avatar, action, backUrl, values }) {
    const { data, setData, post, processing, errors } = useForm({ ...values });

    const submit = (e) => {
        e.preventDefault();
        post(action);
    };

    const input = (name, label, atribut) => <Isian name={name} label={label} value={data[name]} onChange={(v) => setData(name, v)} {...atribut} />;

    return (
        <AppLayout title={title}>
            <PageHeading title="Ubah Profil" breadcrumbs={[{ label: 'Profil', url: backUrl }]} />
            <LembarForm judul="Pegawai" errors={errors} processing={processing} onSubmit={submit} backUrl={backUrl}
                samping={<div className="f3-orang"><img src={avatar} alt="Foto profil" /><strong>{data.nama || 'Nama Anda'}</strong><span>{data.username ? '@' + data.username : ''}</span></div>}>
                <Bagian judul="Data diri" ikon="id-card" urut={1}>
                    {input('nik', 'NIK')}
                    {input('nama', 'Nama')}
                    {input('tempat_lahir', 'Tempat Lahir')}
                    {input('tanggal_lahir', 'Tanggal Lahir', { tipe: 'date' })}
                    {input('jenis_kelamin', 'Jenis Kelamin', { tipe: 'select', lebar: 6, kosong: null, opsi: [{ value: 'pria', label: 'Pria' }, { value: 'wanita', label: 'Wanita' }] })}
                </Bagian>
                <Bagian judul="Kontak" ikon="phone-alt" urut={2} warna="teal">
                    {input('email', 'Email', { lebar: 6 })}
                    {input('no_hp', 'No. HP')}
                    {input('no_wa', 'No. WhatsApp')}
                </Bagian>
                <Bagian judul="Kontak darurat" ket="Keluarga atau orang terdekat yang dihubungi jika terjadi sesuatu saat bekerja." ikon="heartbeat" urut={3} warna="merah">
                    {input('nama_emergency', 'Nama Kontak Darurat (opsional)', { lebar: 6 })}
                    {input('no_hp_emergency', 'No. HP Darurat (opsional)', { tipe: 'tel' })}
                    {input('no_wa_emergency', 'No. WhatsApp Darurat (opsional)', { tipe: 'tel' })}
                </Bagian>
                <Bagian judul="Akun" ikon="key" urut={4} warna="ungu">
                    {input('username', 'Username', { lebar: 6 })}
                </Bagian>
            </LembarForm>
        </AppLayout>
    );
}
