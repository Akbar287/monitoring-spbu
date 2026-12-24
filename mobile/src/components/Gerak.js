import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated } from 'react-native';

/**
 * Gerakan antarmuka. Semuanya sekali jalan, hanya menyentuh transform dan
 * opacity (berjalan di native), dan langsung ke posisi akhir bila pengguna
 * mengaktifkan "kurangi gerakan" di perangkatnya.
 */
let redup = false;
AccessibilityInfo.isReduceMotionEnabled().then(v => { redup = v; }).catch(() => {});
AccessibilityInfo.addEventListener('reduceMotionChanged', v => { redup = v; });

/** Nilai yang memegas menuju `tujuan` setiap kali `tujuan` berubah. */
export function usePegas(tujuan, { awal = tujuan, tunda = 0, damping = 15, stiffness = 210 } = {}) {
    const nilai = useRef(new Animated.Value(awal)).current;
    useEffect(() => {
        if (redup) { nilai.setValue(tujuan); return undefined; }
        const gerak = Animated.spring(nilai, {
            toValue: tujuan, delay: tunda, damping, stiffness, mass: 0.8, useNativeDriver: true,
        });
        gerak.start();
        return () => gerak.stop();
    }, [nilai, tujuan, tunda, damping, stiffness]);
    return nilai;
}

/** Bergeser kiri-kanan sebentar setiap kali `pemicu` terisi. */
export function useGetar(pemicu) {
    const nilai = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        if (!pemicu || redup) return undefined;
        const gerak = Animated.sequence([9, -7, 5, -3, 0].map(toValue => (
            Animated.timing(nilai, { toValue, duration: 55, useNativeDriver: true })
        )));
        gerak.start();
        return () => { gerak.stop(); nilai.setValue(0); };
    }, [nilai, pemicu]);
    return nilai;
}

/** Sapuan 0 → 1 sekali jalan setiap kali `pemicu` menjadi benar. */
export function useSapuan(pemicu) {
    const nilai = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        if (!pemicu || redup) return undefined;
        nilai.setValue(0);
        const gerak = Animated.timing(nilai, { toValue: 1, duration: 850, delay: 120, useNativeDriver: true });
        gerak.start();
        return () => gerak.stop();
    }, [nilai, pemicu]);
    return nilai;
}

/** Isi yang rebah ke belakang lalu berdiri saat pertama tampil. `urutan` memberi jeda berantai. */
export function Muncul({ urutan = 0, style, children }) {
    const nilai = usePegas(1, { awal: 0, tunda: Math.min(urutan, 5) * 55, damping: 16, stiffness: 150 });
    return (
        <Animated.View style={[style, {
            opacity: nilai.interpolate({ inputRange: [0, 0.6], outputRange: [0, 1], extrapolate: 'clamp' }),
            transform: [
                { perspective: 900 },
                { translateY: nilai.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) },
                { rotateX: nilai.interpolate({ inputRange: [0, 1], outputRange: ['-16deg', '0deg'] }) },
            ],
        }]}>
            {children}
        </Animated.View>
    );
}
