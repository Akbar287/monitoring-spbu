import { useState } from 'react';
import { Halaman, Field, Notice } from '../components/ui';
import { BagianForm, KakiForm } from '../components/Form';
import { Profil } from '../api/endpoints';
import { setToken } from '../api/client';

export default function GantiPasswordScreen({ navigation }) {
    const [form, setForm] = useState({ lama: '', baru: '', konfirmasi: '' });
    const [proses, setProses] = useState(false);
    const [error, setError] = useState(null);

    const ubah = (key) => (nilai) => setForm((f) => ({ ...f, [key]: nilai }));

    const kirim = async () => {
        if (proses) return;
        setError(null);

        if (form.baru !== form.konfirmasi) {
            setError({ message: 'Konfirmasi password tidak sama.' });
            return;
        }

        setProses(true);
        try {
            const hasil = await Profil.gantiPassword({
                password_lama: form.lama,
                password: form.baru,
                password_confirmation: form.konfirmasi,
            });
            // server mencabut semua token lama dan menerbitkan yang baru untuk
            // perangkat ini — simpan agar sesi tidak putus
            if (hasil?.token) await setToken(hasil.token);
            navigation.goBack();
        } catch (e) {
            setError(e);
        } finally {
            setProses(false);
        }
    };

    return (
        <Halaman judul="Ganti Password" warna="biru" keyboard
            form={{ ikon: ['lock-closed', 'key', 'shield-checkmark'], pesan: 'Jaga akun Anda dengan password baru yang kuat.' }}>
            <BagianForm nomor={1} judul="Password sekarang" ikon="key" warna="oranye">
                <Field label="Password lama *" value={form.lama} onChangeText={ubah('lama')} secureTextEntry autoCapitalize="none"
                    editable={!proses} error={error?.fieldError?.('password_lama')} />
            </BagianForm>
            <BagianForm nomor={2} judul="Password baru" ikon="lock-closed" warna="biru">
                <Field label="Password baru *" value={form.baru} onChangeText={ubah('baru')} secureTextEntry autoCapitalize="none"
                    hint="Minimal 8 karakter." editable={!proses} error={error?.fieldError?.('password')} />
                <Field label="Ulangi password baru *" value={form.konfirmasi} onChangeText={ubah('konfirmasi')} secureTextEntry
                    autoCapitalize="none" editable={!proses} />
            </BagianForm>

            <Notice tone="warning">Setelah password diubah, sesi di perangkat lain akan dikeluarkan.</Notice>
            <KakiForm error={error?.message} label="Simpan password" ikon="shield-checkmark" warna="biru" loading={proses} onPress={kirim} />
        </Halaman>
    );
}
