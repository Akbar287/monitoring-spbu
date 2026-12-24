import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text } from 'react-native';
import { Halaman, Button, Card, Notice, Row } from '../../components/ui';
import AngkaField from '../../components/AngkaField';
import SelectField from '../../components/SelectField';
import { Petak } from '../../components/Tata';
import { Procurement } from '../../api/endpoints';
import { rupiahRingkas } from '../../utils/format';
import { angkaPenuh, angkaPolos } from '../../utils/angka';
import { spacing, useTema, buatGaya } from '../../theme';

const METODE = [
    { value: 'hpp', label: 'Masuk HPP — PPN & PPBKB dikapitalisasi ke Persediaan' },
    { value: 'terpisah', label: 'Terpisah — PPN ke PPN Masukan, PPBKB ke Beban' },
];

/**
 * Penyesuaian pajak manual saat faktur Pertamina berbeda dari hasil hitungan
 * tarif. Semua nilai dikirim sebagai string 6 desimal.
 */
export default function PajakFormScreen({ route, navigation }) {
    const { typography } = useTema();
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
        <Halaman judul={'Ubah Pajak Pembelian'} warna="oranye" keyboard>
                    {!!error && <Notice tone="danger">{error.message}</Notice>}

                    <Notice tone="warning">
                        Isi sesuai faktur. Nilai disimpan apa adanya sampai 6 angka di belakang koma,
                        tanpa dipaksa cocok dengan persentase tarif.
                    </Notice>

                    <Card>
                        <Petak dalamKartu>
                            <AngkaField label="Net Price *" value={net} onChangeText={setNet} editable={!proses} />
                            <AngkaField label="PPN *" value={ppn} onChangeText={setPpn} editable={!proses} />
                            <AngkaField label="PPBKB *" value={ppbkb} onChangeText={setPpbkb} editable={!proses} />
                            <AngkaField label="PPh 22 *" value={pph} onChangeText={setPph} editable={!proses} />
                        </Petak>
                    </Card>

                    <Card>
                        <Text style={typography.heading}>Total (pratinjau)</Text>
                        <Row label="Net + PPN + PPBKB + PPh" value={rupiahRingkas(total)} />
                        {!!pajak?.tarif && (
                            <Text style={typography.caption}>
                                Tarif aktif: PPN {angkaPenuh(pajak.tarif.ppn)}% · PPBKB {angkaPenuh(pajak.tarif.ppbkb)}% · PPh {angkaPenuh(pajak.tarif.pph)}%
                            </Text>
                        )}
                    </Card>

                    <Card>
                        <SelectField
                            label="Metode Posting Pajak *"
                            value={metode}
                            options={METODE}
                            onChange={setMetode}
                            disabled={proses}
                            hint="Menentukan bagaimana PPN & PPBKB masuk ke jurnal keuangan."
                        />
                    </Card>

                    <Button label="Simpan Pajak" onPress={kirim} loading={proses} />
                </Halaman>
    );
}

const gaya = buatGaya(({ colors }) => ({
    screen: { flex: 1, backgroundColor: colors.background },
    flex: { flex: 1 },
    isi: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
}));
