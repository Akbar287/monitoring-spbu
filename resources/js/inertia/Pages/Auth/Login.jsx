import PageHead from '../../Components/PageHead';
import PageSurface from '../../Components/PageSurface';
import BrandMark from '../../Components/BrandMark';
import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import Station from '../../Components/Station';
import ThemeSwitch from '../../Components/ThemeSwitch';

export default function Login({ action, homeUrl }) {
    const { data, setData, post, processing, errors } = useForm({ username: '', password: '' });
    const [showPass, setShowPass] = useState(false);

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

                    <form onSubmit={submit}>
                        <div className="field">
                            <label htmlFor="username">Nama pengguna</label>
                            <div className={`input-icon ${errors.username ? 'has-error' : ''}`} key={`u-${errors.username || ''}`}>
                                <i className="fas fa-user lead-ico"></i>
                                <input
                                    id="username" autoComplete="username"
                                    type="text"
                                    value={data.username}
                                    placeholder="Masukkan nama pengguna"
                                    autoFocus
                                    onChange={(e) => setData('username', e.target.value)}
                                />
                            </div>
                            {errors.username && <span className="field-error">{errors.username}</span>}
                        </div>

                        <div className="field">
                            <label htmlFor="password">Kata sandi</label>
                            <div className={`input-icon ${errors.password ? 'has-error' : ''}`} key={`p-${errors.password || ''}`}>
                                <i className="fas fa-lock lead-ico"></i>
                                <input
                                    id="password"
                                    type={showPass ? 'text' : 'password'}
                                    value={data.password}
                                    placeholder="Masukkan kata sandi"
                                    autoComplete="current-password"
                                    onChange={(e) => setData('password', e.target.value)}
                                />
                                <button type="button" className="toggle-pass" aria-label={showPass ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"} onClick={() => setShowPass(!showPass)}>
                                    <i className={`fas ${showPass ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                                </button>
                            </div>
                            {errors.password && <span className="field-error">{errors.password}</span>}
                        </div>

                        <button type="submit" className="btn-submit" disabled={processing}>
                            {processing ? (
                                <>
                                    <i className="fas fa-circle-notch fa-spin"></i> Memproses...
                                </>
                            ) : (
                                <>
                                    Masuk <i className="fas fa-arrow-right" />
                                </>
                            )}
                        </button>
                    </form>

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
