import { useThemePreference } from '../lib/theme';

const choices = [
    ['light', 'Terang', 'sun'],
    ['dark', 'Gelap', 'moon'],
    ['system', 'Sistem', 'desktop'],
];

export default function ThemeSwitch() {
    const current = useThemePreference();
    return (
        <div className="theme-picker" role="group" aria-label="Tema tampilan">
            {choices.map(([value, label, icon]) => (
                <button type="button" key={value} title={label} aria-label={label}
                    aria-pressed={current === value} onClick={() => window.spbuTheme.set(value)}>
                    <i className={'fas fa-' + icon} aria-hidden="true" />
                </button>
            ))}
        </div>
    );
}
