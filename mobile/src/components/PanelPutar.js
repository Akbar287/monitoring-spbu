import { Platform, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Button } from './ui';
import { Muncul } from './Gerak';
import { spacing, useTema, buatGaya } from '../theme';

/** Roda pemilih tanggal/jam di iOS tampil di dalam form; Android membuka dialognya sendiri. */
export default function PanelPutar({ onSelesai, children }) {
    const { styles } = useTema(gaya);
    if (Platform.OS !== 'ios') return children;
    return (
        <Muncul style={styles.panel}>
            {children}
            <Button label="Selesai" ikon="checkmark" onPress={onSelesai} />
        </Muncul>
    );
}

/** Nilai terpilih di dalam kotak isian, dengan penanda kecil di ujung kanan. */
export function TeksNilai({ children, kosong, ikon }) {
    const { colors, styles } = useTema(gaya);
    return (
        <View style={styles.baris}>
            <Text style={children ? styles.nilai : styles.kosong} numberOfLines={2}>{children || kosong}</Text>
            <Ionicons name={ikon} size={19} color={colors.textMuted} />
        </View>
    );
}

const gaya = buatGaya(({ colors }) => ({
    panel: {
        marginTop: spacing.sm, padding: spacing.md, gap: spacing.sm, borderRadius: 19, borderWidth: 1, borderBottomWidth: 4,
        borderColor: colors.border, backgroundColor: colors.surface,
    },
    baris: { flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    nilai: { flex: 1, fontSize: 16, lineHeight: 21, fontWeight: '600', color: colors.text },
    kosong: { flex: 1, fontSize: 16, lineHeight: 21, color: colors.textMuted },
}));
