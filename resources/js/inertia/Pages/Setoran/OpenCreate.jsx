import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import Isian from '../../Components/Isian';
import LembarForm, { Bagian, Catatan } from '../../Components/LembarForm';
import PageHeading from '../../Components/PageHeading';
import AppLayout from '../../Layouts/AppLayout';

// Tambah Open Penjualan — port blok `setoran.open.create` custom.js.
// Baris "Stand Meter #n" dinamis (+/-). Pilih nozzle -> GET
// /api/setoran/open-penjualan/create {nozzle_id,tanggal,spbu_id,jam_kerja_id}
// -> isi stand meter awal/akhir, atau alert: belum dicatat / nozzle tak ada.
// Server hanya memakai nozzle_id[] (+header); stand meter dibaca ulang di DB.
export default function OpenCreate({ title, breadcrumbs = [], backUrl, action, spbuOptions = [], jamKerjaOptions = [], nozzleOptions = [], api }) {
    const { data, setData, post, processing, errors, transform } = useForm({
        spbu_id: '',
        tanggal: '',
        jam_kerja_id: '',
    });

    const [rows, setRows] = useState([{ nozzle_id: '', awal: '0', akhir: '0', alert: null }]);

    transform((d) => ({ ...d, nozzle_id: rows.map((r) => r.nozzle_id) }));

    const patchRow = (i, patch) => setRows((rs) => rs.map((r, idx) => (idx === i ? { ...r, ...patch } : r)));

    const onNozzleChange = (i, nozzleId) => {
        patchRow(i, { nozzle_id: nozzleId });
        if (nozzleId === '') return;
        const params = new URLSearchParams({
            nozzle_id: nozzleId,
            tanggal: data.tanggal,
            spbu_id: data.spbu_id,
            jam_kerja_id: data.jam_kerja_id,
        });
        fetch(api.standMeter + '?' + params, {
            credentials: 'same-origin',
            headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        })
            .then((r) => r.json())
            .then((res) => {
                if (res.status === 'success') {
                    patchRow(i, {
                        awal: res.data?.stand_meter_awal ?? '0',
                        akhir: res.data?.stand_meter_akhir ?? '0',
                        alert: null,
                    });
                } else {
                    patchRow(i, {
                        awal: '0',
                        akhir: '0',
                        alert: res.message === 'Nozzle not found' ? 'nozzle_missing' : 'sm_missing',
                    });
                }
            })
            .catch((err) => console.error(err));
    };

    const addRow = () => setRows((rs) => [...rs, { nozzle_id: '', awal: '0', akhir: '0', alert: null }]);
    const removeRow = (i) => setRows((rs) => rs.filter((_, idx) => idx !== i));

    const submit = (e) => {
        e.preventDefault();
        post(action, { preserveScroll: true });
    };

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />
            <LembarForm judul={title} errors={errors} processing={processing} onSubmit={submit} backUrl={backUrl}>
                <Bagian judul="Informasi umum" ikon="calendar-alt" urut={1}>
                    <Isian name="spbu_id" label="SPBU" tipe="select" value={data.spbu_id} opsi={spbuOptions} onChange={(v) => setData('spbu_id', v)} />
                    <Isian name="tanggal" label="Tanggal" tipe="date" value={data.tanggal} onChange={(v) => setData('tanggal', v)} />
                    <Isian name="jam_kerja_id" label="Jam Kerja" tipe="select" lebar={6} value={data.jam_kerja_id} opsi={jamKerjaOptions} onChange={(v) => setData('jam_kerja_id', v)} />
                </Bagian>
                {rows.map((row, i) => (
                    <Bagian judul={`Stand Meter #${i + 1}`} ikon="tachometer-alt" urut={i + 2} key={i}
                        aksi={rows.length > 1 && (
                            <button type="button" className="f3-tombol merah kecil" aria-label={`Hapus Stand Meter #${i + 1}`} onClick={() => removeRow(i)}>
                                <i className="fas fa-trash" aria-hidden="true" /> Hapus
                            </button>
                        )}>
                        {row.alert === 'sm_missing' && <Catatan warna="merah" ikon="exclamation-triangle">Stand Meter belum dicatat. Silakan buat dan konfirmasi di menu Totalisator.</Catatan>}
                        {row.alert === 'nozzle_missing' && <Catatan warna="merah" ikon="exclamation-triangle">Nozzle tidak ditemukan.</Catatan>}
                        <Isian id={`nozzle-${i}`} label="Nozzle" tipe="select" lebar={6} kosong="Silakan pilih nozzle" value={row.nozzle_id} opsi={nozzleOptions} onChange={(v) => onNozzleChange(i, v)} />
                        <Isian label="Stand Meter Awal" tipe="angka" value={row.awal} readOnly />
                        <Isian label="Stand Meter Akhir" tipe="angka" value={row.akhir} readOnly />
                    </Bagian>
                ))}
                <button type="button" className="f3-tambah besar" onClick={addRow}><i className="fas fa-plus" aria-hidden="true" /> Tambah Stand Meter</button>
            </LembarForm>
        </AppLayout>
    );
}
