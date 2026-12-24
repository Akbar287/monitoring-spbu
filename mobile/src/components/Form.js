import { Animated, Image, Pressable, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Button, Notice } from './ui';
import { IkonTimbul, Langit } from './Dimensi';
import { Muncul, useGetar, usePegas } from './Gerak';
import { useTata } from './Tata';
import { ditekan, radius, spacing, useTema, buatGaya } from '../theme';

/** Satu bagian form: kepala berwarna dengan ikon timbul, isiannya di bawah. */
export function BagianForm({ judul, pesan, ikon = 'create', warna = 'indigo', nomor, urutan = nomor ?? 0, aksi, children }) {
    const { aksen, typography, styles } = useTema(gaya);
    const a = aksen[warna] || aksen.indigo;
    return (
        <Muncul urutan={urutan} style={[styles.bagian, { borderColor: a.garis + '38', borderBottomColor: a.garis + '80' }]}>
            <LinearGradient colors={[a.solid + '30', a.solid + '0A']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.6 }} style={styles.kepala}>
                <View>
                    <IkonTimbul nama={ikon} warna={warna} ukuran={42} />
                    {!!nomor && <View style={[styles.nomor, { borderColor: a.solid }]}><Text style={styles.teksNomor} allowFontScaling={false}>{nomor}</Text></View>}
                </View>
                <View style={styles.isi}>
                    <Text style={typography.heading} accessibilityRole="header">{judul}</Text>
                    {!!pesan && <Text style={typography.caption}>{pesan}</Text>}
                </View>
                {aksi}
            </LinearGradient>
            {!!children && <View style={styles.badan}>{children}</View>}
        </Muncul>
    );
}

/** Penutup form: galat tepat di atas tombol kirim, lalu tombol dan catatannya. */
export function KakiForm({ error, label, ikon = 'checkmark-circle', warna, siap = true, loading, onPress, catatan }) {
    const { typography, styles } = useTema(gaya);
    const { tablet } = useTata();
    const getar = useGetar(error);
    return (
        <Muncul urutan={4} style={styles.kaki}>
            {!!error && <Animated.View accessibilityLiveRegion="assertive" style={{ transform: [{ translateX: getar }] }}>
                <Notice tone="danger">{error}</Notice>
            </Animated.View>}
            <View style={tablet ? styles.kakiTablet : styles.kakiPonsel}>
                {!!catatan && tablet && <Text style={[typography.caption, styles.isi]}>{catatan}</Text>}
                <Button utama label={label} ikon={ikon} warna={warna} disabled={!siap} loading={loading} onPress={onPress}
                    style={tablet && (catatan ? styles.tombolTablet : styles.isi)} />
                {!!catatan && !tablet && <Text style={[typography.caption, styles.tengah]}>{catatan}</Text>}
            </View>
        </Muncul>
    );
}

/** Kartu yang bisa dipilih; terangkat dan bercentang saat aktif. */
export function PilihKartu({ aktif, onPress, mati, warna = 'hijau', jenis = 'checkbox', label, children }) {
    const { aksen, styles } = useTema(gaya);
    const a = aksen[warna] || aksen.indigo;
    const naik = usePegas(aktif ? 1 : 0, { damping: 11, stiffness: 260 });
    return (
        <Pressable onPress={onPress} disabled={mati} accessibilityRole={jenis} accessibilityLabel={label}
            accessibilityState={{ checked: !!aktif, disabled: !!mati }} style={({ pressed }) => pressed && ditekan}>
            <View style={[styles.kartu, { borderColor: a.garis + '4D', borderBottomColor: a.garis + '73' }, aktif && { borderColor: a.garis, borderBottomColor: a.garis, backgroundColor: a.lembut }]}>
                <View style={styles.isiKartu}>{children}</View>
                <View style={[styles.lubang, { borderColor: a.garis + '80' }]}>
                    <Animated.View style={[styles.cap, { opacity: naik, transform: [{ scale: naik }, { rotate: naik.interpolate({ inputRange: [0, 1], outputRange: ['-90deg', '0deg'] }) }] }]}>
                        <IkonTimbul nama="checkmark" warna={warna} ukuran={34} />
                    </Animated.View>
                </View>
            </View>
        </Pressable>
    );
}

function UbinFoto({ label, pesan, ikon, warna, onPress, disabled, ringkas }) {
    const { aksen, styles } = useTema(gaya);
    const a = aksen[warna];
    return (
        <Pressable onPress={onPress} disabled={disabled} accessibilityRole="button" accessibilityLabel={label}
            style={({ pressed }) => [styles.isi, pressed && ditekan, disabled && styles.mati]}>
            <LinearGradient colors={a.gradien} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}
                style={[styles.ubinFoto, ringkas && styles.ubinRingkas, { boxShadow: '0px 4px 0px ' + a.dasar + '88, 0px 9px 16px ' + a.solid + '30' }]}>
                <Langit />
                <View style={[styles.bingkaiIkon, ringkas && styles.ikonRingkas]}><IkonTimbul nama={ikon} warna={warna} ukuran={ringkas ? 34 : 46} /></View>
                <Text style={styles.judulFoto}>{label}</Text>
                {!ringkas && <Text style={styles.pesanFoto}>{pesan}</Text>}
            </LinearGradient>
        </Pressable>
    );
}

/** Dua ubin untuk mengambil foto; `ringkas` bila ada banyak dalam satu layar. */
export function TombolFoto({ onKamera, onGaleri, disabled, ringkas }) {
    const { styles } = useTema(gaya);
    return (
        <View style={styles.barisFoto}>
            <UbinFoto label="Kamera" pesan="Foto sekarang" ikon="camera" warna="ungu" onPress={onKamera} disabled={disabled} ringkas={ringkas} />
            {!!onGaleri && <UbinFoto label="Galeri" pesan="Pilih yang ada" ikon="images" warna="pink" onPress={onGaleri} disabled={disabled} ringkas={ringkas} />}
        </View>
    );
}

/** Foto terpilih dalam bingkai yang jatuh sedikit miring. */
export function BingkaiFoto({ uri, children }) {
    const { styles } = useTema(gaya);
    const jatuh = usePegas(1, { awal: 0, damping: 10, stiffness: 140 });
    return (
        <View style={styles.pratinjau}>
            <Animated.View style={[styles.polaroid, { transform: [
                { scale: jatuh.interpolate({ inputRange: [0, 1], outputRange: [1.3, 1] }) },
                { rotate: jatuh.interpolate({ inputRange: [0, 1], outputRange: ['10deg', '-4deg'] }) },
            ] }]}>
                <Image source={{ uri }} style={styles.foto} accessibilityLabel="Pratinjau foto" />
            </Animated.View>
            <View style={styles.aksiFoto}>{children}</View>
        </View>
    );
}

const gaya = buatGaya(({ colors }) => ({
    isi: { flex: 1, minWidth: 0 },
    mati: { opacity: 0.55 },
    tengah: { textAlign: 'center' },

    bagian: { borderRadius: 25, borderWidth: 1, borderBottomWidth: 5, backgroundColor: colors.surface, overflow: 'hidden' },
    kepala: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, paddingBottom: spacing.md },
    nomor: {
        position: 'absolute', right: -7, bottom: -6, minWidth: 21, height: 21, borderRadius: 11, borderWidth: 2, paddingHorizontal: 3,
        backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center',
    },
    teksNomor: { fontSize: 11, lineHeight: 14, fontWeight: '900', color: colors.text },
    badan: { padding: spacing.lg, paddingTop: spacing.md, gap: spacing.lg },

    kaki: { gap: spacing.md, marginTop: spacing.xs },
    kakiPonsel: { gap: spacing.md },
    kakiTablet: { flexDirection: 'row', alignItems: 'center', gap: spacing.xl },
    tombolTablet: { width: 330 },

    kartu: {
        flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg, paddingRight: spacing.md, borderRadius: 21,
        borderWidth: 1.5, borderBottomWidth: 5, backgroundColor: colors.surface,
    },
    isiKartu: { flex: 1, minWidth: 0, gap: spacing.xs },
    lubang: { width: 34, height: 34, borderRadius: 12, borderWidth: 2, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
    cap: { position: 'absolute' },

    barisFoto: { flexDirection: 'row', gap: spacing.md },
    ubinFoto: { minHeight: 138, borderRadius: 23, padding: spacing.md, alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 1, borderColor: '#FFFFFF55' },
    ubinRingkas: { minHeight: 60, flexDirection: 'row', gap: spacing.sm, padding: spacing.sm, borderRadius: 19 },
    ikonRingkas: { marginBottom: 0, borderRadius: 14 },
    bingkaiIkon: { borderRadius: 18, borderWidth: 2, borderColor: '#FFFFFF80', marginBottom: spacing.sm },
    judulFoto: { fontSize: 15, fontWeight: '900', color: '#fff' },
    pesanFoto: { fontSize: 12, lineHeight: 17, fontWeight: '600', color: 'rgba(255,255,255,0.92)', textAlign: 'center' },

    pratinjau: { flexDirection: 'row', alignItems: 'center', gap: spacing.xl, paddingLeft: spacing.sm, paddingVertical: spacing.sm },
    polaroid: { padding: 6, paddingBottom: 18, borderRadius: radius.sm, backgroundColor: '#fff', boxShadow: '0px 3px 0px #C9CFE4, 0px 9px 16px #0B0B2A40' },
    foto: { width: 104, height: 128, borderRadius: 6, backgroundColor: '#DAE1F2' },
    aksiFoto: { flex: 1, gap: spacing.sm },
}));
