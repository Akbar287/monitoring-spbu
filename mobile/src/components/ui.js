import { useCallback, useRef, useState } from 'react';
import { IkonTimbul, Langit } from './Dimensi';
import { usePegas, useSapuan } from './Gerak';
import { KepalaForm, KotakIsian, PenyediaForm } from './Isian';
import {
    ActivityIndicator,
    Animated,
    KeyboardAvoidingView,
    Platform,
    Pressable,
    RefreshControl,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TextInput,
    View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useNavigation } from '@react-navigation/native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { RuangIsi, useTata } from './Tata';
import { lebarIsi, lebarMaks } from '../utils/tata';
import { ditekan, radius, spacing, useTema, buatGaya } from '../theme';
import { rapikanTeks } from '../utils/angka';

function useAksen(nama) {
    const { aksen } = useTema();
    return aksen[nama] || aksen.indigo;
}

/**
 * Kerangka halaman: pita gradien berwarna di atas, lalu konten yang "naik"
 * menutupi sebagian gradien.
 *
 * Aplikasi ini sengaja TIDAK memakai AppBar bawaan React Navigation
 * (`headerShown: false` di seluruh stack). Judul dan tombol kembali menjadi
 * bagian dari halaman ini supaya bisa diberi warna per modul.
 *
 * `lebar` (hanya berpengaruh di tablet) melepas batas 780 untuk layar yang
 * isinya sudah disusun berkolom; daftar `scroll={false}` selalu lebar.
 *
 * `form` ({ ikon | gambar, pesan }) menjadikannya halaman isian: kepala form
 * dengan kemajuan pengisian. Di tablet yang direbahkan kepala itu menetap di
 * sisi kiri sementara isiannya bergulir.
 */
export function Halaman({
    judul,
    subjudul,
    warna = 'indigo',
    kembali,
    aksi,
    children,
    scroll = true,
    onRefresh,
    refreshing = false,
    padded = true,
    keyboard = false,
    lebar = !scroll,
    form,
}) {
    const { styles } = useTema(gaya);
    const insets = useSafeAreaInsets();
    const { tablet, lanskap, layar } = useTata();
    const penuh = lebarIsi(layar, true);
    const samping = !!form && tablet && lanskap && penuh >= RUANG_SAMPING;
    if (samping) lebar = true;
    const ruang = lebarIsi(layar, lebar) - (samping ? LEBAR_SAMPING : 0);
    const navigation = useNavigation();
    const a = useAksen(warna);

    // tombol kembali muncul otomatis bila layar ini bisa kembali
    const bisaKembali = kembali ?? navigation.canGoBack?.() ?? false;
    // Di tablet navigasi ada di sisi kiri, jadi halaman sendiri yang menjaga
    // jarak dari tombol sistem di bawah. Kepala dan isi berbagi batas lebar.
    const batas = tablet && { width: '100%', maxWidth: lebarMaks(lebar), alignSelf: 'center' };
    const isi = (
        <RuangIsi value={ruang}>
            {padded ? <View style={[styles.pad, samping && styles.padSamping, !scroll && styles.kaku, !scroll && batas]}>
                {!!form && !samping && <KepalaForm {...form} warna={warna} besar={tablet} />}
                {children}
            </View> : children}
        </RuangIsi>
    );

    const halaman = (
        <View style={styles.akar}>
            <StatusBar barStyle="light-content" />

            <LinearGradient
                colors={a.header}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.pita}
            >
                <Langit />
            </LinearGradient>

            <SafeAreaView style={styles.aman} edges={['top']}>
                {(!!judul || bisaKembali || !!aksi) && (
                    <View style={[styles.kepala, batas]}>
                        {bisaKembali && (
                            <Pressable
                                onPress={() => navigation.goBack()}
                                accessibilityRole="button" accessibilityLabel="Kembali" hitSlop={10}
                                style={({ pressed }) => [styles.tombolKembali, pressed && ditekan]}
                            >
                                <Ionicons name="chevron-back" size={22} color="#fff" />
                            </Pressable>
                        )}

                        <View style={styles.kepalaTeks}>
                            {!!judul && <Text style={styles.judul} numberOfLines={1}>{rapikanTeks(judul)}</Text>}
                            {!!subjudul && <Text style={styles.subjudul} numberOfLines={1}>{rapikanTeks(subjudul)}</Text>}
                        </View>

                        {!!aksi && <View style={styles.kepalaAksi}>{aksi}</View>}
                    </View>
                )}

                {scroll ? (
                    <Pembungkus keyboard={keyboard}>
                    <View style={[styles.lembar, styles.lembarKaku]}>
                    <View style={[styles.gulir, samping && [styles.duaSisi, batas]]}>
                    {samping && (
                        <ScrollView style={styles.sisi} contentContainerStyle={styles.sisiIsi} showsVerticalScrollIndicator={false}>
                            <KepalaForm {...form} warna={warna} samping />
                        </ScrollView>
                    )}
                    <ScrollView
                        style={styles.gulir}
                        contentContainerStyle={[styles.lembarIsi, samping ? styles.isiSamping : batas, tablet && { paddingBottom: spacing.xxl + insets.bottom }]}
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                        refreshControl={
                            onRefresh
                                ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[a.teks]} tintColor={a.teks} />
                                : undefined
                        }
                    >
                        {isi}
                    </ScrollView>
                    </View>
                    </View>
                    </Pembungkus>
                ) : (
                    <View style={[styles.lembar, styles.lembarKaku, tablet && { paddingBottom: insets.bottom }]}>{isi}</View>
                )}
            </SafeAreaView>
        </View>
    );
    return form ? <PenyediaForm>{halaman}</PenyediaForm> : halaman;
}

// Panel kepala form di kiri baru dipakai bila isian tetap punya ruang lega.
const LEBAR_SAMPING = 300;
const RUANG_SAMPING = 900;

/**
 * Bungkus konten agar input tidak tertutup papan ketik pada layar form.
 * Android ikut memakai "padding": sejak layar edge-to-edge, jendelanya tidak
 * lagi menyusut sendiri saat papan ketik muncul.
 */
function Pembungkus({ keyboard, children }) {
    if (!keyboard) return children;

    return (
        <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior="padding"
            keyboardVerticalOffset={Platform.OS === 'ios' ? 8 : 0}
        >
            {children}
        </KeyboardAvoidingView>
    );
}

/** Alias lama — layar tab memakai ini sebelum header masuk ke halaman. */
export function Screen(props) {
    return <Halaman {...props} />;
}

/**
 * Kartu. `tone` memberi pita aksen di sisi kiri dan
 * `gradien` membuat kartu penuh warna dengan teks putih.
 */
export function Card({ children, style, tone, gradien }) {
    const { styles } = useTema(gaya);
    const a = useAksen(gradien || tone);
    if (gradien) {
        return (
            <LinearGradient
                colors={a.gradien}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={[styles.card, styles.cardGradien, style]}
            >
                <Langit />
                {children}
            </LinearGradient>
        );
    }

    if (tone) {
        return (
            <View style={[styles.card, { borderColor: a.solid + '28' }, style]}>
                <View style={[styles.pitaAksen, { backgroundColor: a.solid }]} />
                {children}
            </View>
        );
    }

    return <View style={[styles.card, style]}>{children}</View>;
}

export function SectionTitle({ children, aksi }) {
    const { typography, styles } = useTema(gaya);
    return (
        <View style={styles.sectionTitle}>
            <Text style={[typography.heading, { flexShrink: 1 }]}>{children}</Text>
            {aksi}
        </View>
    );
}

/**
 * Tombol timbul: permukaan bergradien di atas tumpuan gelap yang turun saat
 * ditekan. `ikon` = nama Ionicons. `utama` untuk tombol kirim form: lebih
 * besar, dan disapu kilau saat siap ditekan.
 */
export function Button({ label, onPress, variant = 'primary', disabled, loading, ikon, style, warna = 'indigo', utama }) {
    const { colors, styles } = useTema(gaya);
    const nonaktif = !!(disabled || loading);
    const a = useAksen(variant === 'success' ? 'hijau' : variant === 'danger' ? 'merah' : warna);
    const terang = variant === 'ghost' || variant === 'outline';
    const tinta = terang ? (variant === 'ghost' ? colors.text : a.teks) : '#fff';
    const [tekan, setTekan] = useState(false);
    const turun = usePegas(tekan && !nonaktif ? 1 : 0, { damping: 13, stiffness: 420 });
    const kilau = useSapuan(!!utama && !nonaktif);

    return (
        <Pressable accessibilityRole="button" accessibilityLabel={label}
            accessibilityState={{ disabled: nonaktif, busy: !!loading }}
            onPress={onPress} disabled={nonaktif}
            onPressIn={() => setTekan(true)} onPressOut={() => setTekan(false)}
            style={[style, nonaktif && styles.buttonDisabled]}>
            <View style={[styles.tumpuan, { backgroundColor: terang ? (variant === 'ghost' ? colors.border : a.garis + '66') : a.dasar }]}>
                {!terang && <View style={styles.tumpuanGelap} />}
                <Animated.View style={{ transform: [{ translateY: turun.interpolate({ inputRange: [0, 1], outputRange: [0, 4] }) }] }}>
                    <LinearGradient
                        colors={terang ? [colors.surface, colors.input] : a.gradien}
                        start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }}
                        style={[styles.button, utama && styles.buttonUtama, terang ? { borderColor: variant === 'ghost' ? colors.border : a.garis + '66' } : styles.buttonPekat]}
                    >
                        {utama && !nonaktif && <Animated.View pointerEvents="none" style={[styles.kilau, {
                            opacity: kilau.interpolate({ inputRange: [0, 0.1, 0.9, 1], outputRange: [0, 1, 1, 0] }),
                            transform: [{ translateX: kilau.interpolate({ inputRange: [0, 1], outputRange: [-90, 780] }) }, { rotate: '18deg' }],
                        }]} />}
                        {loading ? <ActivityIndicator color={tinta} size="small" /> : <>
                            {!!ikon && <Ionicons name={ikon} size={utama ? 21 : 18} color={tinta} />}
                            <Text style={[styles.buttonLabel, utama && styles.labelUtama, { color: tinta }]}>{label}</Text>
                        </>}
                    </LinearGradient>
                </Animated.View>
            </View>
        </Pressable>
    );
}

/** Isian teks. Isian password otomatis mendapat tombol lihat/sembunyikan. */
export function Field({ label, error, hint, ikon, warna, akhir, style, onFocus, onBlur, ref, ...props }) {
    const { colors, styles } = useTema(gaya);
    const [fokus, setFokus] = useState(false);
    const [terlihat, setTerlihat] = useState(false);
    const input = useRef(null);
    const pasang = useCallback(node => {
        input.current = node;
        if (typeof ref === 'function') ref(node);
        else if (ref) ref.current = node;
    }, [ref]);
    const rahasia = !!props.secureTextEntry;

    return (
        <KotakIsian label={label} ikon={ikon} warna={warna} error={error} hint={hint} fokus={fokus}
            terisi={String(props.value ?? '').trim() !== ''} mati={props.editable === false} tinggi={props.multiline}
            onPressIkon={() => input.current?.focus()}
            akhir={rahasia ? (
                <Pressable onPress={() => setTerlihat(v => !v)} accessibilityRole="button" hitSlop={10} style={styles.mata}
                    accessibilityLabel={terlihat ? 'Sembunyikan password' : 'Tampilkan password'}>
                    <Ionicons name={terlihat ? 'eye-off-outline' : 'eye-outline'} size={22} color={colors.primary} />
                </Pressable>
            ) : akhir}>
            <TextInput
                accessibilityLabel={label}
                placeholderTextColor={colors.textMuted}
                selectionColor={colors.primary}
                textAlignVertical={props.multiline ? 'top' : 'center'}
                {...props}
                ref={pasang}
                secureTextEntry={rahasia && !terlihat}
                style={[styles.input, !!props.value && styles.inputTerisi, props.multiline && styles.inputMultiline, style]}
                onFocus={(event) => { setFokus(true); onFocus?.(event); }}
                onBlur={(event) => { setFokus(false); onBlur?.(event); }}
            />
        </KotakIsian>
    );
}

/** Baris "label : nilai" untuk tampilan detail. */
export function Row({ label, value, valueStyle, terang }) {
    const { typography, styles } = useTema(gaya);
    return (
        <View style={styles.row}>
            <Text style={[typography.muted, styles.rowLabel, terang && styles.teksTerangRedup]}>{label}</Text>
            <Text style={[typography.body, styles.rowValue, terang && styles.teksTerang, valueStyle]}>
                {rapikanTeks(value, label) ?? '-'}
            </Text>
        </View>
    );
}

export function Badge({ label, tone = 'indigo' }) {
    const { styles } = useTema(gaya);
    const a = useAksen(PETA_TONE[tone] || tone);

    return (
        <View style={[styles.badge, { backgroundColor: a.lembut }]}>
            <Text style={[styles.badgeText, { color: a.teks }]}>{label}</Text>
        </View>
    );
}

/** Nama tone lama tetap dikenali supaya layar lama tidak perlu diubah. */
const PETA_TONE = {
    primary: 'indigo',
    success: 'hijau',
    warning: 'oranye',
    danger: 'merah',
    muted: 'abu',
    info: 'biru',
};

export function Loading({ label = 'Memuat…' }) {
    const { colors, typography, styles } = useTema(gaya);
    return (
        <View style={styles.center}>
            <ActivityIndicator color={colors.primary} size="large" />
            <Text style={[typography.muted, { marginTop: spacing.md }]}>{label}</Text>
        </View>
    );
}

export function EmptyState({ judul = 'Belum ada data', pesan, aksi }) {
    const { typography, styles } = useTema(gaya);
    return (
        <View style={styles.center}>
            <IkonTimbul nama="file-tray-outline" ukuran={50} warna="indigo" />
            <Text style={typography.heading}>{judul}</Text>
            {!!pesan && <Text style={[typography.muted, styles.emptyPesan]}>{pesan}</Text>}
            {aksi}
        </View>
    );
}

export function ErrorState({ pesan, onCoba }) {
    const { typography, styles } = useTema(gaya);
    return (
        <View style={styles.center}>
            <IkonTimbul nama="alert-circle-outline" ukuran={50} warna="merah" />
            <Text style={typography.heading}>Gagal memuat</Text>
            <Text style={[typography.muted, styles.emptyPesan]}>{pesan}</Text>
            {!!onCoba && <Button label="Coba lagi" variant="outline" onPress={onCoba} />}
        </View>
    );
}

const IKON_TONE = {
    merah: 'alert-circle', oranye: 'warning', hijau: 'checkmark-circle', teal: 'checkmark-circle', biru: 'information-circle', indigo: 'information-circle',
};

/** Alert inline untuk pesan sukses/gagal di dalam form. */
export function Notice({ tone = 'danger', children }) {
    const { styles } = useTema(gaya);
    const nama = PETA_TONE[tone] || tone;
    const a = useAksen(nama);

    return (
        <View style={[styles.notice, { backgroundColor: a.lembut, borderColor: a.solid + '40', borderBottomColor: a.solid + '70' }]}>
            <Ionicons name={IKON_TONE[nama] || 'information-circle'} size={20} color={a.teks} />
            <Text style={[styles.noticeTeks, { color: a.teks }]}>{children}</Text>
        </View>
    );
}

/** Kotak angka berwarna untuk ringkasan. */
export function Statistik({ label, nilai, warna = 'indigo', ikon, onPress, style }) {
    const { styles } = useTema(gaya);
    const a = useAksen(warna);
    const dasar = [styles.statistik, { backgroundColor: a.lembut, borderColor: a.solid + '2a' }, style];

    // View tidak menerima style berbentuk fungsi — hanya Pressable yang boleh
    const Wadah = onPress ? Pressable : View;
    const propStyle = onPress
        ? ({ pressed }) => [...dasar, pressed && ditekan]
        : dasar;

    return (
        <Wadah onPress={onPress} style={propStyle}>
            {!!ikon && <IkonTimbul nama={ikon} ukuran={32} warna={warna} />}
            <Text style={[styles.statistikNilai, { color: a.teks }]}>{nilai}</Text>
            <Text style={styles.statistikLabel} numberOfLines={2}>{label}</Text>
        </Wadah>
    );
}

const gaya = buatGaya(({ colors, bayangan, typography }) => ({
    akar: { flex: 1, backgroundColor: colors.background },
    pita: { ...StyleSheet.absoluteFill },
    aman: { flex: 1 },

    kepala: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        paddingHorizontal: spacing.lg,
        paddingTop: Platform.OS === 'android' ? spacing.md : spacing.xs,
        paddingBottom: spacing.lg,
        minHeight: 64,
    },
    tombolKembali: {
        width: 36,
        height: 36, borderWidth: 1, borderColor: '#FFFFFF52',
        borderRadius: radius.pill,
        backgroundColor: 'rgba(255,255,255,0.22)',
        alignItems: 'center',
        justifyContent: 'center',
    },
    kepalaTeks: { flex: 1 },
    kepalaAksi: { flexDirection: 'row', gap: spacing.sm },
    judul: { fontSize: 21, letterSpacing: -0.4, fontWeight: '800', color: colors.atasGradien },
    subjudul: { fontSize: 12, color: colors.atasGradienRedup, marginTop: 1 },

    lembar: {
        flex: 1,
        backgroundColor: colors.background,
        borderTopLeftRadius: radius.xl,
        borderTopRightRadius: radius.xl,
    },
    gulir: { flex: 1 },
    duaSisi: { flexDirection: 'row' },
    sisi: { width: LEBAR_SAMPING + spacing.md, flexGrow: 0 },
    sisiIsi: { padding: spacing.lg, paddingRight: spacing.md, paddingBottom: spacing.xxl },
    padSamping: { paddingLeft: spacing.xs },
    isiSamping: { maxWidth: '100%' },
    lembarIsi: { paddingBottom: spacing.xxl, width: '100%', maxWidth: 780, alignSelf: 'center' },
    kaku: { flex: 1, paddingBottom: 0 },
    lembarKaku: { overflow: 'hidden' },
    pad: { padding: spacing.lg, gap: spacing.md },

    card: {
        backgroundColor: colors.surface,
        borderRadius: radius.lg,
        padding: spacing.lg,
        borderWidth: 1,
        borderColor: colors.border,
        gap: spacing.sm,
        overflow: 'hidden',
        ...bayangan.kartu,
    },
    cardGradien: { borderColor: '#FFFFFF55', ...bayangan.naik },
    pitaAksen: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 5, borderRadius: 6 },

    sectionTitle: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: spacing.sm,
    },

    tumpuan: { borderRadius: 17, paddingBottom: 4 },
    tumpuanGelap: { ...StyleSheet.absoluteFill, borderRadius: 17, backgroundColor: '#00000038' },
    button: {
        flexDirection: 'row', gap: spacing.sm, overflow: 'hidden',
        minHeight: 46, paddingVertical: spacing.sm, paddingHorizontal: spacing.md,
        borderRadius: 17, borderWidth: 1, alignItems: 'center', justifyContent: 'center',
    },
    buttonPekat: { borderColor: '#FFFFFF2E', borderTopColor: '#FFFFFF80' },
    buttonUtama: { minHeight: 56 },
    buttonDisabled: { opacity: 0.55 },
    buttonLabel: { flexShrink: 1, fontSize: 15, fontWeight: '800', textAlign: 'center' },
    labelUtama: { fontSize: 17 },
    kilau: { position: 'absolute', left: 0, top: -30, bottom: -30, width: 46, backgroundColor: '#FFFFFF47' },

    mata: { width: 30, height: 40, justifyContent: 'center', alignItems: 'center' },
    input: {
        flex: 1, minWidth: 0, minHeight: 50, paddingVertical: 8, paddingHorizontal: 0, color: colors.text,
        fontSize: 16,
    },
    inputTerisi: { fontWeight: '600' },
    inputMultiline: { minHeight: 92, paddingTop: 8, paddingBottom: spacing.md },

    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: spacing.md,
        paddingVertical: 3,
    },
    rowLabel: { maxWidth: '48%' },
    rowValue: { flex: 1, textAlign: 'right', fontWeight: '600' },
    teksTerang: { color: '#fff' },
    teksTerangRedup: { color: 'rgba(255,255,255,0.75)' },

    badge: {
        paddingHorizontal: spacing.md,
        paddingVertical: 5,
        borderRadius: radius.pill,
        alignSelf: 'flex-start',
    },
    badgeText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.2 },

    center: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: spacing.xl,
        gap: spacing.sm,
        minHeight: 240,
    },
    emptyPesan: { textAlign: 'center' },

    notice: {
        flexDirection: 'row', alignItems: 'center', gap: spacing.sm + 2,
        borderRadius: radius.md + 2, paddingVertical: spacing.md, paddingHorizontal: spacing.md,
        borderWidth: 1, borderBottomWidth: 3,
    },
    noticeTeks: { flex: 1, fontSize: 13, lineHeight: 19, fontWeight: '600' },

    statistik: {
        flex: 1,
        borderRadius: radius.lg,
        borderWidth: 1,
        padding: spacing.md,
        alignItems: 'center',
        gap: 5, paddingHorizontal: spacing.xs, ...bayangan.kartu,
    },
    statistikNilai: { fontSize: 22, fontWeight: '800' },
    statistikLabel: { ...typography.caption, fontWeight: '600', textAlign: 'center' },
}));
