import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { Alert, Appearance, StyleSheet, useColorScheme } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { palet, temaAktif } from './palet';

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };
export const radius = { sm: 10, md: 15, lg: 21, xl: 28, pill: 999 };
export const ditekan = { transform: [{ translateY: 2 }, { scale: 0.98 }], opacity: 0.94 };

const KUNCI = 'spbu.ui.theme';
const Tema = createContext(null);

function terapkan(mode) {
    // Samakan dialog tanggal, keyboard, dan tampilan native dengan pilihan aplikasi.
    Appearance.setColorScheme(mode === 'system' ? 'unspecified' : mode);
}

export function TemaProvider({ children }) {
    const sistem = useColorScheme();
    const [mode, setMode] = useState(null);
    const [menyimpan, setMenyimpan] = useState(false);

    useEffect(() => {
        let aktif = true;
        SecureStore.getItemAsync(KUNCI).catch(() => null).then(nilai => {
            if (!aktif) return;
            const pilihan = nilai === 'dark' || nilai === 'light' ? nilai : 'system';
            terapkan(pilihan);
            setMode(pilihan);
        });
        return () => { aktif = false; };
    }, []);

    const pilihTema = useCallback(async pilihan => {
        if (menyimpan || pilihan === mode) return;
        terapkan(pilihan);
        setMode(pilihan);
        setMenyimpan(true);
        try {
            await SecureStore.setItemAsync(KUNCI, pilihan);
        } catch {
            Alert.alert('Tema belum tersimpan', 'Pilihan ini berlaku sampai aplikasi ditutup.');
        } finally {
            setMenyimpan(false);
        }
    }, [mode, menyimpan]);

    const skema = temaAktif(mode, sistem);
    const nilai = useMemo(() => ({ ...palet[skema], skema, mode, pilihTema, menyimpan }),
        [skema, mode, pilihTema, menyimpan]);

    if (!mode) return null;
    return <Tema.Provider value={nilai}>{children}</Tema.Provider>;
}

// Susun sekali per modul agar pergantian tema tidak perlu memasang ulang layar.
export function buatGaya(susun) {
    return {
        light: StyleSheet.create(susun(palet.light)),
        dark: StyleSheet.create(susun(palet.dark)),
    };
}

export function useTema(gaya) {
    const tema = useContext(Tema);
    return gaya ? { ...tema, styles: gaya[tema.skema] } : tema;
}
