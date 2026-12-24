import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import Isian from '../../Components/Isian';
import LembarForm, { Bagian, Catatan } from '../../Components/LembarForm';
import PageHeading from '../../Components/PageHeading';
import AppLayout from '../../Layouts/AppLayout';

// Form Tambah Totalisator — port 1:1 dari blok `totalisator.create` custom.js:
//  - pilih dombak -> GET /stok/totalisator/create/api?dombak_id -> daftar nozzle,
//    reset tanggal/jam/stand meter (semua readonly, submit nonaktif)
//  - pilih nozzle -> GET ?nozzle_id -> tanggal + jam kerja + stand meter awal:
//      * receive=true  : ada Penerimaan BBM -> tanggal bisa diedit + jam kerja
//        jadi SELECT (user wajib pilih shift) + alert info
//      * receive=false : tanggal & jam readonly; jam tampil "Shift N" dan ikut
//        tersubmit sbg teks (paritas lama — server menghitung ulang sendiri)
//      * stand_meter_akhir == 0 -> stand meter awal bisa diisi (mulai 0),
//        selain itu readonly berisi stand meter akhir terakhir
export default function Create({ title, breadcrumbs = [], backUrl, action, dombakOptions = [], apiUrl }) {
    const { data, setData, post, processing, errors } = useForm({
        dombak_id: '',
        nozzle_id: '',
        tanggal: '',
        jam_kerja_id: '',
        stand_meter_awal: '',
    });

    const [nozzleOptions, setNozzleOptions] = useState([]);
    const [nozzleDisabled, setNozzleDisabled] = useState(true);
    const [receive, setReceive] = useState(false);
    const [jamOptions, setJamOptions] = useState([]);
    const [tanggalEditable, setTanggalEditable] = useState(false);
    const [awalEditable, setAwalEditable] = useState(false);
    const [canSubmit, setCanSubmit] = useState(false);

    const jsonGet = (params) =>
        fetch(apiUrl + '?' + new URLSearchParams(params), {
            credentials: 'same-origin',
            headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        }).then((r) => r.json());

    const onDombakChange = (v) => {
        // paritas beforeSend: reset seluruh field turunan
        setData((d) => ({ ...d, dombak_id: v, nozzle_id: '', tanggal: '', jam_kerja_id: '', stand_meter_awal: '' }));
        setNozzleOptions([]);
        setNozzleDisabled(true);
        setReceive(false);
        setTanggalEditable(false);
        setAwalEditable(false);
        setCanSubmit(false);
        if (v === '') return;

        jsonGet({ dombak_id: v })
            .then((res) => {
                if (res.status == 'success' && res.data != null) {
                    setNozzleOptions(res.data.map((n) => ({ value: n.nozzle_id, label: n.nama_nozzle + ' - ' + n.nama_produk })));
                    setNozzleDisabled(false);
                }
            })
            .catch((err) => console.error(err));
    };

    const onNozzleChange = (v) => {
        setData('nozzle_id', v);
        if (v === '' || v === '0') return;

        jsonGet({ nozzle_id: v })
            .then((res) => {
                if (res.status == 'success' && res.data != null) {
                    const d = res.data;
                    const isReceive = !!d.receive;
                    setReceive(isReceive);
                    setTanggalEditable(isReceive);
                    setJamOptions(isReceive ? d.jam_kerja_id.map((x) => ({ value: x.jam_kerja_id, label: x.nama_jam_kerja })) : []);

                    const awalEditableNow = d.stand_meter_akhir == 0;
                    setAwalEditable(awalEditableNow);

                    setData((prev) => ({
                        ...prev,
                        nozzle_id: v,
                        tanggal: d.tanggal ?? '',
                        // paritas: non-receive submit teks "Shift N"; receive wajib pilih
                        jam_kerja_id: isReceive ? '' : 'Shift ' + (d.jam_kerja ?? 1),
                        stand_meter_awal: awalEditableNow ? '0' : String(d.stand_meter_akhir ?? 0),
                    }));
                    setCanSubmit(true);
                }
            })
            .catch((err) => console.error(err));
    };

    const submit = (e) => {
        e.preventDefault();
        post(action, { preserveScroll: true });
    };

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />
            <LembarForm judul={title} errors={errors} processing={processing} onSubmit={submit} backUrl={backUrl}
                nonaktif={!canSubmit} alasan="Pilih dombak dan nozzle untuk menyimpan.">
                <Bagian judul="Pilih nozzle" ikon="gas-pump" urut={1} warna="oranye">
                    <Isian name="dombak_id" label="Dombak" tipe="select" kosong="Silakan pilih dombak" value={data.dombak_id} opsi={dombakOptions} onChange={onDombakChange} />
                    <Isian name="nozzle_id" label="Nozzle" tipe="select" kosong={nozzleDisabled ? 'Pilih dombak dahulu' : 'Silakan pilih nozzle'}
                        disabled={nozzleDisabled} value={data.nozzle_id} opsi={nozzleOptions} onChange={onNozzleChange} />
                </Bagian>
                <Bagian judul="Pencatatan awal" ket="Terisi otomatis dari catatan terakhir nozzle." ikon="tachometer-alt" urut={2} warna="pink">
                    {receive && <Catatan>Sistem mendeteksi ada Penerimaan BBM. Silakan isi tanggal dan jam kerja sesuai dengan keadaan.</Catatan>}
                    <Isian name="tanggal" label="Tanggal" tipe="date" value={data.tanggal} readOnly={!tanggalEditable} onChange={(v) => setData('tanggal', v)} />
                    {receive
                        ? <Isian name="jam_kerja_id" label="Jam Kerja" tipe="select" value={data.jam_kerja_id} opsi={jamOptions} onChange={(v) => setData('jam_kerja_id', v)} />
                        : <Isian name="jam_kerja_id" label="Jam Kerja" value={data.jam_kerja_id} readOnly />}
                    <Isian name="stand_meter_awal" label="Stand Meter Awal" tipe="angka" lebar={6} value={data.stand_meter_awal} readOnly={!awalEditable} onChange={(v) => setData('stand_meter_awal', v)} />
                </Bagian>
            </LembarForm>
        </AppLayout>
    );
}
