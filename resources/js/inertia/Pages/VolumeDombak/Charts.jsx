import { useEffect, useRef } from 'react';
import { Chart } from 'chart.js/auto';
import { axisTime, HOUR, measure, timeLabel } from './data';

const animation = () => ({ duration: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 750 });

function chartTheme(canvas) {
    const styles = getComputedStyle(canvas);
    const color = (name) => styles.getPropertyValue(`--vd-${name}`).trim();

    return {
        grid: color('grid'),
        ticks: color('muted'),
        surface: color('surface'),
        tooltip: {
            backgroundColor: color('inset'),
            borderColor: color('line-strong'),
            titleColor: color('ink'),
            bodyColor: color('ink'),
            borderWidth: 1,
            padding: 12,
            cornerRadius: 10,
        },
    };
}

export function TrendChart({ points, color, unit, label, beginAtZero }) {
    const canvas = useRef(null);

    useEffect(() => {
        const first = points[0].x;
        const last = points[points.length - 1].x;
        const theme = chartTheme(canvas.current);
        const chart = new Chart(canvas.current, {
            type: 'line',
            data: {
                datasets: [{
                    data: points,
                    borderColor: color,
                    borderWidth: 2.6,
                    backgroundColor: ({ chart: { ctx, chartArea } }) => {
                        if (!chartArea) return `${color}26`;
                        const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
                        gradient.addColorStop(0, `${color}62`);
                        gradient.addColorStop(1, `${color}04`);
                        return gradient;
                    },
                    fill: true,
                    tension: 0.25,
                    cubicInterpolationMode: 'monotone',
                    pointBackgroundColor: color,
                    pointBorderColor: theme.surface,
                    pointRadius: points.length <= 40 ? 3.5 : 0,
                    pointHoverRadius: 6,
                }],
            },
            options: {
                parsing: false,
                responsive: true,
                maintainAspectRatio: false,
                animation: animation(),
                interaction: { mode: 'nearest', axis: 'x', intersect: false },
                scales: {
                    x: {
                        type: 'linear',
                        min: first === last ? first - HOUR / 2 : first,
                        max: first === last ? last + HOUR / 2 : last,
                        grid: { display: false },
                        border: { color: theme.grid },
                        ticks: { color: theme.ticks, maxTicksLimit: 6, maxRotation: 0, callback: (value) => axisTime(value, last - first > 24 * HOUR) },
                    },
                    y: {
                        beginAtZero,
                        grace: '10%',
                        grid: { color: theme.grid },
                        border: { display: false },
                        ticks: { color: theme.ticks, maxTicksLimit: 5, callback: (value) => measure(value) },
                    },
                },
                plugins: {
                    legend: { display: false },
                    decimation: { enabled: true, algorithm: 'min-max' },
                    tooltip: {
                        ...theme.tooltip,
                        callbacks: {
                            title: ([point]) => timeLabel(point.parsed.x),
                            label: (point) => measure(point.parsed.y, unit),
                        },
                    },
                },
            },
        });

        return () => chart.destroy();
    }, [points, color, unit, beginAtZero]);

    return <div className="vd-trend-canvas"><canvas ref={canvas} role="img" aria-label={label} /></div>;
}

export function ShareChart({ tanks }) {
    const canvas = useRef(null);

    useEffect(() => {
        const theme = chartTheme(canvas.current);
        const chart = new Chart(canvas.current, {
            type: 'doughnut',
            data: {
                labels: tanks.map(({ name }) => name),
                datasets: [{
                    data: tanks.map(({ volume }) => volume),
                    backgroundColor: tanks.map(({ color }) => color),
                    borderColor: theme.surface,
                    borderWidth: 3,
                    hoverOffset: 5,
                    spacing: 1,
                    borderRadius: 5,
                }],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                cutout: '76%',
                animation: animation(),
                layout: { padding: 7 },
                plugins: {
                    legend: { display: false },
                    tooltip: { ...theme.tooltip, callbacks: { label: (point) => measure(point.parsed, 'L') } },
                },
            },
        });

        return () => chart.destroy();
    }, [tanks]);

    return <canvas ref={canvas} role="img" aria-label="Komposisi volume BBM per tangki" />;
}
