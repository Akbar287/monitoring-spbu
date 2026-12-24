import PageHead from '../../Components/PageHead';
import PageSurface from '../../Components/PageSurface';
import BrandMark from '../../Components/BrandMark';
import { useForm } from '@inertiajs/react';
import Isian, { GalatForm } from '../../Components/Isian';
import { TombolSimpan } from '../../Components/LembarForm';
import Station from '../../Components/Station';
import ThemeSwitch from '../../Components/ThemeSwitch';

export default function Login({ action, homeUrl }) {
    const { data, setData, post, processing, errors } = useForm({ username: '', password: '' });

    const submit = (e) => {
        e.preventDefault();
        post(action);
    };

    return (
        <PageSurface className="auth-wrap">
            <PageHead />
            <div className="auth-tools"><ThemeSwitch /></div>
            <div className="auth-card">
                <div className="auth-brand sky-panel">
                    <a href={homeUrl} className="station-brand">
                        <BrandMark /> SPBU
                    </a>
                    <h2>Monitoring SPBU</h2>
                    <p>Pantau stok, penjualan, dan pengiriman BBM dalam satu tempat.</p>
                    <Station />
                </div>

                <div className="auth-form">
                    <h1>Selamat datang</h1>
                    <p className="sub">Masuk ke akun Anda untuk melanjutkan.</p>

                    <GalatForm.Provider value={errors}>
                        <form className="f3-masuk" onSubmit={submit} aria-busy={processing}>
                            <Isian name="username" label="Nama pengguna" lebar={6} autoComplete="username" placeholder="Masukkan nama pengguna" autoFocus
                                value={data.username} onChange={(v) => setData('username', v)} />
                            <Isian name="password" label="Kata sandi" tipe="password" lebar={6} autoComplete="current-password" placeholder="Masukkan kata sandi"
                                value={data.password} onChange={(v) => setData('password', v)} />
                            <TombolSimpan processing={processing} label="Masuk" menyimpan="Memproses…" ikon="sign-in-alt" />
                        </form>
                    </GalatForm.Provider>

                    <div className="back-link">
                        <a href={homeUrl}>
                            <i className="fas fa-arrow-left"></i> Kembali ke beranda
                        </a>
                    </div>
                    <div className="auth-foot">&copy; Monitoring SPBU {new Date().getFullYear()}</div>
                </div>
            </div>
        </PageSurface>
    );
}
