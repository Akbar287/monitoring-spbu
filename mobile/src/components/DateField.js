import { useState } from 'react';
import { Platform } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { KotakIsian, UbinKalender } from './Isian';
import PanelPutar, { TeksNilai } from './PanelPutar';
import { tanggalPanjang } from '../utils/format';
import { useTema } from '../theme';

/**
 * Pemilih tanggal yang selalu menghasilkan string `Y-m-d` — format yang
 * divalidasi backend (`date_format:Y-m-d`).
 */
export default function DateField({ label, value, onChange, error, hint, disabled }) {
    const { skema } = useTema();
    const [buka, setBuka] = useState(false);

    const nilaiTanggal = value ? new Date(`${value}T00:00:00`) : new Date();
    const teks = value ? tanggalPanjang(value) : '';

    const pilih = (event, dipilih) => {
        // Android menutup dialog sendiri; iOS memakai tampilan spinner inline
        if (Platform.OS === 'android') setBuka(false);
        if (event?.type === 'dismissed' || !dipilih) return;

        const y = dipilih.getFullYear();
        const m = String(dipilih.getMonth() + 1).padStart(2, '0');
        const d = String(dipilih.getDate()).padStart(2, '0');
        onChange(`${y}-${m}-${d}`);
    };

    return (
        <>
            <KotakIsian label={label} warna="merah" ubin={<UbinKalender value={value} />} terisi={!!value} error={error} hint={hint}
                fokus={buka} mati={disabled} onPress={() => setBuka(true)} nilaiBaca={teks || 'Belum dipilih'}>
                <TeksNilai kosong="Pilih tanggal" ikon="calendar-outline">{teks}</TeksNilai>
            </KotakIsian>

            {buka && (
                <PanelPutar onSelesai={() => setBuka(false)}>
                    <DateTimePicker
                        themeVariant={skema}
                        value={nilaiTanggal}
                        mode="date"
                        display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                        onChange={pilih}
                    />
                </PanelPutar>
            )}
        </>
    );
}
