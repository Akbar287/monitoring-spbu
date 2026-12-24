import { useAuth } from '../../auth/AuthContext';
import { boleh } from '../../auth/izin';
import { useState } from 'react';
import { Halaman, Field, Notice } from '../../components/ui';
import { BagianForm, KakiForm } from '../../components/Form';
import SelectField from '../../components/SelectField';
import { Procurement } from '../../api/endpoints';
import { useOpsi } from '../../master/OpsiContext';

export default function RencanaBaruScreen({ navigation }) {
    const { ambil } = useOpsi();
    const opsi = boleh(useAuth().user, 'opsi');
    const [spbuId, setSpbuId] = useState('');
    const [kode, setKode] = useState('');
    const [keterangan, setKeterangan] = useState('');
    const [proses, setProses] = useState(false);
    const [error, setError] = useState(null);

    const kirim = async () => {
        if (proses) return;
        setError(null);
        setProses(true);
        try {
            const hasil = await Procurement.perencanaan.buat({
                spbu_id: spbuId,
                kode_pembelian: kode.trim() || undefined,
                keterangan: keterangan.trim() || undefined,
            });
            // langsung buka dokumennya supaya baris produk bisa segera diisi
            navigation.replace('Dokumen', { id: hasil.id, tahap: 'perencanaan' });
        } catch (e) {
            setError(e);
        } finally {
            setProses(false);
        }
    };

    return (
        <Halaman judul="Rencana Pembelian Baru" warna="oranye" keyboard
            form={{ gambar: 'mobil', pesan: 'Mulai pesanan BBM. Produknya diisi setelah ini.' }}>
            {!opsi && <Notice tone="warning">Minta izin Lihat pada Pilihan Formulir untuk memilih SPBU.</Notice>}

            <BagianForm judul="Data rencana" ikon="clipboard" warna="oranye" urutan={1}>
                <SelectField
                    label="SPBU *"
                    value={spbuId}
                    options={ambil('spbu')}
                    onChange={setSpbuId}
                    error={error?.fieldError?.('spbu_id')}
                    disabled={proses}
                />
                <Field
                    label="Kode Pembelian"
                    value={kode}
                    onChangeText={setKode}
                    autoCapitalize="characters"
                    placeholder="Dibuat otomatis"
                    hint="Kosongkan untuk format otomatis: A-YYYYMMDD-n"
                    editable={!proses}
                />
                <Field
                    label="Keterangan"
                    value={keterangan}
                    onChangeText={setKeterangan}
                    multiline
                    editable={!proses}
                />
            </BagianForm>

            <KakiForm error={error && (error.fieldError?.('kode_pembelian') || error.message)} label="Buat Rencana" ikon="arrow-forward-circle"
                warna="oranye" onPress={kirim} loading={proses} siap={!!spbuId} />
        </Halaman>
    );
}
