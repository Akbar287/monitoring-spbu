import { Animated, Pressable, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { IkonTimbul } from './Dimensi';
import { usePegas } from './Gerak';
import { ikonIsian } from '../utils/ikonIsian';
import { ditekan, spacing, useTema, buatGaya } from '../theme';

/** Rel dan kenop saja; penekanan ditangani pemakainya. */
function Rel({ value, warna }) {
    const { aksen, colors, styles } = useTema(gaya);
    const a = aksen[warna] || aksen.hijau;
    const geser = usePegas(value ? 1 : 0, { damping: 14, stiffness: 260 });
    return (
        <View style={[styles.rel, { backgroundColor: colors.border }]}>
            <Animated.View style={[styles.penuh, { opacity: geser }]}>
                <LinearGradient colors={a.gradien} style={styles.warna} />
            </Animated.View>
            <Animated.View style={[styles.kenop, { transform: [
                { translateX: geser.interpolate({ inputRange: [0, 1], outputRange: [0, 25] }) },
                { rotate: geser.interpolate({ inputRange: [0, 1], outputRange: ['-90deg', '0deg'] }) },
            ] }]}>
                <Ionicons name={value ? 'checkmark' : 'close'} size={16} color={value ? a.dasar : '#5E7099'} />
            </Animated.View>
        </View>
    );
}

/** Saklar timbul pengganti Switch bawaan. */
export default function Saklar({ value, onValueChange, disabled, warna = 'hijau', accessibilityLabel }) {
    const { styles } = useTema(gaya);
    return (
        <Pressable onPress={() => onValueChange(!value)} disabled={disabled} hitSlop={8} accessibilityRole="switch"
            accessibilityLabel={accessibilityLabel} accessibilityState={{ checked: !!value, disabled: !!disabled }}
            style={({ pressed }) => [pressed && ditekan, disabled && styles.mati]}>
            <Rel value={!!value} warna={warna} />
        </Pressable>
    );
}

/** Isian ya/tidak satu baris penuh; seluruh barisnya bisa ditekan. */
export function SaklarField({ label, hint, value, onChange, disabled }) {
    const { typography, aksen, styles } = useTema(gaya);
    const { ikon, warna } = ikonIsian(label);
    const a = aksen[value ? warna : 'abu'];
    return (
        <Pressable onPress={() => onChange(!value)} disabled={disabled} accessibilityRole="switch" accessibilityLabel={label}
            accessibilityHint={hint} accessibilityState={{ checked: !!value, disabled: !!disabled }}
            style={({ pressed }) => [styles.baris, { borderColor: a.garis + '4D', borderBottomColor: a.garis + '7A' }, pressed && ditekan, disabled && styles.mati]}>
            <IkonTimbul nama={ikon} warna={value ? warna : 'abu'} ukuran={36} />
            <View style={styles.teks}>
                <Text style={styles.label}>{label}</Text>
                {!!hint && <Text style={typography.caption}>{hint}</Text>}
            </View>
            <Rel value={!!value} warna={warna} />
        </Pressable>
    );
}

const gaya = buatGaya(({ colors }) => ({
    rel: { width: 58, height: 33, borderRadius: 17, padding: 3, justifyContent: 'center' },
    penuh: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 },
    warna: { flex: 1, borderRadius: 17, borderWidth: 1, borderColor: '#FFFFFF33' },
    kenop: {
        width: 27, height: 27, borderRadius: 14, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center',
        boxShadow: '0px 2px 4px #0B0B2A55',
    },
    mati: { opacity: 0.6 },
    baris: {
        minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: 7, paddingLeft: 9, paddingRight: spacing.md,
        borderRadius: 19, borderWidth: 1.5, borderBottomWidth: 4, backgroundColor: colors.surface,
    },
    teks: { flex: 1, gap: 1 },
    label: { fontSize: 15, fontWeight: '700', color: colors.text },
}));
