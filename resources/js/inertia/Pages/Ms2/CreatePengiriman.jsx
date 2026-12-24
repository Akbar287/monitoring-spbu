import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import Isian from '../../Components/Isian';
import LembarForm, { Bagian } from '../../Components/LembarForm';
import PageHeading from '../../Components/PageHeading';
import AppLayout from '../../Layouts/AppLayout';

// Ajukan MS2 (port create_pengiriman.blade + blok JS checkbox-drp):
// per produk tampil daftar detail rencana (checkbox); saat dicentang muncul
// select shift. Submit: detail_rencana_pembelian_id[] (yang dicentang, urut
// render) + detail_rencana_pembelian_id_shift[] (shift per item, urutan sama)
// — paritas perilaku name-attribute blade lama.
export default function CreatePengiriman({ title, breadcrumbs = [], backUrl, action, tanggalDefault, shiftOptions = [], produkGroups = [] }) {
    const defaultShift = shiftOptions.length ? String(shiftOptions[0].value) : '';
    const [picked, setPicked] = useState({}); // id -> shift value (terpilih) | undefined
    const { data, setData, post, processing, errors, transform } = useForm({ tanggal: tanggalDefault ?? '' });

    const toggle = (id) => {
        setPicked((p) => {
            const next = { ...p };
            if (next[id] !== undefined) delete next[id];
            else next[id] = defaultShift;
            return next;
        });
    };

    const submit = (e) => {
        e.preventDefault();
        const ids = [];
        const shifts = [];
        produkGroups.forEach((g) =>
            g.items.forEach((it) => {
                if (picked[it.id] !== undefined) {
                    ids.push(it.id);
                    shifts.push(picked[it.id]);
                }
            })
        );
        transform((d) => ({
            ...d,
            detail_rencana_pembelian_id: ids,
            detail_rencana_pembelian_id_shift: shifts,
        }));
        post(action, { preserveScroll: true });
    };

    const totalPicked = Object.keys(picked).length;

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />
            <LembarForm judul={title} errors={errors} processing={processing} onSubmit={submit} backUrl={backUrl}
                nonaktif={totalPicked === 0} alasan="Pilih minimal satu produk." simpan={`Ajukan MS2 (${totalPicked} item)`} ikonSimpan="paper-plane">
                <Bagian judul="Jadwal" ikon="calendar-alt" urut={1}>
                    <Isian name="tanggal" label="Tanggal" tipe="date" lebar={6} value={data.tanggal} onChange={(v) => setData('tanggal', v)} />
                </Bagian>
                {produkGroups.map((g, n) => (
                    <Bagian key={g.nama} judul={g.nama} ikon="gas-pump" urut={n + 2} ket={g.items.length ? undefined : 'Tidak ada stok MS2 tersedia'}>
                        {g.items.length > 0 && (
                            <div className="f3-barang">
                                {g.items.map((it) => {
                                    const aktif = picked[it.id] !== undefined;
                                    return (
                                        <div key={it.id} className={aktif ? 'pilih' : ''}>
                                            <label htmlFor={it.id}>
                                                <span><b>{it.label}</b></span>
                                                <input type="checkbox" role="switch" className="f3-geser" id={it.id} checked={aktif} onChange={() => toggle(it.id)} />
                                            </label>
                                            {aktif && (
                                                <Isian id={`shift-${it.id}`} label="Shift" tipe="select" kosong={null} value={picked[it.id]} opsi={shiftOptions}
                                                    onChange={(v) => setPicked({ ...picked, [it.id]: v })} />
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </Bagian>
                ))}
            </LembarForm>
        </AppLayout>
    );
}
