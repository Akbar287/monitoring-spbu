import { useCallback, useRef, useState } from 'react';
import { Alert } from 'react-native';

export function useProses() {
    const [sibuk, setSibuk] = useState(false);
    const kunci = useRef(false);
    const jalankan = useCallback(async tugas => {
        if (kunci.current) return;
        kunci.current = true;
        setSibuk(true);
        try {
            await tugas();
        } catch (e) {
            Alert.alert('Belum berhasil', Object.values(e.errors || {}).flat()[0] || e.message || 'Coba lagi.');
        } finally {
            kunci.current = false;
            setSibuk(false);
        }
    }, []);
    const pastikan = (judul, tugas) => Alert.alert(judul, '', [
        { text: 'Batal', style: 'cancel' }, { text: 'Lanjutkan', onPress: () => jalankan(tugas) },
    ]);
    return { sibuk, jalankan, pastikan };
}
