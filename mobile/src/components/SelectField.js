import { useEffect, useMemo, useState } from 'react';
import { Animated, FlatList, KeyboardAvoidingView, Modal, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { IkonTimbul, Langit } from './Dimensi';
import { usePegas } from './Gerak';
import { KotakIsian, WadahIsian } from './Isian';
import Keping, { BarisKeping } from './Keping';
import { TeksNilai } from './PanelPutar';
import { useTata } from './Tata';
import { ditekan, radius, spacing, useTema, buatGaya } from '../theme';
import { rapikanTeks } from '../utils/angka';
import { ikonIsian, pecahLabel } from '../utils/ikonIsian';

/**
 * Pemilih nilai berbentuk lembar berisi daftar yang bisa dicari.
 * Dipakai menggantikan <Picker> agar tidak menambah dependensi native dan
 * tetap nyaman untuk daftar panjang (mis. jabatan, produk). Di ponsel lembar
 * naik dari bawah; di tablet tampil sebagai dialog di tengah layar.
 *
 * `cepat` menampilkan 2–4 pilihan pendek (mis. shift) langsung sebagai keping,
 * tanpa membuka lembar.
 */
export default function SelectField({ label, value, options = [], onChange, placeholder = 'Pilih', error, hint, disabled, ikon, warna, cepat }) {
    const [buka, setBuka] = useState(false);
    const terpilih = options.find((o) => String(o.value) === String(value));
    const teks = rapikanTeks(terpilih?.label);
    const tampilan = { ikon: ikon || ikonIsian(label).ikon, warna: warna || ikonIsian(label).warna };

    // label terpanjang harus muat di ponsel sempit
    const terpanjang = Math.max(...options.map((o) => String(o.label).length));
    if (cepat && options.length > 1 && options.length <= 4 && terpanjang * options.length <= 24) {
        return (
            <WadahIsian label={label} terisi={!!terpilih} error={error} hint={hint}>
                <BarisKeping rata>
                    {options.map((o) => (
                        <Keping key={String(o.value)} rata label={rapikanTeks(o.label)} warna={tampilan.warna} mati={disabled}
                            aktif={o === terpilih} onPress={() => onChange(o.value)} />
                    ))}
                </BarisKeping>
            </WadahIsian>
        );
    }

    return (
        <>
            <KotakIsian label={label} {...tampilan} terisi={!!terpilih} error={error} hint={hint} fokus={buka} mati={disabled}
                onPress={() => setBuka(true)} nilaiBaca={teks || 'Belum dipilih'}>
                <TeksNilai kosong={placeholder} ikon="chevron-down">{teks}</TeksNilai>
            </KotakIsian>
            {buka && <Lembar judul={pecahLabel(label).teks || 'Pilih'} {...tampilan} value={value} options={options}
                onPilih={onChange} onTutup={() => setBuka(false)} />}
        </>
    );
}

// Bawaan Modal di iOS hanya potret; iPad yang direbahkan butuh semuanya.
const SEMUA_ARAH = ['portrait', 'portrait-upside-down', 'landscape-left', 'landscape-right'];

function Lembar({ judul, ikon, warna, value, options, onPilih, onTutup }) {
    const { colors, aksen, typography, styles } = useTema(gaya);
    const { tablet } = useTata();
    const { height } = useWindowDimensions();
    const insets = useSafeAreaInsets();
    const [cari, setCari] = useState('');
    const [tampil, setTampil] = useState(true);
    const a = aksen[warna] || aksen.indigo;
    const maju = usePegas(tampil ? 1 : 0, { awal: 0, damping: tampil ? 19 : 26, stiffness: tampil ? 190 : 320 });
    const bisaCari = options.length > 8;

    // lembar turun dulu, baru modal dilepas
    useEffect(() => {
        if (tampil) return undefined;
        const jeda = setTimeout(onTutup, 170);
        return () => clearTimeout(jeda);
    }, [tampil, onTutup]);
    const tutup = () => setTampil(false);

    const hasil = useMemo(() => {
        const q = cari.trim().toLowerCase();
        return q ? options.filter((o) => String(o.label).toLowerCase().includes(q)) : options;
    }, [cari, options]);

    const gerak = tablet
        ? [{ perspective: 900 }, { scale: maju.interpolate({ inputRange: [0, 1], outputRange: [0.88, 1] }) },
            { rotateX: maju.interpolate({ inputRange: [0, 1], outputRange: ['12deg', '0deg'] }) }]
        : [{ translateY: maju.interpolate({ inputRange: [0, 1], outputRange: [height * 0.7, 0], extrapolateRight: 'clamp' }) }];

    return (
        <Modal visible transparent animationType="none" statusBarTranslucent navigationBarTranslucent
            supportedOrientations={tablet ? SEMUA_ARAH : undefined} onRequestClose={tutup}>
            <KeyboardAvoidingView style={[styles.tirai, tablet ? styles.tiraiTengah : { paddingTop: insets.top + spacing.xl }]}
                behavior={tablet ? 'padding' : undefined}>
                <Animated.View style={[StyleSheet.absoluteFill, styles.gelap, { opacity: maju.interpolate({ inputRange: [0, 1], outputRange: [0, 1], extrapolate: 'clamp' }) }]}>
                    <Pressable style={styles.isi} onPress={tutup} accessibilityRole="button" accessibilityLabel="Tutup pilihan" />
                </Animated.View>

                {/* daftar yang bisa dicari tingginya tetap, agar tidak melompat dan hasilnya tidak tertutup keyboard */}
                <Animated.View accessibilityViewIsModal style={[styles.lembar, tablet ? styles.dialog : styles.ponsel, bisaCari && !tablet && styles.isi,
                    { transform: gerak }, tablet && { opacity: maju.interpolate({ inputRange: [0, 0.7], outputRange: [0, 1], extrapolate: 'clamp' }) }]}>
                    <LinearGradient colors={a.gradien} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.kepala}>
                        <Langit />
                        {!tablet && <View style={styles.pegangan} />}
                        <View style={styles.barisKepala}>
                            <View style={styles.bingkaiIkon}><IkonTimbul nama={ikon} warna={warna} ukuran={42} /></View>
                            <View style={styles.isi}>
                                <Text style={styles.judul}>{judul}</Text>
                                <Text style={styles.jumlah}>{options.length} pilihan</Text>
                            </View>
                            <Pressable onPress={tutup} hitSlop={10} accessibilityRole="button" accessibilityLabel="Tutup"
                                style={({ pressed }) => [styles.tutup, pressed && ditekan]}>
                                <Ionicons name="close" size={22} color="#fff" />
                            </Pressable>
                        </View>
                        {bisaCari && (
                            <View style={styles.cari}>
                                <Ionicons name="search" size={19} color={a.teks} />
                                <TextInput value={cari} onChangeText={setCari} placeholder="Cari…" accessibilityLabel="Cari pilihan"
                                    placeholderTextColor={colors.textMuted} autoCorrect={false} style={styles.teksCari} />
                            </View>
                        )}
                    </LinearGradient>

                    <FlatList
                        data={hasil}
                        style={styles.gulir}
                        keyExtractor={(o) => String(o.value)}
                        keyboardShouldPersistTaps="handled"
                        contentContainerStyle={[styles.list, { paddingBottom: spacing.xl + (tablet ? 0 : insets.bottom) }]}
                        ListEmptyComponent={
                            <View style={styles.kosong}>
                                <IkonTimbul nama="search" warna="abu" ukuran={46} />
                                <Text style={typography.muted}>
                                    {options.length === 0 ? 'Belum ada pilihan tersedia.' : 'Tidak ada yang cocok.'}
                                </Text>
                            </View>
                        }
                        renderItem={({ item }) => {
                            const aktif = String(item.value) === String(value);
                            return (
                                <Pressable
                                    onPress={() => { onPilih(item.value); tutup(); }}
                                    accessibilityRole="radio" accessibilityState={{ checked: aktif }}
                                    style={({ pressed }) => [styles.baris, aktif && { borderColor: a.garis, backgroundColor: a.lembut }, pressed && ditekan]}
                                >
                                    <Text style={[styles.barisTeks, aktif && { fontWeight: '800', color: a.teks }]}>{rapikanTeks(item.label)}</Text>
                                    {aktif ? <IkonTimbul nama="checkmark" warna={warna} ukuran={28} />
                                        : <View style={[styles.bulat, { borderColor: a.garis + '80' }]} />}
                                </Pressable>
                            );
                        }}
                    />
                </Animated.View>
            </KeyboardAvoidingView>
        </Modal>
    );
}

const gaya = buatGaya(({ colors }) => ({
    isi: { flex: 1 },
    tirai: { flex: 1, justifyContent: 'flex-end' },
    tiraiTengah: { alignItems: 'center', justifyContent: 'center', padding: spacing.xxl },
    gelap: { backgroundColor: '#0B0B2AA6' },
    lembar: { flexShrink: 1, overflow: 'hidden', backgroundColor: colors.background },
    ponsel: { borderTopLeftRadius: radius.xl, borderTopRightRadius: radius.xl },
    dialog: { width: '100%', maxWidth: 520, maxHeight: '84%', borderRadius: radius.xl, boxShadow: '0px 18px 40px #05061B80' },

    kepala: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.lg, gap: spacing.md },
    pegangan: { alignSelf: 'center', width: 44, height: 5, borderRadius: 3, backgroundColor: '#FFFFFF99' },
    barisKepala: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    bingkaiIkon: { borderRadius: 16, borderWidth: 1.5, borderColor: '#FFFFFF80' },
    judul: { fontSize: 18, fontWeight: '900', color: '#fff', letterSpacing: -0.3 },
    jumlah: { fontSize: 12, lineHeight: 17, fontWeight: '600', color: 'rgba(255,255,255,0.92)' },
    tutup: {
        width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center',
        backgroundColor: '#FFFFFF33', borderWidth: 1, borderColor: '#FFFFFF66',
    },
    cari: {
        flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 48, paddingHorizontal: spacing.md,
        borderRadius: 17, backgroundColor: colors.surface,
    },
    teksCari: { flex: 1, minWidth: 0, minHeight: 46, padding: 0, fontSize: 16, color: colors.text },

    gulir: { flexGrow: 0, flexShrink: 1 },
    list: { padding: spacing.lg, gap: spacing.sm },
    baris: {
        minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.sm, paddingHorizontal: spacing.lg,
        borderRadius: 17, borderWidth: 1.5, borderBottomWidth: 4, borderColor: colors.border, backgroundColor: colors.surface,
    },
    barisTeks: { flex: 1, fontSize: 15, lineHeight: 21, fontWeight: '600', color: colors.text },
    bulat: { width: 24, height: 24, borderRadius: 12, borderWidth: 2 },
    kosong: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xxl },
}));
