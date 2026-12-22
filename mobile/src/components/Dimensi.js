import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Image, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTema } from '../theme';

const gambar = {
    stasiun: require('../../assets/stasiun.png'),
    mobil: require('../../assets/tangki-mobil.png'),
    tangki: require('../../assets/tangki.png'),
};

// Gerakan singkat saat ilustrasi masuk. Tidak ada loop saat layar di latar.
export function Miniatur({ jenis, style }) {
    const posisi = useRef(new Animated.Value(0)).current;
    useEffect(() => {
        let aktif = true;
        const animasi = Animated.spring(posisi, {
            toValue: 0, damping: 9, stiffness: 110, mass: 0.8, useNativeDriver: true,
        });
        AccessibilityInfo.isReduceMotionEnabled().then(redup => {
            if (!aktif || redup) return;
            posisi.setValue(12);
            animasi.start();
        }).catch(() => {});
        return () => { aktif = false; animasi.stop(); };
    }, [posisi]);

    return (
        <View pointerEvents="none" style={[styles.ilustrasi, style]}>
            <View style={styles.bayang} />
            <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateY: posisi }] }]}>
                <Image accessible={false} source={gambar[jenis]} style={styles.gambar} resizeMode="contain" />
            </Animated.View>
        </View>
    );
}

export function IkonTimbul({ nama, warna = 'indigo', ukuran = 44 }) {
    const { aksen } = useTema();
    const a = aksen[warna] || aksen.indigo;
    const r = Math.round(ukuran * 0.34);
    return (
        <LinearGradient
            colors={[a.kilau, a.solid, a.dasar]} locations={[0, 0.6, 1]}
            start={{ x: 0.25, y: 0 }} end={{ x: 0.78, y: 1 }}
            style={[styles.ikon, { width: ukuran, height: ukuran, borderRadius: r,
                boxShadow: '0px 2px 0px ' + a.dasar + ', 0px 5px 7px ' + a.solid + '38' }]}
        >
            <View style={[styles.sorot, { borderRadius: r }]} />
            <Ionicons name={nama} color="#fff" size={Math.round(ukuran * 0.56)} />
        </LinearGradient>
    );
}

// Kontur ringan ditempatkan di balik konten banner dan header.
export function Langit() {
    return (
        <View pointerEvents="none" style={styles.langit}>
            <View style={styles.orbit} />
            <View style={styles.orbitKecil} />
            <View style={styles.pantulan} />
        </View>
    );
}

const styles = StyleSheet.create({
    ilustrasi: { aspectRatio: 4 / 3, width: '46%', maxWidth: 280 },
    gambar: { width: '100%', height: '100%' },
    bayang: { position: 'absolute', bottom: '4%', left: '16%', width: '68%', height: '11%',
        borderRadius: '50%', backgroundColor: '#17145F40', boxShadow: '0px 1px 10px #17145F44' },
    ikon: { justifyContent: 'center', alignItems: 'center' },
    sorot: { ...StyleSheet.absoluteFill, borderWidth: 1, borderColor: '#FFFFFF36', borderTopColor: '#FFFFFF99' },
    langit: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
    orbit: { position: 'absolute', right: -62, top: -96, width: 252, height: 252, borderRadius: 126,
        backgroundColor: '#FFFFFF0D', borderWidth: 1, borderColor: '#FFFFFF26' },
    orbitKecil: { position: 'absolute', right: -28, top: -61, width: 182, height: 182, borderRadius: 91,
        backgroundColor: '#FFFFFF0C', borderWidth: 1, borderColor: '#FFFFFF25' },
    pantulan: { position: 'absolute', left: -32, top: '77%', width: 270, height: 144, borderRadius: 95,
        backgroundColor: '#FFFFFF0D', transform: [{ rotate: '12deg' }] },
});
