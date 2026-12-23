import { useEffect, useRef, useState } from 'react';
import { router, usePage } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import { actionAllowed } from '../../lib/inertiaRoutes';
import ViewSwitch, { useRecordView } from '../../Components/ViewSwitch';
import { viewModes } from '../../../recordViews.mjs';
import AssetArt from './AssetArt';
import './assets.css';

const modes = viewModes.filter(([key]) => key !== 'table');
const storageKey = 'spbu.aset.tampilan';
const groups = [
    ['semua', 'Semua aset', 'cubes'],
    ['aktif', 'Digunakan', 'check'],
    ['nonaktif', 'Tidak digunakan', 'pause'],
];
const fields = [
    ['nama_aset', 'Nama aset'], ['jumlah', 'Jumlah'], ['harga', 'Harga'],
    ['tanggal_digunakan', 'Tanggal digunakan'], ['keterangan', 'Keterangan'],
];
const quantity = new Intl.NumberFormat('id-ID');
const price = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0, maximumFractionDigits: 6 });
const date = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function Asset({ item }) {
    return (
        <li>
            <a className="asset-item" href={item.url} aria-label={'Detail aset ' + item.nama}>
                <div className="asset-art" aria-hidden="true"><AssetArt name={item.nama} /></div>
                <div className="asset-name">
                    <h2>{item.nama}</h2>
                    <p>{item.keterangan || 'Tanpa keterangan'}</p>
                </div>
                <span className={'asset-state ' + (item.digunakan ? 'in-use' : 'idle')}>
                    {item.digunakan ? 'Digunakan' : 'Tidak digunakan'}
                </span>
                <dl className="asset-spec">
                    <div><dt>Jumlah</dt><dd>{quantity.format(item.jumlah)} unit</dd></div>
                    <div><dt>Harga</dt><dd>{price.format(item.harga)}</dd></div>
                </dl>
                <div className="asset-bottom">
                    <span title="Tanggal digunakan">
                        <i className="far fa-calendar-alt" aria-hidden="true" />
                        <span className="sr-only">Tanggal digunakan </span>
                        {item.tanggal ? <time dateTime={item.tanggal}>{date.format(new Date(item.tanggal))}</time> : '—'}
                    </span>
                    <strong>Detail <i className="fas fa-arrow-right" aria-hidden="true" /></strong>
                </div>
            </a>
        </li>
    );
}

export default function Index({ title, breadcrumbs, assets, summary, filter, createUrl, indexUrl }) {
    const { props } = usePage();
    const canCreate = !props.auth?.readOnly && actionAllowed(props, { url: createUrl });
    const [mode, switchView] = useRecordView(storageKey, modes);
    const [search, setSearch] = useState(filter.cari);
    const [pending, setPending] = useState(false);
    const timer = useRef(null);
    useEffect(() => () => clearTimeout(timer.current), []);

    function visit(changes, page = 1) {
        clearTimeout(timer.current);
        const params = { ...filter, cari: search.trim(), ...changes, page };
        router.get(indexUrl, params, {
            preserveState: true, preserveScroll: true, replace: true,
            onStart: () => setPending(true),
            onFinish: () => setPending(false),
        });
    }

    function type(value) {
        setSearch(value);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => visit({ cari: value.trim() }), 350);
    }

    function reset() {
        setSearch('');
        visit({ cari: '', status: 'semua' });
    }

    const { current_page: page, last_page: last, data: rows } = assets;
    const start = Math.max(1, Math.min(page - 2, last - 4));
    const ascending = filter.arah === 'asc';
    const filtered = filter.cari || filter.status !== 'semua';

    return (
        <AppLayout title={title}>
            <div className="asset-view">
                <header className="asset-heading">
                    <div>
                        <nav aria-label="Lokasi halaman">
                            <a href={props.urls.home}>Dashboard</a>
                            {breadcrumbs.map(b => <span key={b.label}><i className="fas fa-chevron-right" aria-hidden="true" /><a href={b.url}>{b.label}</a></span>)}
                        </nav>
                        <h1>{title}</h1>
                    </div>
                    <div className="asset-actions">
                        {canCreate && <a className="asset-add" href={createUrl}><i className="fas fa-plus" aria-hidden="true" />Tambah aset</a>}
                        <ViewSwitch view={mode} change={switchView} modes={modes} label="Tampilan aset" />
                    </div>
                </header>

                <div className="asset-metrics" role="group" aria-label="Filter status penggunaan">
                    {groups.map(([key, label, icon]) => (
                        <button type="button" key={key} className={'asset-metric ' + key}
                            aria-pressed={filter.status === key} onClick={() => visit({ status: key })}>
                            <span className="asset-symbol"><i className={'fas fa-' + icon} aria-hidden="true" /></span>
                            <span>
                                <span className="asset-label">{label}</span>
                                <strong>{quantity.format(summary[key].aset)} <small>aset</small></strong>
                                <span className="asset-units">{quantity.format(summary[key].unit)} unit</span>
                            </span>
                        </button>
                    ))}
                </div>

                <div className="asset-tools">
                    <label className="asset-query">
                        <i className="fas fa-search" aria-hidden="true" />
                        <input type="search" value={search} onChange={e => type(e.target.value)} maxLength={150}
                            onKeyDown={e => { if (e.key === 'Enter') visit({}); }}
                            placeholder="Cari nama, jumlah, atau keterangan" aria-label="Cari aset" />
                    </label>
                    <div className="asset-sort">
                        <select aria-label="Urutkan berdasarkan" value={filter.urut} onChange={e => visit({ urut: e.target.value })}>
                            {fields.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                        </select>
                        <button type="button" title={ascending ? 'Urutan naik, ubah ke turun' : 'Urutan turun, ubah ke naik'}
                            onClick={() => visit({ arah: ascending ? 'desc' : 'asc' })}>
                            <i className={'fas fa-sort-amount-' + (ascending ? 'up' : 'down')} aria-hidden="true" />
                        </button>
                    </div>
                    <select aria-label="Jumlah aset per halaman" value={filter.limit} onChange={e => visit({ limit: e.target.value })}>
                        {[10, 25, 50, 100].map(n => <option key={n} value={n}>{n} / halaman</option>)}
                    </select>
                </div>

                <div aria-busy={pending}>
                    {rows.length ? (
                        <ul className={'asset-results asset-' + mode + (assets.total === 1 ? ' asset-single' : '')}>
                            {rows.map(item => <Asset key={item.id} item={item} />)}
                        </ul>
                    ) : (
                        <div className="asset-empty">
                            <i className="fas fa-box-open" aria-hidden="true" />
                            <h2>{filtered ? 'Tidak ada aset yang cocok' : 'Belum ada aset'}</h2>
                            {(filtered || page > 1) && <button type="button" onClick={reset}>Tampilkan semua aset</button>}
                        </div>
                    )}
                </div>

                <footer className="asset-pager">
                    <span role="status">{pending ? 'Memuat aset…' : rows.length
                        ? `Menampilkan ${assets.from}–${assets.to} dari ${assets.total} aset` : '0 aset ditampilkan'}</span>
                    {last > 1 && <nav aria-label="Halaman aset">
                        <button type="button" aria-label="Sebelumnya" disabled={page <= 1} onClick={() => visit({}, page - 1)}>
                            <i className="fas fa-chevron-left" aria-hidden="true" />
                        </button>
                        {Array.from({ length: Math.min(last, 5) }, (_, i) => start + i).map(n => (
                            <button type="button" key={n} aria-current={page === n ? 'page' : undefined} onClick={() => visit({}, n)}>{n}</button>
                        ))}
                        <button type="button" aria-label="Berikutnya" disabled={page >= last} onClick={() => visit({}, page + 1)}>
                            <i className="fas fa-chevron-right" aria-hidden="true" />
                        </button>
                    </nav>}
                </footer>
            </div>
        </AppLayout>
    );
}
