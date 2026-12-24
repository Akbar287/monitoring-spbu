import { router } from '@inertiajs/react';
import { useState } from 'react';
import AppLayout from '../../Layouts/AppLayout';
import './alur-stok.css';
import { angkaPenuh, angkaRingkas } from '../../lib/angka.mjs';

// Desimal disembunyikan; angka lengkapnya muncul saat kursor diarahkan.
const mutlak = (nilai) => (typeof nilai === 'number' ? nilai.toFixed(6) : String(nilai ?? 0)).replace('-', '');
const liter = (nilai) => <span title={angkaPenuh(nilai)}>{angkaRingkas(nilai)}</span>;
const bertanda = (nilai) => <>{Number(nilai) > 0 ? '+' : Number(nilai) < 0 ? '−' : ''}{liter(mutlak(nilai))}</>;
const tanggalPanjang = (iso) =>
    new Date(iso + 'T00:00:00').toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const tanggalPendek = (iso) => new Date(iso + 'T00:00:00').toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

const LANGKAH = [
    ['terima', 'Diterima'],
    ['jual', 'Terjual'],
    ['tera', 'Tera'],
    ['transfer_masuk', 'Transfer masuk'],
    ['transfer_keluar', 'Transfer keluar'],
    ['ukur', 'Selisih ukur'],
    ['koreksi', 'Koreksi manual'],
    ['celah', 'Tanpa dokumen'],
];
const IKON = {
    terima: 'fa-truck',
    jual: 'fa-gas-pump',
    tera: 'fa-flask',
    transfer_masuk: 'fa-exchange-alt',
    transfer_keluar: 'fa-exchange-alt',
    ukur: 'fa-ruler-vertical',
    koreksi: 'fa-pen',
    celah: 'fa-exclamation-triangle',
};

function Persamaan({ data }) {
    const langkah = LANGKAH.filter(([k]) => ['terima', 'jual'].includes(k) || Number(data.total[k]) !== 0);
    return (
        <dl className="alur-sama">
            <div className="ujung"><dt>Stok awal</dt><dd>{liter(data.awal)}</dd></div>
            {langkah.map(([k, label]) => (
                <div key={k} className={k === 'celah' ? 'celah' : ''}><dt>{label}</dt><dd>{bertanda(data.total[k])}</dd></div>
            ))}
            <div className="ujung"><dt>Stok akhir</dt><dd>{liter(data.akhir)}</dd></div>
        </dl>
    );
}

function Dombak({ data, date }) {
    return (
        <section className="card alur-dombak">
            <div className="card-header">
                <h4>{data.nama}</h4>
                <span className="alur-ringkas">{liter(data.awal)} L → <b>{liter(data.akhir)} L</b></span>
            </div>
            <div className="card-body">
                <table className="alur-tabel">
                    <caption className="sr-only">Alur stok {data.nama}</caption>
                    <thead>
                        <tr><th>Waktu</th><th>Peristiwa</th><th>Dari → ke</th><th className="n">Masuk (L)</th><th className="n">Keluar (L)</th><th className="n">Saldo (L)</th></tr>
                    </thead>
                    <tbody>
                        <tr className="ujung">
                            <td colSpan={5}>
                                <b>Stok awal</b>
                                <small>{data.asal_awal ? 'Stok akhir ' + tanggalPendek(data.asal_awal) : 'Belum ada dokumen stok sebelum tanggal ini'}</small>
                            </td>
                            <td className="n" data-l="Saldo">{liter(data.awal)}</td>
                        </tr>
                        {data.baris.map((b) => {
                            const [hari, jam] = b.waktu.split(' ');
                            return (
                                <tr key={b.id} className={b.kelompok === 'celah' ? 'celah' : ''}>
                                    <td data-l="Waktu">
                                        {b.kelompok !== 'celah' && <b>{jam}</b>}
                                        <small>{b.shift}{hari !== date ? ', ' + tanggalPendek(hari) : ''}</small>
                                    </td>
                                    <td data-l="Peristiwa"><i className={'fas ' + IKON[b.kelompok]} aria-hidden="true" /> {b.peristiwa}</td>
                                    <td data-l="Dari → ke">
                                        {(b.dari || b.ke) && <span>{b.dari || 'Hasil ukur'} → {b.ke || 'Susut'}</span>}
                                        {b.rincian && <small>{b.rincian}</small>}
                                        {b.petugas && <small>Dicatat oleh {b.petugas}</small>}
                                    </td>
                                    <td className="n masuk" data-l="Masuk">{b.masuk ? liter(b.masuk) : ''}</td>
                                    <td className="n keluar" data-l="Keluar">{b.keluar ? liter(b.keluar) : ''}</td>
                                    <td className="n" data-l="Saldo">{liter(b.saldo)}</td>
                                </tr>
                            );
                        })}
                        {data.baris.length === 0 && <tr className="kosong"><td colSpan={6}>Tidak ada pergerakan. Saldo tetap.</td></tr>}
                        <tr className="ujung">
                            <td colSpan={5}>
                                <b>Stok akhir</b>
                                {data.ukur_tanpa_selisih > 0 && <small>{data.ukur_tanpa_selisih} pengukuran saat bongkar atau transfer tanpa selisih tidak ditampilkan</small>}
                            </td>
                            <td className="n" data-l="Saldo">{liter(data.akhir)}</td>
                        </tr>
                    </tbody>
                </table>
                {data.stok_sistem && (
                    <p className="alur-beda">Monitoring Stok mencatat {liter(data.stok_sistem)} L, berbeda {bertanda(Number(data.stok_sistem) - Number(data.akhir))} L dari alur dokumen ini.</p>
                )}
            </div>
        </section>
    );
}

export default function Show({ title, date, previousUrl, nextUrl, isFuture, lastDate, showBase, breadcrumbs = [], alur, backUrl }) {
    const [pilih, setPilih] = useState(alur.produk[0]?.id);
    const produk = alur.produk.find((p) => p.id === pilih) || alur.produk[0];
    const kosong = alur.jumlah_dokumen === 0;

    return (
        <AppLayout title={title}>
            <div className="section-header">
                <h1>{title}</h1>
                <div className="section-header-breadcrumb">
                    {breadcrumbs.map((b) => (
                        <div key={b.label} className="breadcrumb-item">{b.url ? <a href={b.url}>{b.label}</a> : b.label}</div>
                    ))}
                    <div className="breadcrumb-item">{tanggalPendek(date)}</div>
                </div>
            </div>

            <div className="section-body alur">
                <div className="alur-hari">
                    <h2>{tanggalPanjang(date)}</h2>
                    <nav aria-label="Pindah tanggal">
                        <a href={previousUrl} className="btn btn-light" aria-label="Hari sebelumnya"><i className="fas fa-chevron-left" aria-hidden="true" /></a>
                        <input type="date" className="form-control" aria-label="Pilih tanggal" defaultValue={date} key={date}
                            onChange={(e) => /^20\d\d-/.test(e.target.value) && router.visit(showBase + '/' + e.target.value)} />
                        <a href={nextUrl} className="btn btn-light" aria-label="Hari berikutnya"><i className="fas fa-chevron-right" aria-hidden="true" /></a>
                    </nav>
                </div>

                {kosong && (
                    <div className="alert alert-info">
                        <b>{isFuture ? 'Tanggal ini belum terjadi.' : 'Belum ada pergerakan stok pada tanggal ini.'}</b>{' '}
                        Saldo di bawah dibawa dari dokumen terakhir sebelumnya.
                        {lastDate && lastDate !== date && <> Dokumen stok terakhir: <a href={showBase + '/' + lastDate}>{tanggalPendek(lastDate)}</a>.</>}
                    </div>
                )}
                {alur.catatan.length > 0 ? (
                    <details className="alur-catatan" open={alur.catatan.length <= 3}>
                        <summary>{alur.catatan.length} hal perlu diperiksa</summary>
                        <ul>{alur.catatan.map((c, i) => <li key={i}>{c.teks}{c.liter && <b> {bertanda(c.liter)} L</b>}</li>)}</ul>
                    </details>
                ) : !kosong && (
                    <p className="alur-beres"><i className="fas fa-check" aria-hidden="true" /> Semua liter pada tanggal ini tercatat asal dan tujuannya.</p>
                )}

                <div className="alur-produk" role="group" aria-label="Pilih produk">
                    {alur.produk.map((p) => (
                        <button type="button" key={p.id} aria-pressed={p.id === produk.id} onClick={() => setPilih(p.id)}>
                            <span>{p.nama}</span><b>{liter(p.akhir)} L</b>
                        </button>
                    ))}
                </div>

                {produk ? <>
                    <Persamaan data={produk} />
                    {produk.dombak.map((d) => <Dombak key={d.id} data={d} date={date} />)}
                </> : <div className="alert alert-info">Belum ada dombak yang terhubung ke produk.</div>}

                <a href={backUrl} className="btn btn-primary"><i className="fas fa-arrow-left mr-1" aria-hidden="true" /> Kembali</a>
            </div>
        </AppLayout>
    );
}
