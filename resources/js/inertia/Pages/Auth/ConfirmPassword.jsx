import { useForm } from '@inertiajs/react';
import Isian from '../../Components/Isian';
import LembarForm, { Bagian } from '../../Components/LembarForm';
import PageHeading from '../../Components/PageHeading';
import AppLayout from '../../Layouts/AppLayout';

export default function ConfirmPassword({ title = 'Confirm Password', action, forgotUrl }) {
    const { data, setData, post, processing, errors } = useForm({ password: '' });

    const submit = (e) => {
        e.preventDefault();
        post(action, { preserveScroll: true });
    };

    return (
        <AppLayout title={title}>
            <PageHeading title="Konfirmasi Kata Sandi" />
            <LembarForm judul={title} errors={errors} processing={processing} onSubmit={submit} simpan="Konfirmasi" menyimpan="Memeriksa…" ikonSimpan="check"
                kaki={forgotUrl && <a className="f3-tombol tipis" href={forgotUrl}>Lupa kata sandi?</a>}>
                <Bagian judul="Konfirmasi kata sandi" ket="Masukkan kata sandi Anda untuk melanjutkan." ikon="lock" urut={1} warna="merah">
                    <Isian name="password" label="Kata Sandi" tipe="password" lebar={6} autoComplete="current-password" value={data.password} onChange={(v) => setData('password', v)} />
                </Bagian>
            </LembarForm>
        </AppLayout>
    );
}
