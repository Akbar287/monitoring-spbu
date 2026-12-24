import { Text } from 'react-native';
import { WadahIsian } from './Isian';
import Keping, { BarisKeping } from './Keping';
import { useTema } from '../theme';
import { rapikanTeks } from '../utils/angka';

/**
 * Pilihan ganda berbentuk keping. Cocok untuk daftar pendek seperti hari;
 * nilainya array of value.
 */
export default function MultiSelectField({ label, value = [], options = [], onChange, error, hint, disabled, warna = 'biru' }) {
    const { typography } = useTema();
    const terpilih = (Array.isArray(value) ? value : []).map(String);

    const alih = (v) => {
        const key = String(v);
        onChange(terpilih.includes(key) ? terpilih.filter((x) => x !== key) : [...terpilih, key]);
    };

    return (
        <WadahIsian label={label} terisi={terpilih.length > 0} error={error} hint={hint}>
            {options.length === 0 ? (
                <Text style={typography.muted}>Belum ada pilihan tersedia.</Text>
            ) : (
                <BarisKeping>
                    {options.map((o) => (
                        <Keping key={String(o.value)} jenis="checkbox" label={rapikanTeks(o.label)} warna={warna} mati={disabled}
                            aktif={terpilih.includes(String(o.value))} onPress={() => alih(o.value)} />
                    ))}
                </BarisKeping>
            )}
        </WadahIsian>
    );
}
