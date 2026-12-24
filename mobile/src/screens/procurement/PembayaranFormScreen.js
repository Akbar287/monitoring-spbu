import { useState } from 'react';
import { Halaman, Field, Notice } from '../../components/ui';
import { BagianForm, KakiForm } from '../../components/Form';
import AngkaField from '../../components/AngkaField';
import DateField from '../../components/DateField';
import { Petak } from '../../components/Tata';
import { Procurement } from '../../api/endpoints';
import { rupiahRingkas } from '../../utils/format';
import { angkaPolos } from '../../utils/angka';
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
        <Halaman judul={ubah ? 'Ubah Pembayaran' : 'Catat Pembayaran'} warna="oranye" keyboard
            form={{ ikon: ['card', 'cash', 'receipt'], pesan: 'Catat cek atau transfer sesuai bukti pembayaran.' }}>
            {!ubah && !!sisa && (
                <Notice tone="primary">Sisa tagihan saat ini: {rupiahRingkas(sisa)}</Notice>
            )}

            <BagianForm nomor={1} judul="Nilai pembayaran" ikon="cash" warna="hijau">
                <Petak dalamKartu>
                    <DateField label="Tanggal *" value={tanggal} onChange={setTanggal} disabled={proses}
                        error={error?.fieldError?.('tanggal')} />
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
            </BagianForm>

            <BagianForm nomor={2} judul="Cek & rekening" ikon="card" warna="biru">
                <Petak dalamKartu>
                    <Field label="No. Cek / BG *" value={noCek} onChangeText={setNoCek} autoCapitalize="characters"
                        editable={!proses} error={error?.fieldError?.('no_cek_bg')} />
                    <Field label="No. Rekening *" value={noRek} onChangeText={setNoRek} keyboardType="number-pad"
                        editable={!proses} error={error?.fieldError?.('no_rekening')} />
                    <Field label="Nama Rekening *" ikon="person" warna="ungu" value={namaRek} onChangeText={setNamaRek}
                        editable={!proses} error={error?.fieldError?.('nama_rekening')} />
                </Petak>
            </BagianForm>

            <KakiForm error={error?.message} label={ubah ? 'Simpan Perubahan' : 'Simpan Pembayaran'} warna="oranye" onPress={kirim} loading={proses}
                siap={!!(noCek.trim() && String(total).trim())} />
        </Halaman>
    );
}
