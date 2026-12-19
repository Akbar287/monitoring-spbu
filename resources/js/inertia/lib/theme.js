import { useSyncExternalStore } from 'react';

function subscribe(onChange) {
    window.addEventListener('spbu-theme-change', onChange);
    return () => window.removeEventListener('spbu-theme-change', onChange);
}

export function useThemePreference() {
    return useSyncExternalStore(subscribe, () => window.spbuTheme.getPreference(), () => 'system');
}

export function useColorTheme() {
    return useSyncExternalStore(subscribe, () => window.spbuTheme.get(), () => 'light');
}
