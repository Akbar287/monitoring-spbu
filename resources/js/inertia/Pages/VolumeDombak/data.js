import { useEffect, useState } from 'react';

export const HOUR = 3_600_000;
const wib = 'Asia/Jakarta';
const date = new Intl.DateTimeFormat('id-ID', { timeZone: wib, day: 'numeric', month: 'short', year: 'numeric' });
const shortDate = new Intl.DateTimeFormat('id-ID', { timeZone: wib, day: 'numeric', month: 'short' });
const clock = new Intl.DateTimeFormat('en-GB', { timeZone: wib, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const number = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 2 });

export function timestamp(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(value)) return NaN;

    const iso = value.replace(' ', 'T');
    return Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(iso) ? iso : `${iso}+07:00`);
}

export function timeLabel(value) {
    const time = typeof value === 'number' ? value : timestamp(value);
    return Number.isFinite(time) ? `${date.format(time)} · ${clock.format(time)} WIB` : '—';
}

export function axisTime(time, daily) {
    return (daily ? shortDate : clock).format(time);
}

export function numeric(value) {
    if (typeof value !== 'number' && (typeof value !== 'string' || value.trim() === '')) return null;

    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
}

export function measure(value, unit = '') {
    return value == null ? '—' : `${number.format(value)}${unit ? ` ${unit}` : ''}`;
}

export function useAtg(url, refresh, enabled = true) {
    const [result, setResult] = useState(null);

    useEffect(() => {
        if (!enabled) return undefined;

        const controller = new AbortController();
        fetch(url, { headers: { Accept: 'application/json' }, signal: controller.signal })
            .then((response) => {
                if (!response.ok) throw new Error(`ATG HTTP ${response.status}`);
                return response.json().then((data) => ({ data, syncIncomplete: response.headers.get('X-ATG-Sync') === 'incomplete' }));
            })
            .then(({ data, syncIncomplete }) => {
                if (!controller.signal.aborted) setResult({ url, refresh, data, syncIncomplete, error: false });
            })
            .catch(() => {
                if (controller.signal.aborted) return;
                setResult((previous) => ({ url, refresh, data: previous?.url === url ? previous.data : null, error: true }));
            });

        return () => controller.abort();
    }, [url, refresh, enabled]);

    const current = result?.url === url ? result : null;
    return {
        data: current?.data ?? null,
        syncIncomplete: current?.syncIncomplete ?? false,
        error: current?.error ?? false,
        loading: !enabled || current?.refresh !== refresh,
    };
}
