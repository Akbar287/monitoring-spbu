import { useForm } from '@inertiajs/react';
import { useCallback, useState } from 'react';
import Isian from '../../Components/Isian';
import LembarForm, { Bagian } from '../../Components/LembarForm';
import PageHeading from '../../Components/PageHeading';
import AppLayout from '../../Layouts/AppLayout';

// Form Tambah Stok Taking — port 1:1 dari blok `stok-taking.create` custom.js:
//  - pilih dombak  -> GET /master/dombak/api          -> isi Volume Sebelumnya
//  - isi tinggi    -> GET /master/dombak/konversi/api -> isi Volume + Selisih
//  - submit nonaktif selama konversi/volume belum valid ("Tidak ada Data")
// Endpoint, parameter, dan format nilai sama persis dengan implementasi jQuery.
export default function Create({ title, breadcrumbs = [], backUrl, action, options, api }) {
    const { data, setData, post, processing, errors } = useForm({
        type_dokumen_id: '',
        dombak_id: '',
        tanggal: '',
        jam_kerja_id: '',
        tinggi_dombak: '',
    });

    const [volumeSebelumnya, setVolumeSebelumnya] = useState('');
    const [volume, setVolume] = useState('');
    const [volumeSelisih, setVolumeSelisih] = useState('');
    const [canSubmit, setCanSubmit] = useState(false);

    const num = (v) => parseFloat(String(v ?? '').replace(/,/g, '')) || 0;

    const jsonGet = (url, params) =>
        fetch(url + '?' + new URLSearchParams(params), {
            credentials: 'same-origin',
            headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        }).then((r) => r.json());

    // paritas checkVolumeDombak()
    const checkVolumeDombak = useCallback(
        (dombakId, volumeNow) => {
            if (dombakId === '') return;
            jsonGet(api.dombak, { dombak_id: dombakId })
                .then((res) => {
                    if (res.status == 200) {
                        if (res.data != null) {
                            setVolumeSebelumnya(res.data.stok);
                            setVolumeSelisih((num(res.data.stok) - num(volumeNow)).toFixed(6));
                            setCanSubmit(true);
                        } else {
                            setVolumeSebelumnya('Tidak ada Data');
                            setVolumeSelisih('0');
                            setCanSubmit(false);
                        }
                    }
                })
                .catch((err) => console.error(err));
        },
        [api.dombak]
    );

    // paritas checkKonversiDombak()
    const checkKonversiDombak = useCallback(
        (dombakId, tinggi, volSebelumnya) => {
            if (dombakId === '' || tinggi === '') return;
            jsonGet(api.konversi, { dombak_id: dombakId, tinggi })
                .then((res) => {
                    if (res.status == 200) {
                        if (res.data != null) {
                            const calc = num(res.data.volume) - num(volSebelumnya);
                            setVolume(res.data.volume);
                            setVolumeSelisih(calc.toFixed(6));
                            setCanSubmit(true);
                        } else {
                            setVolume('Tidak ada Data');
                            setVolumeSelisih('0');
                            setCanSubmit(false);
                        }
                    }
                })
                .catch((err) => console.error(err));
        },
        [api.konversi]
    );

    const onDombakChange = (v) => {
        setData('dombak_id', v);
        checkKonversiDombak(v, data.tinggi_dombak, volumeSebelumnya);
        checkVolumeDombak(v, volume);
    };

    const onTinggiBlur = () => {
        checkKonversiDombak(data.dombak_id, data.tinggi_dombak, volumeSebelumnya);
    };

    const submit = (e) => {
        e.preventDefault();
        post(action, { preserveScroll: true });
    };

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />
            <LembarForm judul={title} errors={errors} processing={processing} onSubmit={submit} backUrl={backUrl}
                nonaktif={!canSubmit} alasan="Pilih dombak dan isi tingginya untuk menyimpan.">
                <Bagian judul="Dokumen" ikon="clipboard-list" urut={1}>
                    <Isian name="type_dokumen_id" label="Tipe Dokumen" tipe="select" value={data.type_dokumen_id} opsi={options.typeDokumen} onChange={(v) => setData('type_dokumen_id', v)} />
                    <Isian name="tanggal" label="Tanggal" tipe="date" value={data.tanggal} onChange={(v) => setData('tanggal', v)} />
                    <Isian name="jam_kerja_id" label="Jam Kerja" tipe="select" lebar={6} value={data.jam_kerja_id} opsi={options.jamKerja} onChange={(v) => setData('jam_kerja_id', v)} />
                </Bagian>
                <Bagian judul="Pengukuran dombak" ket="Volume terisi otomatis dari tabel konversi dombak." ikon="ruler-vertical" urut={2}>
                    <Isian name="dombak_id" label="Dombak" tipe="select" value={data.dombak_id} opsi={options.dombak} onChange={onDombakChange} />
                    <Isian name="tinggi_dombak" label="Tinggi Dombak" tipe="angka" presisi value={data.tinggi_dombak} onChange={(v) => setData('tinggi_dombak', v)} onBlur={onTinggiBlur} />
                    <Isian label="Volume Sebelumnya" tipe="angka" value={volumeSebelumnya} readOnly lebar={2} />
                    <Isian label="Volume" tipe="angka" value={volume} readOnly lebar={2} />
                    <Isian label="Volume Selisih" tipe="angka" value={volumeSelisih} readOnly lebar={2} />
                </Bagian>
            </LembarForm>
        </AppLayout>
    );
}
