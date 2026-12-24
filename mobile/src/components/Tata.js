import { Children, Fragment, createContext, isValidElement, useContext } from 'react';
import { FlatList, StyleSheet, View, useWindowDimensions } from 'react-native';
import { hitungTata, jumlahKolom, lebarIsi, lebarUbin, susunBaris } from '../utils/tata';
import { spacing } from '../theme';

/**
 * Tata letak tablet. Aturan yang berlaku untuk semua komponen di berkas ini:
 * di ponsel isinya diteruskan APA ADANYA (tanpa pembungkus tambahan), sehingga
 * tampilan ponsel tidak berubah.
 */
const LebarIsi = createContext(null);

/** Dipasang <Halaman> dan <DuaPanel> agar isinya tahu lebar yang tersedia. */
export const RuangIsi = LebarIsi.Provider;

/** `lebar` hanya perlu diisi bila dipanggil di luar <Halaman lebar>. */
export function useTata(lebar = false) {
    const { width, height } = useWindowDimensions();
    const { tablet, lanskap, layar } = hitungTata(width, height);
    const isi = useContext(LebarIsi) ?? lebarIsi(layar, lebar);

    return {
        tablet,
        lanskap,
        layar,
        isi,
        /** Jumlah kolom yang muat; selalu 1 di ponsel. */
        kolom: (opsi) => (tablet ? jumlahKolom(isi, opsi) : 1),
        /** Gaya lebar ubin menu untuk tablet; null di ponsel. */
        ubin: (opsi) => (tablet ? { width: lebarUbin(isi, jumlahKolom(isi, opsi)) } : null),
    };
}

// Fragment dibuka supaya tiap isinya dihitung sebagai satu sel. Kunci dari
// tingkat luar ikut disertakan agar tidak bentrok antar-fragment.
function ratakan(children, awalan = '') {
    return Children.toArray(children).flatMap((anak) => (
        isValidElement(anak) && anak.type === Fragment
            ? ratakan(anak.props.children, awalan + anak.key)
            : [{ kunci: awalan + (anak.key ?? anak), anak }]
    ));
}

/**
 * Kisi 2+ kolom untuk kartu atau isian form.
 *
 * Bawaannya per baris (urut kiri ke kanan, baris sejajar). `rapat` menumpuk
 * per kolom tanpa celah, untuk kartu yang tingginya sangat berbeda.
 */
export function Petak({ children, min, maks, dalamKartu, rapat }) {
    const kolom = useTata().kolom({ min, maks, dalamKartu });
    if (kolom === 1) return children;

    const sel = ratakan(children);
    if (rapat) {
        return (
            <View style={gaya.baris}>
                {Array.from({ length: kolom }, (_, k) => (
                    <View key={k} style={gaya.kolom}>
                        {sel.filter((_, i) => i % kolom === k).map((s) => <Fragment key={s.kunci}>{s.anak}</Fragment>)}
                    </View>
                ))}
            </View>
        );
    }

    return susunBaris(sel, kolom).map((baris, i) => (
        <View key={i} style={[gaya.baris, dalamKartu && gaya.renggang]}>
            {baris.map((s, k) => <View key={s?.kunci ?? 'kosong' + k} style={gaya.sel}>{s?.anak}</View>)}
        </View>
    ));
}

/**
 * Dua panel berdampingan: `kiri` lalu `kanan`. Di ponsel (atau tablet yang
 * terlalu sempit) keduanya bertumpuk dengan urutan yang sama.
 */
export function DuaPanel({ kiri, kanan }) {
    const { tablet, isi, kolom } = useTata();
    if (!tablet) return <>{kiri}{kanan}</>;

    const panel = [kiri, kanan].filter((p) => ratakan(p).length > 0);
    if (panel.length < 2 || kolom() === 1) return <View style={gaya.tunggal}>{panel[0]}{panel[1]}</View>;

    return (
        <RuangIsi value={lebarUbin(isi, 2)}>
            <View style={gaya.baris}>
                <View style={gaya.kolom}>{kiri}</View>
                <View style={gaya.kolom}>{kanan}</View>
            </View>
        </RuangIsi>
    );
}

/** FlatList yang menjadi 2–3 kolom di tablet. */
export function DaftarPetak({ data, renderItem, keyExtractor, ...props }) {
    const kolom = useTata().kolom({ maks: 3 });
    if (kolom === 1) return <FlatList data={data} renderItem={renderItem} keyExtractor={keyExtractor} {...props} />;

    return (
        <FlatList
            {...props}
            // numColumns tidak boleh berubah pada FlatList yang sama
            key={'kolom' + kolom}
            numColumns={kolom}
            columnWrapperStyle={gaya.baris}
            data={susunBaris(data ?? [], kolom).flat()}
            keyExtractor={(item, i) => (item ? keyExtractor(item, i) : 'kosong' + i)}
            renderItem={(info) => <View style={gaya.sel}>{info.item && renderItem(info)}</View>}
        />
    );
}

const gaya = StyleSheet.create({
    baris: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
    renggang: { gap: spacing.xl },
    kolom: { flex: 1, minWidth: 0, gap: spacing.md },
    sel: { flex: 1, minWidth: 0 },
    tunggal: { width: '100%', maxWidth: 780, alignSelf: 'center', gap: spacing.md },
});
