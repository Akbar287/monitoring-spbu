import { useState } from 'react';
import { Platform } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { KotakIsian, UbinJam } from './Isian';
import PanelPutar, { TeksNilai } from './PanelPutar';
import { useTema } from '../theme';

/**
 * Pemilih jam yang selalu menghasilkan string `HH:MM` — bentuk yang
 * divalidasi backend (`date_format:H:i,H:i:s`) untuk kolom jam kerja.
 */
export default function TimeField({ label, value, onChange, error, hint, disabled }) {
    const { skema } = useTema();
    const [buka, setBuka] = useState(false);

    const nilaiWaktu = (() => {
        const d = new Date();
        const [j, m] = String(value || '').split(':');
        d.setHours(Number(j) || 0, Number(m) || 0, 0, 0);
        return d;
    })();

    const pilih = (event, dipilih) => {
        if (Platform.OS === 'android') setBuka(false);
        if (event?.type === 'dismissed' || !dipilih) return;

        const j = String(dipilih.getHours()).padStart(2, '0');
        const m = String(dipilih.getMinutes()).padStart(2, '0');
        onChange(`${j}:${m}`);
    };

    return (
        <>
            <KotakIsian label={label} warna="oranye" ubin={<UbinJam value={value} />} terisi={!!value} error={error} hint={hint}
                fokus={buka} mati={disabled} onPress={() => setBuka(true)} nilaiBaca={value || 'Belum dipilih'}>
                <TeksNilai kosong="Pilih jam" ikon="time-outline">{value}</TeksNilai>
            </KotakIsian>

            {buka && (
                <PanelPutar onSelesai={() => setBuka(false)}>
                    <DateTimePicker
                        themeVariant={skema}
                        value={nilaiWaktu}
                        mode="time"
                        is24Hour
                        display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                        onChange={pilih}
                    />
                </PanelPutar>
            )}
        </>
    );
}
