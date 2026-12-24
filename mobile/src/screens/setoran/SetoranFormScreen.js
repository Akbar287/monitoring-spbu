import { useEffect, useState } from 'react';
import { StyleSheet, Text } from 'react-native';
import { Card, Halaman, Loading, Notice, Row } from '../../components/ui';
import { BagianForm, KakiForm, PilihKartu } from '../../components/Form';
import { Syarat } from '../../components/Isian';
import SelectField from '../../components/SelectField';
import DateField from '../../components/DateField';
import { Petak } from '../../components/Tata';
import { Setoran } from '../../api/endpoints';
import { useOpsi } from '../../master/OpsiContext';
import { rupiah } from '../../utils/format';
import { useTema } from '../../theme';
import { rapikanTeks } from '../../utils/angka';
import { hariIni } from '../../utils/tanggal';

/** Buka setoran baru: pilih shift lalu centang stand meter yang ikut. */
export default function SetoranFormScreen({ navigation }) {
    const { typography } = useTema();
    const { ambil } = useOpsi();

    const [spbuId, setSpbuId] = useState('');
    const [jamKerjaId, setJamKerjaId] = useState('');
    const [tanggal, setTanggal] = useState(hariIni());
    const [tersedia, setTersedia] = useState(null);
    const [dipilih, setDipilih] = useState([]);
    const [proses, setProses] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        const spbu = ambil('spbu');
        if (spbu.length === 1 && !spbuId) setSpbuId(spbu[0].value);
    }, [ambil, spbuId]);

    // muat stand meter tiap kali tanggal / shift berubah
    useEffect(() => {
        if (!tanggal || !jamKerjaId) { setTersedia(null); return; }
        setTersedia(undefined);
        setDipilih([]);
        Setoran.standMeterTersedia(tanggal, jamKerjaId)
            .then((d) => setTersedia(d.items))
            .catch(() => setTersedia([]));
    }, [tanggal, jamKerjaId]);

    const alih = (id) => setDipilih((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));

    const totalTerpilih = (tersedia || [])
        .filter((s) => dipilih.includes(s.value))
        .reduce((a, s) => a + Number(s.total || 0), 0);

    const kirim = async () => {
        if (proses) return;
        setError(null);
        setProses(true);
        try {
            const hasil = await Setoran.buat({
                spbu_id: spbuId,
                jam_kerja_id: jamKerjaId,
                tanggal,
                stand_meter_id: dipilih,
            });
            navigation.replace('SetoranDetail', { id: hasil.penjualan_id });
        } catch (e) {
            setError(e);
        } finally {
            setProses(false);
        }
    };

    const siap = spbuId && jamKerjaId && tanggal && dipilih.length > 0;

    return (
        <Halaman judul="Buka Setoran" warna="hijau" keyboard
            form={{ gambar: 'stasiun', pesan: 'Pilih shift, lalu tandai stand meter yang ikut disetor.' }}>
            <Syarat terisi={dipilih.length} />
            <BagianForm nomor={1} judul="Shift setoran" ikon="time" warna="ungu">
                <Petak dalamKartu>
                    <SelectField label="SPBU *" value={spbuId} onChange={setSpbuId} options={ambil('spbu')} disabled={proses} />
                    <DateField label="Tanggal *" value={tanggal} onChange={setTanggal} disabled={proses} />
                    <SelectField cepat label="Jam Kerja *" value={jamKerjaId} onChange={setJamKerjaId}
                        options={ambil('jam_kerja')} disabled={proses} />
                </Petak>
            </BagianForm>

            {tersedia === undefined && <Card><Loading label="Mencari stand meter…" /></Card>}

            {Array.isArray(tersedia) && (
                <BagianForm nomor={2} urutan={0} judul={`Stand meter (${tersedia.length})`} pesan="Tekan kartu untuk memilih." ikon="speedometer" warna="pink">
                    {tersedia.length === 0 ? (
                        <Notice tone="warning">
                            Tidak ada stand meter pada tanggal & shift ini yang belum dipakai setoran.
                            Catat totalisator lebih dulu.
                        </Notice>
                    ) : (
                        <Petak dalamKartu>{tersedia.map((s) => (
                            <PilihKartu key={s.value} label={`${s.nozzle} ${s.produk}`} aktif={dipilih.includes(s.value)} mati={proses}
                                onPress={() => alih(s.value)}>
                                <Text style={typography.heading}>{s.nozzle} · {s.produk}</Text>
                                <Text style={typography.caption}>{rapikanTeks(`${s.stand_meter_awal} → ${s.stand_meter_akhir}`)}</Text>
                                <Row label="Liter" value={`${s.liter} L`} />
                                <Row label="Harga jual" value={rupiah(s.harga_jual)} />
                                <Row label="Total" value={rupiah(s.total)} />
                                {!s.is_confirmation && (
                                    <Notice tone="warning">Totalisator ini belum dikonfirmasi.</Notice>
                                )}
                                {!s.harga_jual && (
                                    <Notice tone="danger">Produk belum punya harga berlaku.</Notice>
                                )}
                            </PilihKartu>
                        ))}</Petak>
                    )}
                </BagianForm>
            )}

            {dipilih.length > 0 && (
                <Card gradien="hijau">
                    <Text style={styles.labelTerang}>{dipilih.length} stand meter dipilih</Text>
                    <Text style={styles.angka}>{rupiah(totalTerpilih.toFixed(6))}</Text>
                </Card>
            )}

            <KakiForm error={error?.message} label="Buka Setoran" ikon="lock-open" warna="hijau" siap={!!siap} loading={proses} onPress={kirim}
                catatan="Total penjualan dihitung server dari liter × harga berlaku, presisi 6 desimal." />
        </Halaman>
    );
}

const styles = StyleSheet.create({
    labelTerang: { fontSize: 13, color: 'rgba(255,255,255,0.9)', fontWeight: '600' },
    angka: { fontSize: 22, fontWeight: '800', color: '#fff' },
});
