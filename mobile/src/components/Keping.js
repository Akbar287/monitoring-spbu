import { Animated, Pressable, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { usePegas } from './Gerak';
import { ditekan, spacing, useTema, buatGaya } from '../theme';

/** Satu keping pilihan timbul. Warna penuhnya memudar masuk saat aktif. */
export default function Keping({ label, aktif, onPress, mati, warna = 'indigo', jenis = 'radio', rata }) {
    const { aksen, styles } = useTema(gaya);
    const a = aksen[warna] || aksen.indigo;
    const isi = usePegas(aktif ? 1 : 0, { damping: 12, stiffness: 280 });
    return (
        <Pressable onPress={onPress} disabled={mati} accessibilityRole={jenis} accessibilityLabel={label}
            accessibilityState={{ checked: !!aktif, disabled: !!mati }}
            style={({ pressed }) => [styles.keping, rata && styles.rata, { borderColor: a.garis + '4D', borderBottomColor: aktif ? a.dasar : a.garis + '73' },
                pressed && ditekan, mati && styles.mati]}>
            <Animated.View pointerEvents="none" style={[styles.penuh, { opacity: isi }]}>
                <LinearGradient colors={a.gradien} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={styles.warna} />
            </Animated.View>
            {aktif && <Animated.View style={{ transform: [{ scale: isi }] }}><Ionicons name="checkmark-circle" size={17} color="#fff" /></Animated.View>}
            <Text style={[styles.teks, aktif && styles.teksAktif]} numberOfLines={rata ? 1 : undefined}>{label}</Text>
        </Pressable>
    );
}

/** Baris keping; `rata` membagi lebar sama besar. */
export function BarisKeping({ rata, children }) {
    const { styles } = useTema(gaya);
    return <View style={[styles.baris, !rata && styles.turun]}>{children}</View>;
}

const gaya = buatGaya(({ colors }) => ({
    baris: { flexDirection: 'row', gap: spacing.sm },
    turun: { flexWrap: 'wrap' },
    keping: {
        minHeight: 46, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5,
        paddingHorizontal: spacing.lg, borderRadius: 17, borderWidth: 1.5, borderBottomWidth: 4, backgroundColor: colors.surface,
    },
    rata: { flex: 1, minHeight: 58, paddingHorizontal: spacing.xs },
    penuh: { position: 'absolute', left: -1.5, right: -1.5, top: -1.5, bottom: 0 },
    warna: { flex: 1, borderRadius: 16, borderWidth: 1, borderColor: '#FFFFFF2E', borderTopColor: '#FFFFFF80' },
    mati: { opacity: 0.62 },
    teks: { flexShrink: 1, fontSize: 14, fontWeight: '700', color: colors.text },
    teksAktif: { color: '#fff', fontWeight: '800' },
}));
