import { useMemo, useState } from 'react';
import { Text } from 'react-native';
import { Halaman, Card } from '../../components/ui';
import { BagianForm, KakiForm } from '../../components/Form';
import AngkaField from '../../components/AngkaField';
import SelectField from '../../components/SelectField';
import { Petak } from '../../components/Tata';
import { Procurement } from '../../api/endpoints';
import { rupiahRingkas } from '../../utils/format';
import { angkaPenuh, angkaPolos } from '../../utils/angka';
import { useTema, buatGaya } from '../../theme';

const METODE = [
    { value: 'hpp', label: 'Masuk HPP — PPN & PPBKB dikapitalisasi ke Persediaan' },
    { value: 'terpisah', label: 'Terpisah — PPN ke PPN Masukan, PPBKB ke Beban' },
];

/**
 * Penyesuaian pajak manual saat faktur Pertamina berbeda dari hasil hitungan
 * tarif. Semua nilai dikirim sebagai string 6 desimal.
 */
export default function PajakFormScreen({ route, navigation }) {
    const { styles } = useTema(gaya);
    const { id, pajak } = route.params;

    const [net, setNet] = useState(angkaPolos(pajak?.net_price));
    const [ppn, setPpn] = useState(angkaPolos(pajak?.ppn));
    const [ppbkb, setPpbkb] = useState(angkaPolos(pajak?.ppbkb));
    const [pph, setPph] = useState(angkaPolos(pajak?.pph));
    const [metode, setMetode] = useState(pajak?.metode_posting_pajak ?? 'hpp');
    const [proses, setProses] = useState(false);
    const [error, setError] = useState(null);

    const total = useMemo(() => {
        const jumlah = [net, ppn, ppbkb, pph]
            .map((v) => Number(v) || 0)
            .reduce((a, b) => a + b, 0);

        return jumlah.toFixed(6);
    }, [net, ppn, ppbkb, pph]);

    const kirim = async () => {
        if (proses) return;
        setError(null);
        setProses(true);
        try {
            await Procurement.pembelian.ubahPajak(id, {
                net_price: String(net).trim(),
                ppn: String(ppn).trim(),
                ppbkb: String(ppbkb).trim(),
                pph: String(pph).trim(),
                metode_posting_pajak: metode,
                // total sengaja tidak dikirim: server menjumlahkan sendiri
                // pada presisi penuh supaya tidak terpengaruh float klien
            });
            navigation.goBack();
        } catch (e) {
            setError(e);
        } finally {
            setProses(false);
        }
    };

    return (
        <Halaman judul="Ubah Pajak Pembelian" warna="oranye" keyboard
            form={{ ikon: ['calculator', 'receipt', 'cash'], pesan: 'Isi sesuai faktur. Total dijumlahkan otomatis.' }}>
            <BagianForm nomor={1} judul="Nilai faktur" pesan="Nilai tidak dipaksa cocok dengan persentase tarif." ikon="receipt" warna="hijau">
                <Petak dalamKartu>
                    <AngkaField label="Net Price *" value={net} onChangeText={setNet} editable={!proses} />
                    <AngkaField label="PPN *" ikon="receipt" warna="biru" value={ppn} onChangeText={setPpn} editable={!proses} />
                    <AngkaField label="PPBKB *" ikon="car" warna="oranye" value={ppbkb} onChangeText={setPpbkb} editable={!proses} />
                    <AngkaField label="PPh 22 *" ikon="document-text" warna="ungu" value={pph} onChangeText={setPph} editable={!proses} />
                </Petak>
            </BagianForm>

            <Card gradien="hijau">
                <Text style={styles.terang}>Total (pratinjau)</Text>
                <Text style={styles.total}>{rupiahRingkas(total)}</Text>
                <Text style={styles.terang}>Net + PPN + PPBKB + PPh</Text>
                {!!pajak?.tarif && (
                    <Text style={styles.terang}>
                        Tarif aktif: PPN {angkaPenuh(pajak.tarif.ppn)}% · PPBKB {angkaPenuh(pajak.tarif.ppbkb)}% · PPh {angkaPenuh(pajak.tarif.pph)}%
                    </Text>
                )}
            </Card>

            <BagianForm nomor={2} judul="Posting jurnal" ikon="book" warna="indigo">
                <SelectField
                    label="Metode Posting Pajak *"
                    value={metode}
                    options={METODE}
                    onChange={setMetode}
                    disabled={proses}
                    hint="Menentukan bagaimana PPN & PPBKB masuk ke jurnal keuangan."
                />
            </BagianForm>

            <KakiForm error={error?.message} label="Simpan Pajak" warna="oranye" onPress={kirim} loading={proses} />
        </Halaman>
    );
}

const gaya = buatGaya(() => ({
    terang: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: 'rgba(255,255,255,0.94)' },
    total: { fontSize: 25, fontWeight: '900', color: '#fff', letterSpacing: -0.5 },
}));
