import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { Card, Halaman, Loading, Notice, Row } from '../../components/ui';
import { BagianForm, KakiForm } from '../../components/Form';
import Ionicons from '@expo/vector-icons/Ionicons';
import AngkaField from '../../components/AngkaField';
import { angkaRingkas } from '../../utils/angka';
import SelectField from '../../components/SelectField';
import DateField from '../../components/DateField';
import { Petak } from '../../components/Tata';
import { Persediaan, Totalisator } from '../../api/endpoints';
import { useOpsi } from '../../master/OpsiContext';
import { useTema } from '../../theme';

/**
 * Buka shift totalisator.
 *
 * Alurnya dibuat berurutan supaya cepat di lapangan: pilih dombak → nozzle →
 * sisanya (tanggal, shift, angka awal) terisi otomatis dari shift sebelumnya.
 * Angka awal dikunci bila sudah terbawa, agar tidak salah ketik.
 */
export default function TotalisatorFormScreen({ navigation }) {
    const { colors, typography } = useTema();
    const { ambil: ambilOpsi } = useOpsi();

    const [dombakList, setDombakList] = useState(null);
    const [nozzleList, setNozzleList] = useState([]);
    const [dombakId, setDombakId] = useState('');
    const [nozzleId, setNozzleId] = useState('');
    const [saran, setSaran] = useState(null);
    const [form, setForm] = useState({ tanggal: '', jam_kerja_id: '', stand_meter_awal: '' });
    const [proses, setProses] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        Persediaan.dombak().then((d) => setDombakList(d.items)).catch(() => setDombakList([]));
    }, []);

    const pilihDombak = async (id) => {
        setDombakId(id);
        setNozzleId('');
        setSaran(null);
        setForm({ tanggal: '', jam_kerja_id: '', stand_meter_awal: '' });
        try {
            const d = await Totalisator.nozzle(id);
            setNozzleList(d.items);
        } catch {
            setNozzleList([]);
        }
    };

    const pilihNozzle = async (id) => {
        setNozzleId(id);
        setError(null);
        try {
            const s = await Totalisator.saran(id);
            setSaran(s);
            setForm({
                tanggal: s.tanggal,
                jam_kerja_id: s.jam_kerja_id ?? '',
                stand_meter_awal: s.stand_meter_awal,
            });
        } catch (e) {
            setError(e);
        }
    };

    const set = (k, v) => setForm((f) => ({ ...f, [k]: v }));

    const kirim = async () => {
        if (proses) return;
        setError(null);
        setProses(true);
        try {
            const hasil = await Totalisator.simpan({
                nozzle_id: nozzleId,
                dombak_id: dombakId,
                jam_kerja_id: form.jam_kerja_id,
                tanggal: form.tanggal,
                stand_meter_awal: form.stand_meter_awal,
            });
            navigation.replace('TotalisatorDetail', { id: hasil.id });
        } catch (e) {
            setError(e);
        } finally {
            setProses(false);
        }
    };

    if (!dombakList) return <Halaman judul="Totalisator" warna="pink"><Loading /></Halaman>;

    const siap = dombakId && nozzleId && form.tanggal && form.jam_kerja_id && form.stand_meter_awal !== '';

    return (
        <Halaman judul="Buka Shift Totalisator" warna="pink" keyboard
            form={{ gambar: 'stasiun', pesan: 'Pilih dombak dan nozzle, sisanya terisi dari shift sebelumnya.' }}>
            <BagianForm nomor={1} judul="Dombak & nozzle" ikon="git-branch" warna="teal">
                <Petak dalamKartu>
                    <SelectField label="Dombak *" value={dombakId} onChange={pilihDombak}
                        options={dombakList} disabled={proses} />
                    <SelectField label="Nozzle *" value={nozzleId} onChange={pilihNozzle}
                        options={nozzleList} disabled={proses || !dombakId}
                        hint={dombakId ? `${nozzleList.length} nozzle melayani dombak ini.` : 'Pilih dombak lebih dulu.'} />
                </Petak>
            </BagianForm>

            {!!saran && (
                <>
                    <Notice tone={saran.awal_terkunci ? 'success' : 'warning'}>{saran.catatan}</Notice>

                    {!!saran.sebelumnya && (
                        <Card tone="abu">
                            <Text style={typography.heading}>Shift sebelumnya</Text>
                            <Row label="Tanggal" value={saran.sebelumnya.tanggal} />
                            <Row label="Shift" value={saran.sebelumnya.jam_kerja} />
                            <Row label="Angka akhir" value={angkaRingkas(saran.sebelumnya.stand_meter_akhir)} />
                        </Card>
                    )}

                    <BagianForm nomor={2} urutan={1} judul="Data shift" ikon="speedometer" warna="pink">
                        <Petak dalamKartu>
                            <DateField label="Tanggal *" value={form.tanggal}
                                onChange={(v) => set('tanggal', v)} disabled={proses} />
                            <SelectField cepat label="Shift *" value={form.jam_kerja_id}
                                onChange={(v) => set('jam_kerja_id', v)} options={ambilOpsi('jam_kerja')} disabled={proses} />
                            <AngkaField
                                label="Angka meter awal *"
                                value={String(form.stand_meter_awal)}
                                onChangeText={(v) => set('stand_meter_awal', v)}
                                editable={!proses && !saran.awal_terkunci}
                                akhir={saran.awal_terkunci && <Ionicons name="lock-closed" size={18} color={colors.textMuted} />}
                                hint={saran.awal_terkunci
                                    ? 'Terkunci — nilainya harus sama dengan angka akhir shift sebelumnya.'
                                    : 'Isi manual. Pakai koma untuk desimal.'}
                            />
                        </Petak>
                    </BagianForm>
                </>
            )}

            <KakiForm error={error && (error.fieldError?.('stand_meter_awal') || error.fieldError?.('tanggal') || error.message)}
                label="Buka Shift" ikon="play-circle" warna="pink" siap={!!siap} loading={proses} onPress={kirim}
                catatan="Angka akhir diisi belakangan lewat halaman detail, saat shift ditutup." />
        </Halaman>
    );
}
