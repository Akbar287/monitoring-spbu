import RecordTable from '../../Components/RecordTable';
import { useMemo, useState } from 'react';
import AppLayout from '../../Layouts/AppLayout';
import { useColorTheme } from '../../lib/theme';
import { ShareChart, TrendChart } from './Charts';
import { HOUR, measure, numeric, timeLabel, timestamp, useAtg } from './data';
import './volume-dombak.css';

const palettes = {
    light: ['#0576a8', '#107853', '#5c761b', '#a55510', '#7250af'],
    dark: ['#39c8ff', '#56e6a5', '#b0ed6d', '#ffb855', '#b9a3ff'],
};
const periods = [['24 Jam', 24], ['7 Hari', 168], ['30 Hari', 720], ['Semua', Infinity]];
const metrics = [
    { field: 'volume_l', label: 'Volume BBM', unit: 'L' },
    { field: 'tc_volume_l', label: 'Volume TC', unit: 'L', detail: 'Volume terkoreksi suhu' },
    { field: 'temp_c', label: 'Suhu BBM', unit: '°C' },
    { field: 'level_mm', label: 'Tinggi cairan', unit: 'mm' },
    { field: 'water', label: 'Air', unit: '', detail: 'Satuan ATG belum dikonfirmasi' },
];
const eventTypes = {
    deliveries: { label: 'Penerimaan BBM', icon: 'truck', empty: 'Belum ada catatan penerimaan dari ATG.' },
    alarms: { label: 'Alarm', icon: 'bell', empty: 'Belum ada catatan alarm dari ATG.' },
    syslog: { label: 'Log sistem', icon: 'list', empty: 'Belum ada catatan log sistem dari ATG.' },
};

function Icon({ name }) {
    return <i className={`fas fa-${name}`} aria-hidden="true" />;
}

function Notice({ resource, empty }) {
    if (resource.loading && resource.data === null) return <p className="vd-notice" role="status">Memuat data ATG…</p>;
    if (resource.error) {
        return <p className="vd-notice vd-notice-warning" role="status">
            {resource.data === null ? 'Data ATG tidak dapat dimuat. Coba muat ulang.' : 'Pembaruan gagal. Data sebelumnya masih ditampilkan.'}
        </p>;
    }
    return empty ? <p className="vd-notice">{empty}</p> : null;
}

function TankCard({ tank, active, onSelect }) {
    const reading = tank.reading;
    const difference = reading?.product != null && Number(reading.product) !== tank.product;

    return (
        <button type="button" className="vd-tank-card" aria-pressed={active} onClick={onSelect} style={{ '--tank-color': tank.color }}>
            <span className="vd-tank-top"><span className="vd-tank-tag">Tangki {tank.id}</span><Icon name="chart-line" /></span>
            <span className="vd-tank-art" aria-hidden="true">
                <span className="vd-tank-platform" />
                <span className="vd-tank-vessel"><span /></span>
            </span>
            <span className="vd-tank-product">{tank.name}</span>
            <span className="vd-tank-code">Produk {tank.product}{difference && <span> · Kode ATG {reading.product}</span>}</span>
            <span className="vd-tank-volume">{measure(tank.volume)} <small>L</small></span>
            <span className="vd-tank-detail">
                <span><Icon name="ruler-vertical" /> {measure(numeric(reading?.level_mm), 'mm')}</span>
                <span><Icon name="thermometer-half" /> {measure(numeric(reading?.temp_c), '°C')}</span>
            </span>
            <span className="vd-tank-time">{timeLabel(reading?.ts)}</span>
        </button>
    );
}

function MetricPanel({ metric, points, color, tankId, unavailable }) {
    const { field, label, unit, detail } = metric;
    const { min, max, latest, delta } = useMemo(() => {
        let first = null;
        let latest = null;
        let min = Infinity;
        let max = -Infinity;
        let count = 0;

        for (const { y } of points) {
            if (y === null) continue;

            first ??= y;
            latest = y;
            min = Math.min(min, y);
            max = Math.max(max, y);
            count += 1;
        }

        return { min, max, latest, delta: count > 1 ? latest - first : null };
    }, [points]);
    const chartLabel = unit ? `${label} Tangki ${tankId} (${unit}), waktu WIB` : `${label} Tangki ${tankId}, waktu WIB`;

    return (
        <section className="vd-panel vd-metric" aria-labelledby={`vd-metric-${field}`} style={{ '--tank-color': color }}>
            <div className="vd-panel-head">
                <div>
                    <h3 id={`vd-metric-${field}`}><span className="vd-dot" /> {label}</h3>
                    {detail && <p>{detail}</p>}
                </div>
                {latest !== null && <div className="vd-metric-latest">
                    <span>Terakhir</span>
                    <strong>{measure(latest, unit)}</strong>
                </div>}
            </div>
            {latest !== null ? <>
                <TrendChart points={points} color={color} unit={unit} label={chartLabel} beginAtZero={field === 'water'} />
                <dl className="vd-history-summary">
                    <div><dt>Minimum</dt><dd>{measure(min, unit)}</dd></div>
                    <div><dt>Maksimum</dt><dd>{measure(max, unit)}</dd></div>
                    <div><dt>Perubahan</dt><dd>{delta > 0 ? '+' : ''}{measure(delta, unit)}</dd></div>
                </dl>
            </> : unavailable ? <div className="vd-chart-placeholder" aria-hidden="true" />
                : <p className="vd-notice vd-chart-empty">Belum ada pembacaan untuk grafik ini.</p>}
        </section>
    );
}

function Analytics({ active, history, hours, setHours, palette, tanks, total, inventory }) {
    const readings = useMemo(() => (history.data ?? [])
        .filter((row) => Number(row?.tank) === active.id)
        .map((row) => ({ x: timestamp(row.ts), row }))
        .filter(({ x }) => Number.isFinite(x))
        .sort((a, b) => a.x - b.x), [history.data, active.id]);
    const series = useMemo(() => {
        const cutoff = readings.at(-1)?.x - hours * HOUR;
        const selected = readings.filter(({ x }) => x >= cutoff);

        return metrics.map((metric) => ({
            metric,
            points: selected.map(({ x, row }) => ({ x, y: numeric(row[metric.field]) })),
        }));
    }, [readings, hours]);
    const [volume, ...otherMetrics] = series;
    const volumeColor = palette.indexOf(active.color);
    const unavailable = readings.length === 0;

    return (
        <section className="vd-history" aria-labelledby="vd-history-title">
            <div className="vd-section-head vd-history-head" style={{ '--tank-color': active.color }}>
                <div>
                    <h2 id="vd-history-title">Grafik tangki</h2>
                    <p><span className="vd-dot" /> Tangki {active.id} · {active.name} · WIB</p>
                </div>
                <div className="vd-periods" role="group" aria-label="Rentang waktu semua grafik tangki">
                    {periods.map(([name, value]) => <button type="button" key={name} aria-pressed={hours === value} onClick={() => setHours(value)}>{name}</button>)}
                </div>
            </div>
            <Notice resource={history} empty={unavailable ? 'Belum ada riwayat untuk tangki ini.' : null} />
            <div className="vd-analytics">
                <MetricPanel {...volume} color={active.color} tankId={active.id} unavailable={unavailable} />
                <Composition tanks={tanks} total={total} inventory={inventory} />
            </div>
            <div className="vd-metric-grid">
                {otherMetrics.map((series, index) => (
                    <MetricPanel key={series.metric.field} {...series} color={palette[(volumeColor + index + 1) % palette.length]}
                        tankId={active.id} unavailable={unavailable} />
                ))}
            </div>
        </section>
    );
}

function Composition({ tanks, total, inventory }) {
    return (
        <section className="vd-panel vd-composition" aria-labelledby="vd-composition-title">
            <div className="vd-panel-head"><div><h2 id="vd-composition-title">Komposisi volume</h2><p>Porsi volume per tangki</p></div></div>
            {total > 0 ? <div className="vd-donut">
                <ShareChart tanks={tanks} />
                <div className="vd-donut-label" aria-hidden="true"><strong>{measure(total / 1000)}</strong><span>ribu liter</span></div>
            </div> : <Notice resource={inventory} empty="Belum ada volume untuk ditampilkan." />}
            <ul className="vd-legend">
                {tanks.map((tank) => (
                    <li key={tank.id} style={{ '--tank-color': tank.color }}>
                        <span><span className="vd-dot" /> {tank.name}</span>
                        <strong>{measure(tank.volume, 'L')}</strong>
                    </li>
                ))}
            </ul>
        </section>
    );
}

function Activity({ eventType, setEventType, activity, tanks }) {
    const [page, setPage] = useState(0);
    const isDelivery = eventType === 'deliveries';
    const rows = useMemo(() => (activity.data ?? []).filter(Boolean).slice().sort((a, b) =>
        timestamp(b.end_ts ?? b.ts) - timestamp(a.end_ts ?? a.ts)), [activity.data]);
    const pageSize = 8;
    const pageCount = Math.ceil(rows.length / pageSize);
    const currentPage = Math.min(page, Math.max(0, pageCount - 1));

    return (
        <section className="vd-panel vd-events" aria-labelledby="vd-events-title">
            <div className="vd-panel-head"><div><h2 id="vd-events-title">Aktivitas ATG</h2></div></div>
            <div className="vd-periods" role="group" aria-label="Jenis aktivitas">
                {Object.entries(eventTypes).map(([key, { label, icon }]) => (
                    <button type="button" key={key} aria-pressed={eventType === key} onClick={() => { setEventType(key); setPage(0); }}><Icon name={icon} /> {label}</button>
                ))}
            </div>
            <Notice resource={activity} empty={rows.length ? null : eventTypes[eventType].empty} />
            {rows.length > 0 && <>
                <div className="vd-table-scroll">
                    <RecordTable name="Volume Dombak" className="vd-table">
                        <thead><tr>
                            <th>{isDelivery ? 'Selesai (WIB)' : 'Waktu (WIB)'}</th>
                            <th>{isDelivery ? 'Tangki' : 'Kode'}</th>
                            <th>{isDelivery ? 'Volume diterima' : 'Pesan'}</th>
                        </tr></thead>
                        <tbody>{rows.slice(currentPage * pageSize, (currentPage + 1) * pageSize).map((row) => (
                            <tr key={row.id}>
                                <td>{timeLabel(row.end_ts ?? row.ts)}</td>
                                <td>{isDelivery ? `Tangki ${row.tank}${tanks[row.tank] ? ` · ${tanks[row.tank].name}` : ''}` : `${row.code1 ?? '—'} / ${row.code2 ?? '—'}`}</td>
                                <td>{isDelivery ? measure(numeric(row.delivered_l), 'L') : row.message || '—'}</td>
                            </tr>
                        ))}</tbody>
                    </RecordTable>
                </div>
                {pageCount > 1 && <div className="vd-pagination">
                    <span>Halaman {currentPage + 1} dari {pageCount}</span>
                    <button type="button" aria-label="Halaman sebelumnya" disabled={currentPage === 0} onClick={() => setPage(currentPage - 1)}><Icon name="chevron-left" /></button>
                    <button type="button" aria-label="Halaman berikutnya" disabled={currentPage + 1 >= pageCount} onClick={() => setPage(currentPage + 1)}><Icon name="chevron-right" /></button>
                </div>}
            </>}
        </section>
    );
}

export default function Index({ tanks, inventoryMenuUrl, dataUrls }) {
    const [tankId, setTankId] = useState(Number(Object.keys(tanks)[0]));
    const [hours, setHours] = useState(24);
    const [eventType, setEventType] = useState('deliveries');
    const [refresh, setRefresh] = useState(0);
    const inventory = useAtg(dataUrls.inventory, refresh);
    const status = useAtg(dataUrls.status, refresh);
    const history = useAtg(`${dataUrls.history}?tank=${tankId}`, refresh, !inventory.loading);
    const activity = useAtg(dataUrls[eventType], refresh);
    const busy = inventory.loading || status.loading || history.loading || activity.loading;
    const palette = palettes[useColorTheme()];

    const cards = useMemo(() => {
        const latest = new Map();
        for (const row of inventory.data ?? []) {
            const time = timestamp(row?.ts);
            const tank = Number(row?.tank);
            if (Number.isFinite(time) && (!latest.has(tank) || time > timestamp(latest.get(tank).ts))) latest.set(tank, row);
        }
        return Object.entries(tanks).map(([id, config], index) => {
            const reading = latest.get(Number(id));
            return { ...config, id: Number(id), color: palette[index % palette.length], reading, volume: numeric(reading?.volume_l) };
        });
    }, [inventory.data, tanks, palette]);
    const active = cards.find(({ id }) => id === tankId);
    const available = cards.filter(({ volume }) => volume !== null);
    const total = available.length ? available.reduce((sum, { volume }) => sum + volume, 0) : null;
    const latestReading = Math.max(...cards.map(({ reading }) => timestamp(reading?.ts)).filter(Number.isFinite));
    const site = cards.find(({ reading }) => reading?.site)?.reading.site;

    return (
        <AppLayout title="Volume Dombak">
            <div className="vd-dashboard">
                <nav className="vd-breadcrumb" aria-label="Navigasi halaman">
                    <a href={inventoryMenuUrl}>Manajemen Persediaan</a><Icon name="chevron-right" /><span aria-current="page">Volume Dombak</span>
                </nav>

                <header className="vd-hero">
                    <div className="vd-hero-content">
                        <div className="vd-hero-source"><Icon name="gas-pump" /> {site ? `ATG · SPBU ${site}` : 'Automatic Tank Gauge'}</div>
                        <h1>Volume Dombak</h1>
                        <div className="vd-total">
                            <span>Total volume terbaca</span>
                            <strong>{measure(total)} <small>L</small></strong>
                            <span>{available.length} dari {cards.length} tangki</span>
                        </div>
                    </div>
                    <div className="vd-hero-status">
                        <button type="button" className="vd-refresh" disabled={busy} onClick={() => setRefresh((count) => count + 1)}>
                            <Icon name={busy ? 'sync-alt fa-spin' : 'sync-alt'} /> {busy ? 'Memuat data…' : 'Muat ulang'}
                        </button>
                        <dl className="vd-status-list">
                            <div><span className="vd-status-icon"><Icon name="clock" /></span><div><dt>Pembacaan stok terakhir</dt><dd>{timeLabel(latestReading)}</dd></div></div>
                            <div><span className="vd-status-icon"><Icon name="heartbeat" /></span><div><dt>Sinyal ATG terakhir</dt><dd>{status.error ? 'Status ATG gagal diperbarui' : timeLabel(status.data?.last_heartbeat)}</dd></div></div>
                        </dl>
                    </div>
                </header>

                <section className="vd-tanks" aria-labelledby="vd-tanks-title">
                    <div className="vd-section-head"><h2 id="vd-tanks-title">Tangki BBM</h2><span>Pilih tangki untuk melihat grafik</span></div>
                    <Notice resource={inventory} empty={inventory.data && !available.length ? 'Belum ada volume terbaca dari ATG.' : null} />
                    {inventory.syncIncomplete && <p className="vd-notice vd-notice-warning" role="status">Sinkronisasi ATG belum lengkap. Pembacaan tersimpan dari database tetap ditampilkan.</p>}
                    <div className="vd-tank-grid">{cards.map((tank) => <TankCard key={tank.id} tank={tank} active={tank.id === tankId} onSelect={() => setTankId(tank.id)} />)}</div>
                </section>

                <Analytics active={active} history={history} hours={hours} setHours={setHours} palette={palette}
                    tanks={cards} total={total} inventory={inventory} />

                <Activity eventType={eventType} setEventType={setEventType} activity={activity} tanks={tanks} />
            </div>
        </AppLayout>
    );
}
