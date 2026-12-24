import RecordTable from './RecordTable';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { displayValue, localPage } from '../lib/localPage.mjs';
import TeksAngka from './TeksAngka';

function Cell({ column, row }) {
    const isi = row[column.data];
    const enamDesimal = column.format === 'number' && /\.\d{6}$/.test(isi);
    const value = <TeksAngka nilai={enamDesimal ? isi : displayValue(isi, column.format)} label={column.label} />;
    if (column.raw) return <td dangerouslySetInnerHTML={{ __html: row[column.data] ?? '' }} />;
    if (column.data === 'detailUrl') return <td><a className="btn btn-success btn-sm" href={row.detailUrl}>Detail</a></td>;
    return <td>{column.link ? <a href={row[column.link]}>{value}</a> : value}</td>;
}

// Satu set kontrol untuk halaman Yajra (url) dan data lengkap dari Inertia (records).
export default function DataTable({ url, records, columns, name, heading }) {
    const [remote, setRemote] = useState({ rows: [], total: 0, filtered: 0 });
    const [loading, setLoading] = useState(!records);
    const [error, setError] = useState(null);
    const [page, setPage] = useState(0);
    const [perPage, setPerPage] = useState(10);
    const [searchInput, setSearchInput] = useState('');
    const [search, setSearch] = useState('');
    const [order, setOrder] = useState(() => {
        const preferred = columns.findIndex(c => c.defaultSort);
        if (preferred >= 0) return { col: preferred, dir: columns[preferred].defaultSort };
        const idx = columns.findIndex((c) => c.orderable !== false);
        return idx >= 0 ? { col: idx, dir: 'asc' } : null;
    });
    const { rows, total, filtered } = useMemo(() => records
        ? localPage(records, columns, search, order, page, perPage)
        : remote, [records, columns, search, order, page, perPage, remote]);
    const drawRef = useRef(0);

    // debounce pencarian 400ms
    useEffect(() => {
        if (searchInput === search) return;
        const t = setTimeout(() => {
            setSearch(searchInput);
            setPage(0);
        }, 400);
        return () => clearTimeout(t);
    }, [searchInput, search]);

    const params = useMemo(() => {
        if (!url) return null;
        const p = new URLSearchParams();
        p.set('draw', String(drawRef.current + 1));
        p.set('start', String(page * perPage));
        p.set('length', String(perPage));
        p.set('search[value]', search);
        p.set('search[regex]', 'false');
        if (order) {
            p.set('order[0][column]', String(order.col));
            p.set('order[0][dir]', order.dir);
        }
        columns.forEach((c, i) => {
            p.set(`columns[${i}][data]`, c.data);
            p.set(`columns[${i}][name]`, c.name || c.data);
            p.set(`columns[${i}][searchable]`, c.searchable === false ? 'false' : 'true');
            p.set(`columns[${i}][orderable]`, c.orderable === false ? 'false' : 'true');
            p.set(`columns[${i}][search][value]`, '');
            p.set(`columns[${i}][search][regex]`, 'false');
        });
        return p;
    }, [url, columns, page, perPage, search, order]);

    useEffect(() => {
        if (!url) return;
        const controller = new AbortController();
        const draw = ++drawRef.current;
        setLoading(true);
        setError(null);

        const sep = url.includes('?') ? '&' : '?';
        fetch(url + sep + params.toString(), {
            signal: controller.signal,
            credentials: 'same-origin',
            headers: {
                'X-Requested-With': 'XMLHttpRequest',
                Accept: 'application/json',
            },
        })
            .then((r) => {
                if (!r.ok) throw new Error('HTTP ' + r.status);
                return r.json();
            })
            .then((json) => {
                if (draw !== drawRef.current) return; // respons usang
                setRemote({ rows: json.data || [], total: json.recordsTotal ?? 0, filtered: json.recordsFiltered ?? 0 });
                setLoading(false);
            })
            .catch((e) => {
                if (e.name === 'AbortError') return;
                setError('Gagal memuat data. Periksa koneksi anda.');
                setLoading(false);
            });

        return () => controller.abort();
    }, [url, params]);

    const toggleSort = useCallback(
        (idx) => {
            if (columns[idx].orderable === false) return;
            setOrder((o) =>
                o && o.col === idx ? { col: idx, dir: o.dir === 'asc' ? 'desc' : 'asc' } : { col: idx, dir: 'asc' }
            );
            setPage(0);
        },
        [columns]
    );

    const lastPage = Math.max(0, Math.ceil(filtered / perPage) - 1);
    const from = filtered === 0 ? 0 : page * perPage + 1;
    const to = Math.min(filtered, (page + 1) * perPage);

    // jendela nomor halaman (maks 5)
    const pageNumbers = useMemo(() => {
        const start = Math.max(0, Math.min(page - 2, lastPage - 4));
        return Array.from({ length: Math.min(5, lastPage + 1) }, (_, i) => start + i);
    }, [page, lastPage]);

    const tools = (
        <div className="record-tools">
            <label className="record-search">
                <i className="fas fa-search" aria-hidden="true" />
                <input type="search" placeholder="Cari data…" aria-label="Cari data"
                    value={searchInput} onChange={e => setSearchInput(e.target.value)} />
            </label>
            {order && <>
                <select aria-label="Urutkan berdasarkan" value={order.col} onChange={e => toggleSort(Number(e.target.value))}>
                    {columns.map((c, i) => c.orderable !== false && <option key={i} value={i}>{c.label}</option>)}
                </select>
                <button type="button" aria-label={order.dir === 'asc' ? 'Urutan naik, ubah ke turun' : 'Urutan turun, ubah ke naik'}
                    onClick={() => toggleSort(order.col)}>
                    <i className={'fas fa-sort-amount-' + (order.dir === 'asc' ? 'up' : 'down')} aria-hidden="true" />
                </button>
            </>}
            <select aria-label="Jumlah data per halaman" value={perPage} onChange={e => {
                setPerPage(Number(e.target.value));
                setPage(0);
            }}>
                {[10, 25, 50, 100].map(n => <option key={n} value={n}>{n} / halaman</option>)}
            </select>
        </div>
    );

    return (
        <div className={records ? 'record-data record-local' : 'record-data'}>
            <RecordTable name={name} className="table table-hover" heading={heading} tools={tools} busy={loading}>
                <thead>
                    <tr>
                        {columns.map((c, i) => {
                            const sortable = c.orderable !== false;
                            const sorted = order && order.col === i;
                            return (
                                <th
                                    key={c.data + i}
                                    aria-sort={sorted ? (order.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                                    onClick={() => toggleSort(i)}
                                    style={sortable ? { cursor: 'pointer', whiteSpace: 'nowrap' } : { whiteSpace: 'nowrap' }}
                                >
                                    {c.label}
                                    {sortable && (
                                        <i
                                            className={`fas ${sorted ? (order.dir === 'asc' ? 'fa-sort-up' : 'fa-sort-down') : 'fa-sort'} ml-2`}
                                            style={{ opacity: sorted ? 1 : 0.3 }}
                                        ></i>
                                    )}
                                </th>
                            );
                        })}
                    </tr>
                </thead>
                <tbody>
                    {error && (
                        <tr>
                            <td colSpan={columns.length} className="text-center text-danger py-4">
                                {error}
                            </td>
                        </tr>
                    )}
                    {!error && rows.length === 0 && !loading && (
                        <tr>
                            <td colSpan={columns.length} className="text-center text-muted py-4">
                                Tidak ada data yang tersedia
                            </td>
                        </tr>
                    )}
                    {!error &&
                        rows.map((row, ri) => (
                            <tr key={ri}>
                                {columns.map((c, ci) => <Cell key={ci} column={c} row={row} />)}
                            </tr>
                        ))}
                </tbody>
            </RecordTable>

            <div className="d-flex flex-wrap justify-content-between align-items-center mt-2" style={{ gap: 12 }}>
                <span className="text-muted" role="status" style={{ fontSize: 13 }}>
                    Menampilkan {from}–{to} dari {filtered} data
                    {filtered !== total ? ` (difilter dari ${total})` : ''}
                </span>
                <nav aria-label="Halaman data">
                    <ul className="pagination pagination-sm mb-0">
                        <li className={`page-item ${page === 0 ? 'disabled' : ''}`}>
                            <button className="page-link" type="button" aria-label="Sebelumnya" onClick={() => setPage(page - 1)} disabled={page === 0}>
                                <i className="fas fa-chevron-left"></i>
                            </button>
                        </li>
                        {pageNumbers.map((n) => (
                            <li key={n} className={`page-item ${n === page ? 'active' : ''}`}>
                                <button className="page-link" type="button" onClick={() => setPage(n)}>
                                    {n + 1}
                                </button>
                            </li>
                        ))}
                        <li className={`page-item ${page >= lastPage ? 'disabled' : ''}`}>
                            <button className="page-link" type="button" aria-label="Berikutnya" onClick={() => setPage(page + 1)} disabled={page >= lastPage}>
                                <i className="fas fa-chevron-right"></i>
                            </button>
                        </li>
                    </ul>
                </nav>
            </div>
        </div>
    );
}
