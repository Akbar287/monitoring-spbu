import { router, useForm } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import Isian, { Saklar } from '../../Components/Isian';
import LembarForm, { Bagian, Catatan } from '../../Components/LembarForm';
import AppLayout from '../../Layouts/AppLayout';
import { PageHeader, fmt } from './common';

const receiptKeys = ['waktu_penerimaan', 'nomor_mobil_tangki', 'nomor_pnbp', 'truk_berwenang', 'density_15_pnbp', 'density_penerimaan', 'suhu_penerimaan', 'volume_pnbp', 'volume_diterima', 'catatan_penerimaan'];
const inputTime = v => v ? v.replace(' ', 'T').slice(0, 16) : '';

function Conversion({ density, suhu, baseUrl, pnbp }) {
    const [result, setResult] = useState(null);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    useEffect(() => {
        const controller = new AbortController();
        setResult(null); setError(''); setLoading(false);
        if (density === '' || suhu === '' || density == null || suhu == null) return () => controller.abort();
        setLoading(true);
        const timer = setTimeout(async () => {
            try {
                const params = new URLSearchParams({ density: String(density).replace(',', '.'), suhu: String(suhu).replace(',', '.') });
                const response = await fetch(`${baseUrl}/astm/lookup?${params}`, { signal: controller.signal, credentials: 'same-origin', headers: { Accept: 'application/json' } });
                const payload = await response.json();
                if (!response.ok) throw new Error(Object.values(payload.errors || {}).flat()[0] || 'Konversi ASTM belum dapat dimuat.');
                setResult(payload);
            } catch (e) {
                if (e.name !== 'AbortError') setError(e.message);
            } finally { if (!controller.signal.aborted) setLoading(false); }
        }, 300);
        return () => { clearTimeout(timer); controller.abort(); };
    }, [density, suhu, baseUrl]);
    const diff = result && pnbp !== undefined && pnbp !== '' ? Number((Number(result.density_15) - Number(String(pnbp).replace(',', '.'))).toFixed(4)) : null;
    return <div className="km-result" aria-live="polite">
        <span className="d-block text-muted">Density standar 15 °C (ASTM)</span>
        {loading ? 'Mencari nilai ASTM…' : error ? <span className="text-danger">{error}</span> : result ? <><strong>{fmt(result.density_15)}</strong> g/cm³ <small className="text-muted">· PDF halaman {result.halaman}</small></> : 'Isi density observed dan suhu untuk melihat hasil.'}
        {diff !== null && <div className={Math.abs(diff) > .00500001 ? 'text-danger' : ''}>Selisih density c = b − a: <b>{fmt(diff)}</b> g/cm³{Math.abs(diff) > .00500001 ? ' · Melebihi batas 0,005; penerimaan harus ditolak sesuai formulir.' : ''}</div>}
    </div>;
}

export default function Form({ title, record, pemeriksaan, tahap = 'pagi', action, method = 'post', dombak, baseUrl, today, identitas = {}, identitasDiperiksa = false }) {
    const isPagi = tahap === 'pagi';
    const [ready, setReady] = useState(!!record || identitasDiperiksa);
    const initial = isPagi ? {
        dombak_id: record?.dombak_id ?? identitas.dombak_id ?? '', tanggal: record?.tanggal ?? identitas.tanggal ?? today,
        jam_awal: record?.jam_awal?.slice(0, 5) ?? '06:00', density_awal: record?.density_awal ?? '',
        suhu_awal: record?.suhu_awal ?? '', tinggi_air: record?.tinggi_air ?? '', catatan: record?.catatan ?? '',
    } : tahap === 'penerimaan' ? Object.fromEntries(receiptKeys.map(k => [k,
        k === 'waktu_penerimaan' ? inputTime(pemeriksaan?.[k]) : pemeriksaan?.[k] ?? (k === 'truk_berwenang' ? true : ''),
    ])) : {
        waktu_akhir: inputTime(pemeriksaan?.waktu_akhir), density_akhir: pemeriksaan?.density_akhir ?? '',
        suhu_akhir: pemeriksaan?.suhu_akhir ?? '', catatan_akhir: pemeriksaan?.catatan_akhir ?? '',
    };
    const { data, setData, post, put, errors, processing } = useForm(initial);
    const selected = dombak.find(d => d.id === data.dombak_id);
    const changeIdentity = (key, value) => { setReady(false); setData(key, value); };
    const input = (key, label, props = {}) => <Isian key={key} name={key} label={label + (props.required ? ' *' : '')} lebar={2} value={data[key]} onChange={v => setData(key, v)} {...props} />;
    const numeric = { tipe: 'angka', presisi: true, required: true };
    const dicatat = dombak.map(d => ({ value: d.id, label: `${d.nama} · SPBU ${d.nomor_spbu}` }));
    if (record && !dombak.some(d => d.id === record.dombak_id)) dicatat.push({ value: record.dombak_id, label: record.nama_dombak });
    const nama = isPagi ? 'Pagi' : tahap === 'penerimaan' ? 'Penerimaan' : 'Akhir';
    const noteKey = isPagi ? 'catatan' : `catatan_${tahap}`;
    const submit = e => {
        e.preventDefault();
        if (!ready) {
            router.get(`${baseUrl}/create`, { dombak_id: data.dombak_id, tanggal: data.tanggal });
            return;
        }
        method === 'put' ? put(action) : post(action);
    };
    return <AppLayout title={title}><PageHeader title={title} baseUrl={baseUrl} />
        <LembarForm judul={title} errors={errors} processing={processing} onSubmit={submit} backLabel="Kembali"
            backUrl={record ? `${baseUrl}/${record.kualitas_minyak_id}` : baseUrl}
            simpan={ready ? `Simpan Density ${nama}` : 'Buka Catatan Harian'} ikonSimpan={ready ? 'save' : 'arrow-right'}
            nonaktif={ready ? !record && (!selected || !selected.nama_produk) : !data.dombak_id || !data.tanggal}
            alasan={ready ? 'Produk dombak belum terhubung.' : 'Pilih tanggal dan dombak.'}>
            <Catatan>Density Pagi, Penerimaan, dan Akhir dicatat serta disetujui secara terpisah. Persetujuan Pagi tetap mengizinkan pemeriksaan berikutnya pada tanggal yang sama.</Catatan>
            <Bagian judul="Identitas catatan harian" ikon="clipboard-list" urut={1}>
                <Isian name="dombak_id" label="Dombak / No. Tangki *" tipe="select" kosong="Pilih dombak" required disabled={!!record}
                    value={record?.dombak_id ?? data.dombak_id} opsi={dicatat} onChange={v => changeIdentity('dombak_id', v)} />
                <Isian name="tanggal" label="Tanggal Catatan *" tipe="date" value={record?.tanggal ?? data.tanggal} readOnly={!!record} required onChange={v => changeIdentity('tanggal', v)} />
                <Isian label="No. SPBU" value={record?.nomor_spbu ?? selected?.nomor_spbu} readOnly hint="Diambil dari master dombak." />
                <Isian label="Produk" value={record?.nama_produk ?? selected?.nama_produk} readOnly hint="Diambil dari relasi persediaan dombak." />
                {selected && !selected.nama_produk && !record && <Catatan warna="oranye" ikon="exclamation-triangle">Produk dombak belum terhubung secara tunggal. Lengkapi master persediaan sebelum mencatat.</Catatan>}
                {!ready && <p>Jika pemeriksaan Pagi sudah ada, Anda akan diarahkan ke catatan tersebut untuk menambah Penerimaan atau Akhir.</p>}
            </Bagian>

            {ready && <>
                <Bagian judul={isPagi ? 'Pagi · Sebelum penerimaan' : tahap === 'penerimaan' ? 'Penerimaan · Dari mobil tangki' : 'Akhir · Dua jam setelah penerimaan'}
                    ket="Density dalam g/cm³, suhu dalam °C. Density observed mengikuti tabel per 0,001; suhu per 0,5 °C."
                    ikon={isPagi ? 'sun' : tahap === 'penerimaan' ? 'truck' : 'flask'} urut={2} warna={isPagi ? 'oranye' : tahap === 'penerimaan' ? 'biru' : 'ungu'}>
                    {isPagi ? <>
                        {input('jam_awal', 'Jam', { tipe: 'time', required: true, lebar: 3 })}
                        {input('density_awal', 'Density observed (hidrometer)', { ...numeric, lebar: 3, placeholder: 'Contoh: 0,726' })}
                        {input('suhu_awal', 'Suhu observed (°C)', { ...numeric, lebar: 3, placeholder: 'Contoh: 31,5' })}
                        {input('tinggi_air', 'Tinggi air tangki pendam (pasta air) · cm', { ...numeric, lebar: 3, placeholder: '0' })}
                        <Conversion density={data.density_awal} suhu={data.suhu_awal} baseUrl={baseUrl} />
                    </> : tahap === 'penerimaan' ? <>
                        {input('waktu_penerimaan', 'Tanggal dan Jam Penerimaan', { tipe: 'datetime-local', required: true, lebar: 6 })}
                        {input('nomor_mobil_tangki', 'No. Mobil Tangki', { required: true, maxLength: 32, lebar: 3 })}
                        {input('nomor_pnbp', 'No. PNBP', { required: true, maxLength: 64, lebar: 3 })}
                        {input('density_15_pnbp', 'a · Density std 15 °C pada PNBP', { ...numeric, placeholder: 'Contoh: 0,7393' })}
                        {input('density_penerimaan', 'Density observed (hidrometer)', { ...numeric, placeholder: 'Contoh: 0,726' })}
                        {input('suhu_penerimaan', 'Suhu observed (°C)', numeric)}
                        <Conversion density={data.density_penerimaan} suhu={data.suhu_penerimaan} pnbp={data.density_15_pnbp} baseUrl={baseUrl} />
                        <Saklar name="truk_berwenang" lebar={6} label="Truk berwenang" ket={data.truk_berwenang ? 'Berwenang mengirim BBM' : 'Tidak berwenang; penerimaan harus ditolak'}
                            checked={data.truk_berwenang} onChange={v => setData('truk_berwenang', v)} />
                        {input('volume_pnbp', 'Volume PNBP (liter) · opsional', { tipe: 'angka', lebar: 3, hint: 'Isi bersama volume diterima untuk memeriksa batas selisih 0,15%.' })}
                        {input('volume_diterima', 'Volume diterima (liter) · opsional', { tipe: 'angka', lebar: 3 })}
                    </> : <>
                        <p>Penerimaan terkait: <b>{pemeriksaan?.nomor_mobil_tangki}</b> · PNBP <b>{pemeriksaan?.nomor_pnbp}</b> · {pemeriksaan?.waktu_penerimaan?.replace('T', ' ').slice(0,16)}. Persetujuan Penerimaan tidak mengunci pengisian Akhir.</p>
                        {input('waktu_akhir', 'Tanggal dan Jam Pemeriksaan Akhir', { tipe: 'datetime-local', required: true, lebar: 6 })}
                        {input('density_akhir', 'Density observed pasca penerimaan', { ...numeric, lebar: 3, placeholder: 'Contoh: 0,726' })}
                        {input('suhu_akhir', 'Suhu observed pasca penerimaan (°C)', { ...numeric, lebar: 3 })}
                        <Conversion density={data.density_akhir} suhu={data.suhu_akhir} baseUrl={baseUrl} />
                    </>}
                </Bagian>
                <Bagian judul="Catatan dan tindak lanjut" ikon="file-alt" urut={3} warna="pink"
                    ket="1 kaleng sampel per kompartemen. Tolak penerimaan jika truk tidak berwenang, selisih density lebih dari 0,005 g/cm³, atau selisih volume lebih dari 0,15%.">
                    {input(noteKey, `Catatan ${nama} (opsional)`, { tipe: 'textarea', lebar: 6, maxLength: 4000 })}
                </Bagian>
            </>}
        </LembarForm>
    </AppLayout>;
}
