import { useForm } from '@inertiajs/react';
import Isian from '../../Components/Isian';
import LembarForm, { Bagian } from '../../Components/LembarForm';
import PageHeading from '../../Components/PageHeading';
import AppLayout from '../../Layouts/AppLayout';

// Ubah password (port dari auth/profil_password.blade.php). POST ke
// profil.store_password; kesalahan (password lama salah / konfirmasi beda)
// dikembalikan sebagai flash msg dari controller, error validasi via useForm.
export default function Password({ title, avatar, action, backUrl }) {
    const { data, setData, post, processing, errors } = useForm({
        password_lama: '',
        password_baru: '',
        konfirmasi_password_baru: '',
    });

    const submit = (e) => {
        e.preventDefault();
        post(action);
    };

    const field = (name, label, autoComplete) => (
        <Isian name={name} label={label} tipe="password" lebar={6} autoComplete={autoComplete} value={data[name]} onChange={(v) => setData(name, v)} />
    );

    return (
        <AppLayout title={title}>
            <PageHeading title="Ubah Password" breadcrumbs={[{ label: 'Profil', url: backUrl }]} />
            <LembarForm judul="Pegawai" errors={errors} processing={processing} onSubmit={submit} backUrl={backUrl}
                samping={<div className="f3-orang"><img src={avatar} alt="Foto profil" /></div>}>
                <Bagian judul="Password lama" ikon="lock" urut={1} warna="merah">
                    {field('password_lama', 'Password Lama', 'current-password')}
                </Bagian>
                <Bagian judul="Password baru" ikon="key" urut={2} warna="hijau">
                    {field('password_baru', 'Password Baru', 'new-password')}
                    {field('konfirmasi_password_baru', 'Konfirmasi Password Baru', 'new-password')}
                </Bagian>
            </LembarForm>
        </AppLayout>
    );
}
