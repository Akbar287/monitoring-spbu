import { createContext, useContext, useEffect, useId, useMemo, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Ionicons from '@expo/vector-icons/Ionicons';
import { IkonTimbul, Langit, Miniatur } from './Dimensi';
import { Muncul, useGetar, usePegas } from './Gerak';
import { ikonIsian, pecahLabel, sudutJam } from '../utils/ikonIsian';
import { radius, spacing, useTema, buatGaya } from '../theme';

/* ---- kemajuan form ------------------------------------------------------ */

const Pencatat = createContext(null);
const Kemajuan = createContext({ terisi: 0, jumlah: 0 });

/** Menghitung isian wajib yang sudah terisi. Dipasang <Halaman form>. */
export function PenyediaForm({ children }) {
    const [peta, setPeta] = useState({});
    const pencatat = useMemo(() => ({
        catat: (id, terisi) => setPeta(p => (p[id] === terisi ? p : { ...p, [id]: terisi })),
        hapus: id => setPeta(({ [id]: _, ...sisa }) => sisa),
    }), []);
    const kemajuan = useMemo(() => {
        const semua = Object.values(peta);
        return { terisi: semua.filter(Boolean).length, jumlah: semua.length };
    }, [peta]);
    return <Pencatat.Provider value={pencatat}><Kemajuan.Provider value={kemajuan}>{children}</Kemajuan.Provider></Pencatat.Provider>;
}

function useSyarat(wajib, terisi) {
    const id = useId();
    const pencatat = useContext(Pencatat);
    useEffect(() => { if (wajib) pencatat?.catat(id, terisi); }, [pencatat, id, wajib, terisi]);
    useEffect(() => (wajib && pencatat ? () => pencatat.hapus(id) : undefined), [pencatat, id, wajib]);
    return !!pencatat;
}

/** Syarat wajib yang bukan kotak isian, mis. foto atau pilihan kartu. */
export function Syarat({ terisi }) {
    useSyarat(true, !!terisi);
    return null;
}

/* ---- kotak isian -------------------------------------------------------- */

/** Label, tanda terisi, pesan galat, dan petunjuk yang sama untuk semua jenis isian. */
export function WadahIsian({ label, terisi, error, hint, children }) {
    const { aksen, colors, typography, styles } = useTema(gaya);
    const { teks, wajib } = pecahLabel(label);
    const dalamForm = useSyarat(wajib, !!terisi);
    const getar = useGetar(error);
    const centang = usePegas(terisi && !error ? 1 : 0, { damping: 11, stiffness: 260 });

    return (
        <View style={styles.wadah}>
            {!!label && (
                <View style={styles.barisLabel}>
                    <Text style={styles.label}>{teks}{wajib && <Text style={{ color: colors.danger }}> *</Text>}</Text>
                    {dalamForm && (
                        <Animated.View style={[styles.centang, { backgroundColor: aksen.hijau.solid, opacity: centang, transform: [{ scale: centang }] }]}>
                            <Ionicons name="checkmark" size={12} color="#fff" />
                        </Animated.View>
                    )}
                </View>
            )}
            <Animated.View style={{ transform: [{ translateX: getar }] }}>{children}</Animated.View>
            {!!error && (
                <View style={styles.barisPesan} accessibilityLiveRegion="polite">
                    <Ionicons name="alert-circle" size={14} color={colors.danger} />
                    <Text style={styles.galat}>{error}</Text>
                </View>
            )}
            {!!hint && !error && <Text style={[typography.caption, styles.petunjuk]}>{hint}</Text>}
        </View>
    );
}

/**
 * Kotak isian bertumpu: ubin ikon timbul di kiri, isi, lalu `akhir`.
 * Saat `fokus` ubinnya terangkat dan bingkainya menyala. Dengan `onPress`
 * seluruh kotak menjadi tombol (tanggal, jam, pilihan).
 */
export function KotakIsian({ label, ikon, warna, ubin, terisi, error, hint, fokus, mati, tinggi, akhir, onPress, onPressIkon, nilaiBaca, children }) {
    const { aksen, colors, styles } = useTema(gaya);
    const tebakan = ikonIsian(label);
    const a = aksen[error ? 'merah' : warna || tebakan.warna] || aksen.indigo;
    const nyala = usePegas(fokus ? 1 : 0);
    const Wadah = onPress ? Pressable : View;

    return (
        <WadahIsian label={label} terisi={terisi} error={error} hint={hint}>
            <Wadah
                {...(onPress && {
                    onPress, disabled: mati, accessibilityRole: 'button',
                    accessibilityLabel: pecahLabel(label).teks, accessibilityValue: { text: nilaiBaca },
                    accessibilityState: { disabled: !!mati, expanded: !!fokus },
                })}
                style={[styles.kotak, { borderColor: a.garis + '4D', borderBottomColor: a.garis + (error ? 'CC' : '7A') },
                    !!error && { backgroundColor: colors.dangerSoft }, tinggi && styles.kotakTinggi, mati && styles.mati]}
            >
                <Animated.View pointerEvents="none" style={[styles.nyala, { borderColor: a.garis, backgroundColor: a.solid + '0F',
                    boxShadow: '0px 6px 16px ' + a.solid + '40', opacity: nyala }]} />
                <Animated.View style={{ transform: [
                    { translateY: nyala.interpolate({ inputRange: [0, 1], outputRange: [0, -3] }) },
                    { scale: nyala.interpolate({ inputRange: [0, 1], outputRange: [1, 1.1] }) },
                    { rotate: nyala.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-7deg'] }) },
                ] }}>
                    <Pressable onPress={onPressIkon || onPress} disabled={mati || !(onPressIkon || onPress)}
                        accessible={false} focusable={false} importantForAccessibility="no-hide-descendants">
                        {ubin || <IkonTimbul nama={ikon || tebakan.ikon} warna={error ? 'merah' : warna || tebakan.warna} ukuran={36} />}
                    </Pressable>
                </Animated.View>
                {children}
                {akhir}
            </Wadah>
        </WadahIsian>
    );
}

/** Lembar kalender kecil yang menampilkan tanggal terpilih. */
export function UbinKalender({ value }) {
    const { styles } = useTema(gaya);
    return (
        <LinearGradient colors={['#FF8872', '#DA2849']} style={[styles.ubin, { boxShadow: '0px 2px 0px #AA1045, 0px 5px 7px #DA284938' }]}>
            <View style={styles.kawat}><View style={styles.cincin} /><View style={styles.cincin} /></View>
            <View style={styles.lembarHari}>
                <Text style={styles.hari} allowFontScaling={false}>{value ? Number(value.slice(8, 10)) : '··'}</Text>
            </View>
        </LinearGradient>
    );
}

/** Jam dinding kecil; jarumnya mengikuti jam terpilih. */
export function UbinJam({ value }) {
    const { styles } = useTema(gaya);
    const sudut = sudutJam(value) || { jam: 300, menit: 60 };
    return (
        <LinearGradient colors={['#FFBE54', '#CE4309']} style={[styles.ubin, styles.tengah, { boxShadow: '0px 2px 0px #9F2719, 0px 5px 7px #CE430938' }]}>
            <View style={styles.mukaJam}>
                <View style={[styles.jarum, { transform: [{ rotate: sudut.jam + 'deg' }] }]}><View style={styles.jarumJam} /></View>
                <View style={[styles.jarum, { transform: [{ rotate: sudut.menit + 'deg' }] }]}><View style={styles.jarumMenit} /></View>
                <View style={styles.poros} />
            </View>
        </LinearGradient>
    );
}

/* ---- kepala form -------------------------------------------------------- */

/** Tiga ikon timbul bertumpuk sebagai ilustrasi form. */
function TumpukanIkon({ ikon, warna }) {
    const { aksen } = useTema();
    const daftar = [].concat(ikon);
    const lain = ['oranye', 'teal', 'pink', 'biru'].filter(w => w !== warna);
    const maju = usePegas(1, { awal: 0, tunda: 160, damping: 10, stiffness: 130 });
    const lempar = (x, y, putar) => ({ position: 'absolute', transform: [
        { translateX: maju.interpolate({ inputRange: [0, 1], outputRange: [0, x] }) },
        { translateY: maju.interpolate({ inputRange: [0, 1], outputRange: [0, y] }) },
        { rotate: maju.interpolate({ inputRange: [0, 1], outputRange: ['0deg', putar] }) },
    ] });
    return (
        <View style={{ width: 128, height: 108, alignItems: 'center', justifyContent: 'center' }} pointerEvents="none">
            {!!daftar[1] && <Animated.View style={lempar(-40, -20, '-16deg')}><IkonTimbul nama={daftar[1]} warna={lain[0]} ukuran={42} /></Animated.View>}
            {!!daftar[2] && <Animated.View style={lempar(42, 24, '14deg')}><IkonTimbul nama={daftar[2]} warna={lain[1]} ukuran={38} /></Animated.View>}
            <Animated.View style={{ borderRadius: 26, borderWidth: 2, borderColor: '#FFFFFF80', backgroundColor: aksen[warna]?.dasar,
                transform: [{ scale: maju.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }}>
                <IkonTimbul nama={daftar[0]} warna={warna} ukuran={68} />
            </Animated.View>
        </View>
    );
}

function BatangKemajuan({ terisi, jumlah }) {
    const { styles } = useTema(gaya);
    const [lebar, setLebar] = useState(0);
    const isi = usePegas(jumlah ? terisi / jumlah : 0, { awal: 0, damping: 20, stiffness: 120 });
    const beres = terisi === jumlah;
    return (
        <View accessible accessibilityRole="progressbar" accessibilityLabel="Isian wajib terisi"
            accessibilityValue={{ min: 0, max: jumlah, now: terisi }} style={styles.kemajuan}>
            <View style={styles.jalur} onLayout={e => setLebar(e.nativeEvent.layout.width)}>
                <Animated.View style={[StyleSheet.absoluteFill, { opacity: lebar ? 1 : 0, transform: [{
                    translateX: isi.interpolate({ inputRange: [0, 1], outputRange: [-lebar, 0], extrapolate: 'clamp' }) }] }]}>
                    <LinearGradient colors={['#FFFFFF', beres ? '#8DFFCB' : '#FFE08A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.isiJalur} />
                </Animated.View>
            </View>
            <Text style={styles.teksKemajuan}>{beres ? 'Semua isian wajib sudah terisi' : `${terisi} dari ${jumlah} isian wajib terisi`}</Text>
        </View>
    );
}

/**
 * Pembuka form: ilustrasi 3D, satu kalimat petunjuk, dan kemajuan pengisian.
 * `gambar` memakai ilustrasi (mobil, tangki, stasiun); tanpa itu, `ikon`
 * ditumpuk. `samping` = panel kiri di tablet yang direbahkan.
 */
export function KepalaForm({ ikon, gambar, pesan, warna = 'indigo', samping, besar }) {
    const { aksen, styles } = useTema(gaya);
    const { terisi, jumlah } = useContext(Kemajuan);
    const a = aksen[warna] || aksen.indigo;
    return (
        <Muncul>
            <LinearGradient colors={a.gradien} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={[styles.kepala, { boxShadow: '0px 5px 0px ' + a.dasar + '66, 0px 12px 22px ' + a.solid + '33' }]}>
                <Langit />
                <View style={[styles.isiKepala, samping && styles.isiSamping]}>
                    {samping && (gambar ? <Miniatur jenis={gambar} style={{ width: 230 }} /> : <TumpukanIkon ikon={ikon} warna={warna} />)}
                    <View style={!samping && styles.teksKepala}>
                        <Text style={[styles.pesan, (samping || besar) && styles.pesanBesar]}>{pesan}</Text>
                        {jumlah > 0 && <BatangKemajuan terisi={terisi} jumlah={jumlah} />}
                    </View>
                    {!samping && (gambar ? <Miniatur jenis={gambar} style={{ width: besar ? 196 : 132 }} /> : <TumpukanIkon ikon={ikon} warna={warna} />)}
                </View>
            </LinearGradient>
        </Muncul>
    );
}

const gaya = buatGaya(({ colors }) => ({
    wadah: { gap: 7 },
    barisLabel: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: 18, paddingHorizontal: 3 },
    label: { flexShrink: 1, fontSize: 13, fontWeight: '700', color: colors.text },
    centang: { width: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
    barisPesan: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 3 },
    galat: { flex: 1, fontSize: 12, lineHeight: 17, fontWeight: '600', color: colors.danger },
    petunjuk: { paddingHorizontal: 3 },

    kotak: {
        flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 58,
        paddingLeft: 9, paddingRight: spacing.md, borderRadius: 19, borderWidth: 1.5, borderBottomWidth: 4,
        backgroundColor: colors.surface,
    },
    kotakTinggi: { alignItems: 'flex-start', paddingTop: 9 },
    mati: { opacity: 0.62 },
    nyala: { position: 'absolute', left: -1.5, right: -1.5, top: -1.5, bottom: -4, borderRadius: 19, borderWidth: 2, borderBottomWidth: 4 },

    ubin: { width: 36, height: 36, borderRadius: 12, padding: 3, borderWidth: 1, borderColor: '#FFFFFF66' },
    tengah: { alignItems: 'center', justifyContent: 'center' },
    kawat: { flexDirection: 'row', justifyContent: 'space-evenly', height: 6 },
    cincin: { width: 3, height: 6, borderRadius: 2, backgroundColor: '#FFFFFFE6' },
    lembarHari: { flex: 1, borderRadius: 7, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
    hari: { fontSize: 13, lineHeight: 16, fontWeight: '900', color: '#AA1045' },
    mukaJam: { width: 26, height: 26, borderRadius: 13, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center' },
    jarum: { position: 'absolute', width: 3, height: 22, alignItems: 'center' },
    jarumJam: { position: 'absolute', top: 4.5, width: 2.5, height: 7, borderRadius: 2, backgroundColor: '#9F2719' },
    jarumMenit: { position: 'absolute', top: 1.5, width: 1.8, height: 10, borderRadius: 2, backgroundColor: '#CE4309' },
    poros: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#9F2719' },

    kepala: { borderRadius: radius.xl, borderWidth: 1, borderColor: '#FFFFFF55', overflow: 'hidden' },
    isiKepala: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.lg, paddingLeft: spacing.lg, paddingRight: spacing.sm },
    isiSamping: { flexDirection: 'column', alignItems: 'stretch', gap: spacing.xl, padding: spacing.xl },
    teksKepala: { flex: 1, minWidth: 0 },
    pesan: { fontSize: 15, lineHeight: 21, fontWeight: '800', color: '#fff' },
    pesanBesar: { fontSize: 18, lineHeight: 26 },
    kemajuan: { marginTop: spacing.md, gap: 6 },
    jalur: { height: 11, borderRadius: 6, overflow: 'hidden', backgroundColor: '#00000030', borderWidth: 1, borderColor: '#FFFFFF38' },
    isiJalur: { flex: 1, borderRadius: 6 },
    teksKemajuan: { fontSize: 12, lineHeight: 17, fontWeight: '700', color: '#fff' },
}));
