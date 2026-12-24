import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { Halaman, Button, Card, Field, Notice } from '../../components/ui';
import AngkaField from '../../components/AngkaField';
import DateField from '../../components/DateField';
import { Petak } from '../../components/Tata';
import { Procurement } from '../../api/endpoints';
import { rupiahRingkas } from '../../utils/format';
import { angkaPolos } from '../../utils/angka';
import { spacing, buatGaya } from '../../theme';
import { hariIni } from '../../utils/tanggal';

export default function PembayaranFormScreen({ route, navigation }) {
    const { id, bayar, sisa } = route.params;
    const ubah = !!bayar;

    const [tanggal, setTanggal] = useState(bayar?.tanggal ?? hariIni());
    const [noCek, setNoCek] = useState(bayar?.no_cek_bg ?? '');
    const [noRek, setNoRek] = useState(bayar?.no_rekening ?? '');
    const [namaRek, setNamaRek] = useState(bayar?.nama_rekening ?? '');
    const [total, setTotal] = useState(angkaPolos(bayar?.total_setoran));
    const [proses, setProses] = useState(false);
    const [error, setError] = useState(null);

    const kirim = async () => {
        if (proses) return;
        setError(null);
        setProses(true);
        try {
            const payload = {
                tanggal,
                no_cek_bg: noCek.trim(),
                no_rekening: noRek.trim(),
                nama_rekening: namaRek.trim(),
                // string, bukan angka — jaga 6 desimal
                total_setoran: String(total).trim(),
            };
            ubah
                ? await Procurement.pembayaran.ubah(id, bayar.id, payload)
                : await Procurement.pembayaran.buat(id, payload);
            navigation.goBack();
        } catch (e) {
            setError(e);
        } finally {
            setProses(false);
        }
    };

    return (
        <Halaman judul={ubah ? 'Ubah Pembayaran' : 'Catat Pembayaran'} warna="oranye" keyboard>
                    {!!error && <Notice tone="danger">{error.message}</Notice>}
                    {!ubah && !!sisa && (
                        <Notice tone="primary">Sisa tagihan saat ini: {rupiahRingkas(sisa)}</Notice>
                    )}

                    <Card>
                        <Petak dalamKartu>
                            <DateField label="Tanggal *" value={tanggal} onChange={setTanggal} disabled={proses}
                                error={error?.fieldError?.('tanggal')} />
                            <Field label="No. Cek / BG *" value={noCek} onChangeText={setNoCek} autoCapitalize="characters"
                                editable={!proses} error={error?.fieldError?.('no_cek_bg')} />
                            <Field label="No. Rekening *" value={noRek} onChangeText={setNoRek} keyboardType="number-pad"
                                editable={!proses} error={error?.fieldError?.('no_rekening')} />
                            <Field label="Nama Rekening *" value={namaRek} onChangeText={setNamaRek}
                                editable={!proses} error={error?.fieldError?.('nama_rekening')} />
                            <AngkaField
                                label="Total Setoran *"
                                value={total}
                                onChangeText={setTotal}
                                placeholder="mis. 100.000.000"
                                hint="Pemisah ribuan muncul otomatis. Pakai koma untuk desimal."
                                editable={!proses}
                                error={error?.fieldError?.('total_setoran')}
                            />
                        </Petak>
                    </Card>

                    <Button label={ubah ? 'Simpan Perubahan' : 'Simpan Pembayaran'} onPress={kirim} loading={proses}
                        disabled={!noCek.trim() || !String(total).trim()} />
                </Halaman>
    );
}

const gaya = buatGaya(({ colors }) => ({
    screen: { flex: 1, backgroundColor: colors.background },
    flex: { flex: 1 },
    isi: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxl },
}));
