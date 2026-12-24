import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import Isian from '../../Components/Isian';
import LembarForm, { Bagian } from '../../Components/LembarForm';
import PageHeading from '../../Components/PageHeading';
import { rapikanTeks } from '../../lib/angka.mjs';
import AppLayout from '../../Layouts/AppLayout';

// Proses Penerimaan BBM dari File LO (port stok/penerimaan/show.blade +
// blok JS `penerimaan.show`): per dombak isi tinggi sebelum/setelah ->
// /master/dombak/konversi/api -> volume; Volume Aktual = Σ(penerimaan -
// sebelumnya), Selisih = aktual - dibeli. Payload store identik dgn form lama
// (array sejajar per dombak + tanggal/jam kerja/jam penerimaan).
export default function Process({ title, breadcrumbs = [], backUrl, action, info = [], dombakRows = [], jamKerjaOptions = [], volumeDibeli, api }) {

    const now = new Date();
    const pad = (n) => (n < 10 ? '0' + n : n);
    const { data, setData, post, processing, errors, transform } = useForm({
        tanggal: `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`,
        jam_kerja_id: '',
        jam_penerimaan: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    });

    const [rows, setRows] = useState(
        dombakRows.map((d) => ({ ...d, tinggiSebelum: '', tinggiSetelah: '', alokasi: '', volSebelum: '0', volPenerimaan: '0' }))
    );

    const pf = (v) => parseFloat(String(v ?? '').replace(/,/g, '')) || 0;
    const totalAktual = rows.reduce((t, r) => t + (pf(r.volPenerimaan) - pf(r.volSebelum)), 0);
    const selisih = totalAktual - pf(volumeDibeli);

    const konversi = (dombakId, tinggi) =>
        fetch(api.konversi + '?' + new URLSearchParams({ dombak_id: dombakId, tinggi }), {
            credentials: 'same-origin',
            headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        }).then((r) => r.json());

    const onTinggiBlur = (i, field) => {
        const r = rows[i];
        const tinggi = field === 'tinggiSebelum' ? r.tinggiSebelum : r.tinggiSetelah;
        if (tinggi === '') return;
        konversi(r.id, tinggi)
            .then((res) => {
                if (res.status == 200 && res.data != null) {
                    setRows((rs) =>
                        rs.map((row, j) =>
                            j === i ? { ...row, [field === 'tinggiSebelum' ? 'volSebelum' : 'volPenerimaan']: res.data.volume } : row
                        )
                    );
                }
            })
            .catch((err) => console.error(err));
    };

    const setRow = (i, k, v) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));

    const submit = (e) => {
        e.preventDefault();
        transform((d) => ({
            ...d,
            dombak_id: rows.map((r) => r.id),
            tinggi_dombak_sebelumnya: rows.map((r) => r.tinggiSebelum),
            tinggi_dombak_setelahnya: rows.map((r) => r.tinggiSetelah),
            alokasi_dombak: rows.map((r) => r.alokasi),
            volume_sebelumnya: rows.map((r) => r.volSebelum),
        }));
        post(action, { preserveScroll: true });
    };

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />
            <LembarForm judul={title} errors={errors} processing={processing} onSubmit={submit} backUrl={backUrl} simpan="Simpan Penerimaan">
                <Bagian judul="Informasi LO dan rencana" ikon="truck" urut={1} warna="biru">
                    <dl className="f3-info">
                        {info.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{rapikanTeks(f.value) ?? '-'}</dd></div>)}
                    </dl>
                </Bagian>

                {rows.map((r, i) => (
                    <Bagian key={r.id} judul={`Dombak: ${r.nama}`} ikon="database" urut={i + 2}>
                        {[['tinggiSebelum', 'Tinggi Dombak Sebelumnya (cm)'], ['tinggiSetelah', 'Tinggi Dombak Setelahnya (cm)']].map(([k, label]) => (
                            <Isian key={k} id={`${k}-${i}`} label={label} tipe="angka" presisi desimal={1} min={r.min} max={r.max}
                                value={r[k]} onChange={(v) => setRow(i, k, v)} onBlur={() => onTinggiBlur(i, k)} />
                        ))}
                        <Isian id={`alokasi-${i}`} label="Alokasi Dombak (liter)" tipe="angka" lebar={2} value={r.alokasi} onChange={(v) => setRow(i, 'alokasi', v)} />
                        <Isian label="Volume Sebelumnya (liter)" tipe="angka" lebar={2} value={r.volSebelum} readOnly />
                        <Isian label="Volume Penerimaan (liter)" tipe="angka" lebar={2} value={r.volPenerimaan} readOnly />
                    </Bagian>
                ))}

                <Bagian judul="Penerimaan" ikon="clipboard-check" urut={rows.length + 2} warna="hijau">
                    <Isian name="tanggal" label="Tanggal" tipe="date" value={data.tanggal} onChange={(v) => setData('tanggal', v)} />
                    <Isian name="jam_penerimaan" label="Jam Penerimaan" tipe="time" value={data.jam_penerimaan} onChange={(v) => setData('jam_penerimaan', v)} />
                    <Isian name="jam_kerja_id" label="Jam Kerja" tipe="select" lebar={6} value={data.jam_kerja_id} opsi={jamKerjaOptions} onChange={(v) => setData('jam_kerja_id', v)} />
                    <Isian label="Volume Dibeli (liter)" tipe="angka" lebar={2} value={volumeDibeli} readOnly />
                    <Isian label="Volume Aktual (liter)" tipe="angka" lebar={2} value={totalAktual.toFixed(6)} readOnly />
                    <Isian label="Loss/Profit (liter)" tipe="angka" lebar={2} value={selisih.toFixed(6)} readOnly />
                </Bagian>
            </LembarForm>
        </AppLayout>
    );
}
