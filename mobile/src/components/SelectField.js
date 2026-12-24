import { useMemo, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTata } from './Tata';
import { radius, spacing, useTema, buatGaya } from '../theme';
import { rapikanTeks } from '../utils/angka';

/**
 * Pemilih nilai berbentuk modal berisi daftar yang bisa dicari.
 * Dipakai menggantikan <Picker> agar tidak menambah dependensi native dan
 * tetap nyaman untuk daftar panjang (mis. jabatan, produk). Di tablet modal
 * tampil sebagai dialog di tengah layar, bukan memenuhi layar.
 */
export default function SelectField({ label, value, options = [], onChange, placeholder = '— Pilih —', error, hint, disabled }) {
    const { colors, typography, styles } = useTema(gaya);
    const { tablet } = useTata();
    const [buka, setBuka] = useState(false);
    const [cari, setCari] = useState('');

    const terpilih = options.find((o) => String(o.value) === String(value));

    const hasil = useMemo(() => {
        const q = cari.trim().toLowerCase();
        if (!q) return options;
        return options.filter((o) => String(o.label).toLowerCase().includes(q));
    }, [cari, options]);

    return (
        <View style={styles.field}>
            {!!label && <Text style={styles.label}>{label}</Text>}

            <Pressable
                onPress={() => !disabled && setBuka(true)}
                style={[styles.kotak, !!error && styles.kotakError, disabled && styles.kotakMati]}
            >
                <Text style={terpilih ? styles.nilai : styles.placeholder} numberOfLines={1}>
                    {rapikanTeks(terpilih?.label) || placeholder}
                </Text>
                <Text style={styles.panah}>▾</Text>
            </Pressable>

            {!!error && <Text style={styles.error}>{error}</Text>}
            {!!hint && !error && <Text style={typography.caption}>{hint}</Text>}

            <Modal visible={buka} animationType={tablet ? 'fade' : 'slide'} transparent={tablet}
                supportedOrientations={tablet ? SEMUA_ARAH : undefined} onRequestClose={() => setBuka(false)}>
                <Bingkai tablet={tablet} onTutup={() => setBuka(false)}>
                    <View style={styles.modalHeader}>
                        <Text style={typography.heading}>{label || 'Pilih'}</Text>
                        <Pressable onPress={() => setBuka(false)} hitSlop={12}>
                            <Text style={styles.tutup}>Tutup</Text>
                        </Pressable>
                    </View>

                    {options.length > 8 && (
                        <TextInput
                            value={cari}
                            onChangeText={setCari}
                            placeholder="Cari…"
                            placeholderTextColor={colors.textMuted}
                            style={styles.cari}
                        />
                    )}

                    <FlatList
                        data={hasil}
                        keyExtractor={(o) => String(o.value)}
                        contentContainerStyle={styles.list}
                        ListEmptyComponent={
                            <Text style={[typography.muted, styles.kosong]}>
                                {options.length === 0 ? 'Belum ada pilihan tersedia.' : 'Tidak ada yang cocok.'}
                            </Text>
                        }
                        renderItem={({ item }) => {
                            const aktif = String(item.value) === String(value);
                            return (
                                <Pressable
                                    onPress={() => { onChange(item.value); setBuka(false); setCari(''); }}
                                    style={[styles.baris, aktif && styles.barisAktif]}
                                >
                                    <Text style={[styles.barisTeks, aktif && styles.barisTeksAktif]}>{rapikanTeks(item.label)}</Text>
                                    {aktif && <Text style={styles.centang}>✓</Text>}
                                </Pressable>
                            );
                        }}
                    />
                </Bingkai>
            </Modal>
        </View>
    );
}

// Bawaan Modal di iOS hanya potret; iPad yang direbahkan butuh semuanya.
const SEMUA_ARAH = ['portrait', 'portrait-upside-down', 'landscape-left', 'landscape-right'];

function Bingkai({ tablet, onTutup, children }) {
    const { styles } = useTema(gaya);
    if (!tablet) return <SafeAreaView style={styles.modal}>{children}</SafeAreaView>;

    return (
        <KeyboardAvoidingView style={styles.tirai} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <Pressable style={StyleSheet.absoluteFill} onPress={onTutup} accessibilityRole="button" accessibilityLabel="Tutup" />
            <View style={styles.dialog} accessibilityViewIsModal>{children}</View>
        </KeyboardAvoidingView>
    );
}

const gaya = buatGaya(({ colors }) => ({
    field: { gap: spacing.xs },
    label: { fontSize: 13, fontWeight: '600', color: colors.text },
    kotak: {
        minHeight: 46,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        paddingHorizontal: spacing.md,
        backgroundColor: colors.surface,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.sm,
    },
    kotakError: { borderColor: colors.danger },
    kotakMati: { opacity: 0.6 },
    nilai: { flex: 1, fontSize: 15, color: colors.text },
    placeholder: { flex: 1, fontSize: 15, color: colors.textMuted },
    panah: { color: colors.textMuted, fontSize: 14 },
    error: { fontSize: 12, color: colors.danger },

    modal: { flex: 1, backgroundColor: colors.background },
    tirai: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xxl, backgroundColor: '#0B0B2A99' },
    dialog: {
        width: '100%', maxWidth: 520, maxHeight: '80%', borderRadius: radius.xl, overflow: 'hidden',
        backgroundColor: colors.background,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: spacing.lg,
    },
    tutup: { color: colors.primary, fontWeight: '600' },
    cari: {
        marginHorizontal: spacing.lg,
        marginBottom: spacing.sm,
        minHeight: 44,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        paddingHorizontal: spacing.md,
        backgroundColor: colors.surface,
        color: colors.text,
    },
    list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.sm },
    baris: {
        padding: spacing.md,
        borderRadius: radius.md,
        borderWidth: 1,
        borderColor: colors.border,
        backgroundColor: colors.surface,
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    barisAktif: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
    barisTeks: { fontSize: 15, color: colors.text, flex: 1 },
    barisTeksAktif: { fontWeight: '700', color: colors.primaryDark },
    centang: { color: colors.primary, fontWeight: '800' },
    kosong: { textAlign: 'center', paddingVertical: spacing.xl },
}));
