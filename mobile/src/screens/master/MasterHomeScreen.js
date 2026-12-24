import { Pressable, Text, View } from 'react-native';
import { IkonTimbul } from '../../components/Dimensi';
import { Halaman, Notice } from '../../components/ui';
import { useTata } from '../../components/Tata';
import { grupKelola } from '../../auth/izin';
import { GRUP } from '../../master/registry';
import { useOpsi } from '../../master/OpsiContext';
import { useAuth } from '../../auth/AuthContext';
import { ditekan, radius, spacing, useTema, buatGaya } from '../../theme';

/**
 * Beranda modul kelola data: dua kelompok — Master Data dan Konfigurasi —
 * mengikuti pembagian menu di aplikasi web. Tiap resource punya warnanya
 * sendiri (didefinisikan di registry) supaya mudah dikenali sekilas.
 */
export default function MasterHomeScreen({ navigation }) {
    const { colors, aksen, typography, styles } = useTema(gaya);
    const { error } = useOpsi();
    const { user } = useAuth();
    const { ubin } = useTata(true);

    return (
        <Halaman
            judul="Kelola Data"
            subjudul={`${user?.nama ?? ''} · data acuan & konfigurasi SPBU`}
            warna="ungu"
            kembali={false}
            lebar
        >
            {!!error && (
                <Notice tone="danger">
                    Daftar pilihan gagal dimuat: {error.message}. Form mungkin tampil tanpa opsi.
                </Notice>
            )}

            {grupKelola(user, GRUP).map((grup) => (
                <View key={grup.judul} style={styles.grup}>
                    <View>
                        <Text style={typography.heading}>{grup.judul}</Text>
                        <Text style={typography.caption}>{grup.deskripsi}</Text>
                    </View>

                    <View style={styles.grid}>
                        {grup.items.map((r) => {
                            const a = aksen[r.warna] || aksen.indigo;

                            return (
                                <Pressable
                                    key={r.key}
                                    style={({ pressed }) => [
                                        styles.tile,
                                        ubin({ min: 195, maks: 5 }),
                                        { backgroundColor: colors.surface, borderColor: a.solid + '2e' },
                                        pressed && ditekan,
                                    ]}
                                    onPress={() => (r.layar
                                    ? navigation.navigate(r.layar, r.params || {})
                                    : navigation.navigate('MasterList', { resource: r.key }))}
                                >
                                    <IkonTimbul nama={r.ikon} warna={r.warna} />
                                    <Text style={[styles.tileJudul, { color: a.teks }]}>{r.label}</Text>
                                    <Text style={styles.tileKeterangan} numberOfLines={2}>{r.deskripsi}</Text>
                                </Pressable>
                            );
                        })}
                    </View>
                </View>
            ))}
        </Halaman>
    );
}

const gaya = buatGaya(({ bayangan, typography }) => ({
    grup: { gap: spacing.md },
    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
    tile: {
        width: '47.5%',
        borderRadius: radius.lg,
        borderWidth: 1,
        padding: spacing.lg,
        gap: spacing.xs,
        ...bayangan.kartu,
    },
    tileJudul: { marginTop: spacing.sm, fontSize: 15, fontWeight: '800' },
    tileKeterangan: { ...typography.caption },
}));
