import { Pressable, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { buatGaya, ditekan, radius, spacing, useTema } from '../theme';

const pilihan = [
    ['light', 'Terang', 'sunny'],
    ['dark', 'Gelap', 'moon'],
    ['system', 'Sistem', 'phone-portrait-outline'],
];

export default function PilihanTema() {
    const { colors, styles, mode, pilihTema, menyimpan } = useTema(gaya);

    return (
        <View accessibilityRole="radiogroup" accessibilityLabel="Tema aplikasi" style={styles.baris}>
            {pilihan.map(([key, label, ikon]) => {
                const aktif = key === mode;
                const color = aktif ? colors.atasGradien : colors.textMuted;
                return (
                    <Pressable key={key} accessibilityRole="radio" accessibilityLabel={label}
                        accessibilityState={{ checked: aktif, disabled: menyimpan }}
                        disabled={menyimpan} onPress={() => pilihTema(key)}
                        style={({ pressed }) => [styles.opsi, aktif && styles.aktif, pressed && ditekan]}>
                        <Ionicons name={ikon} size={16} color={color} />
                        <Text style={[styles.label, { color }]}>{label}</Text>
                    </Pressable>
                );
            })}
        </View>
    );
}

const gaya = buatGaya(({ colors }) => ({
    baris: {
        flexDirection: 'row', gap: 2, borderRadius: radius.md, backgroundColor: colors.input,
        borderWidth: 1, borderColor: colors.border, padding: spacing.xs,
    },
    opsi: {
        flex: 1, minHeight: 44, borderRadius: radius.sm, flexWrap: 'wrap', flexDirection: 'row',
        alignItems: 'center', alignContent: 'center', justifyContent: 'center', gap: spacing.xs, paddingVertical: spacing.xs,
    },
    label: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
    aktif: { backgroundColor: colors.terpilih, boxShadow: '0px 2px 0px #3024AB' },
}));
