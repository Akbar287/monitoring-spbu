import { useState } from 'react';
import {
    Pressable,
    StatusBar,
    useWindowDimensions,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    Text,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Constants from 'expo-constants';
import { Button, Field, Notice } from '../components/ui';
import { useAuth } from '../auth/AuthContext';
import { BASE_URL, cekKoneksi } from '../api/client';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Langit, Miniatur } from '../components/Dimensi';
import { useTata } from '../components/Tata';
import PilihanTema from '../components/PilihanTema';
import { radius, spacing, useTema, buatGaya } from '../theme';

export default function LoginScreen() {
    const { colors, typography, styles } = useTema(gaya);
    const { height } = useWindowDimensions();
    const { tablet, lanskap } = useTata();
    const berdampingan = tablet && lanskap;
    const { masuk } = useAuth();
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [lihatPassword, setLihatPassword] = useState(false);
    const [proses, setProses] = useState(false);
    const [error, setError] = useState(null);
    const [menguji, setMenguji] = useState(false);
    const [hasilUji, setHasilUji] = useState(null);

    const ujiKoneksi = async () => {
        setMenguji(true);
        setHasilUji(null);
        setHasilUji(await cekKoneksi());
        setMenguji(false);
    };

    const kirim = async () => {
        if (proses) return;
        setError(null);

        if (!username.trim() || !password) {
            setError({ message: 'Username dan password wajib diisi.' });
            return;
        }

        setProses(true);
        try {
            await masuk(username.trim(), password);
            // navigasi berpindah sendiri lewat perubahan state auth di RootNavigator
        } catch (e) {
            setError(e);
        } finally {
            setProses(false);
        }
    };

    const kepala = (
        <View style={styles.header}>
            <Text style={styles.judul}>{NAMA_APLIKASI}</Text>
            <Text style={styles.slogan}>Operasional SPBU</Text>
            <Miniatur jenis="stasiun" style={{ width: Math.max(152, Math.min(height * 0.32, berdampingan ? 400 : 280)) }} />
        </View>
    );

    const formulir = (
        <>
            <View style={styles.kartu}>
                <View>
                    <Text style={typography.title}>Selamat datang</Text>
                    <Text style={typography.muted}>Masuk dengan akun pegawai Anda.</Text>
                </View>
                {!!error && (
                    <Notice tone="danger">
                        {error.fieldError?.('username') || error.message}
                    </Notice>
                )}

                <Field
                    label="Username" ikon="person-outline" autoComplete="username"
                    value={username}
                    onChangeText={setUsername}
                    placeholder="mis. MGSJ-001"
                    autoCapitalize="characters"
                    autoCorrect={false}
                    returnKeyType="done"
                    editable={!proses}
                />

                <Field
                    label="Password" ikon="lock-closed-outline" autoComplete="current-password"
                    akhir={
                        <Pressable onPress={() => setLihatPassword(v => !v)} accessibilityRole="button"
                            accessibilityLabel={lihatPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                            hitSlop={10} style={styles.toggle}>
                            <Ionicons name={lihatPassword ? 'eye-off-outline' : 'eye-outline'} size={21} color={colors.primary} />
                        </Pressable>
                    }
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Kata sandi"
                    secureTextEntry={!lihatPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="go"
                    onSubmitEditing={kirim}
                    editable={!proses}
                />

                <Button label="Masuk" onPress={kirim} loading={proses} />
                <PilihanTema />
            </View>

            {!!hasilUji && (
                <Notice tone={hasilUji.ok ? 'success' : 'danger'}>{hasilUji.pesan}</Notice>
            )}

            <View style={styles.kaki}>
                <Text style={styles.server} numberOfLines={1}>
                    Server: {BASE_URL}
                </Text>
                <Text style={styles.uji} onPress={menguji ? undefined : ujiKoneksi}>
                    {menguji ? 'Menguji koneksi…' : 'Tes koneksi ke server'}
                </Text>
            </View>
        </>
    );

    return (
        <LinearGradient
            colors={colors.login}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.screen}
        >
            <StatusBar barStyle="light-content" />
            <Langit />
            <SafeAreaView style={styles.flex}>
            <KeyboardAvoidingView
                style={styles.flex}
                behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            >
                <ScrollView contentContainerStyle={[styles.isi, berdampingan && styles.isiLebar]} keyboardShouldPersistTaps="handled">
                    {berdampingan ? (
                        <View style={styles.baris}>
                            <View style={styles.sisi}>{kepala}</View>
                            <View style={[styles.sisi, styles.sisiForm]}>{formulir}</View>
                        </View>
                    ) : <>{kepala}{formulir}</>}
                </ScrollView>
                </KeyboardAvoidingView>
            </SafeAreaView>
        </LinearGradient>
    );
}

// nama diambil dari app.json supaya tidak ada dua sumber kebenaran
const NAMA_APLIKASI = Constants.expoConfig?.name ?? 'SPBU';

const gaya = buatGaya(({ colors }) => ({
    screen: { flex: 1 },
    flex: { flex: 1 },
    isi: { flexGrow: 1, justifyContent: 'center', alignSelf: 'center', width: '100%', maxWidth: 492,
        paddingVertical: spacing.xl, paddingHorizontal: spacing.lg, gap: spacing.md },
    isiLebar: { maxWidth: 1040 },
    baris: { flexDirection: 'row', alignItems: 'center', gap: spacing.xxl },
    sisi: { flex: 1 },
    sisiForm: { gap: spacing.md },
    header: { alignItems: 'center', gap: spacing.xs },
    judul: { fontSize: 26, letterSpacing: -0.5, fontWeight: '900', color: '#fff' },
    kartu: {
        backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.xl, gap: spacing.lg,
        boxShadow: colors.bayanganLogin,
    },
    toggle: { width: 30, height: 40, justifyContent: 'center', alignItems: 'center' },
    kaki: { gap: spacing.xs, marginTop: spacing.md },
    slogan: { fontSize: 14, color: colors.atasGradienRedup },
    server: { fontSize: 12, textAlign: 'center', color: colors.atasGradienRedup },
    uji: { fontSize: 13, paddingVertical: spacing.sm, textAlign: 'center', color: '#fff', fontWeight: '800' },
}));
