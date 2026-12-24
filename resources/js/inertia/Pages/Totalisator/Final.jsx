import { useForm } from '@inertiajs/react';
import Isian from '../../Components/Isian';
import LembarForm, { Bagian } from '../../Components/LembarForm';
import PageHeading from '../../Components/PageHeading';
import { angkaPolos, rapikanTeks } from '../../lib/angka.mjs';
import AppLayout from '../../Layouts/AppLayout';

// Form Ubah / Input Final Totalisator.
// selisih = stand meter akhir - awal, dihitung langsung saat mengetik.
// Props: title, breadcrumbs, backUrl, action (PUT), info: [{label,value}],
//        standMeterAwal (angka), initialAkhir (nullable)
export default function Final({ title, breadcrumbs = [], backUrl, action, info = [], standMeterAwal, initialAkhir }) {
    const { data, setData, put, processing, errors } = useForm({
        stand_meter_akhir: angkaPolos(initialAkhir),
    });

    const num = (v) => parseFloat(String(v ?? '').replaceAll(',', '')) || 0;
    const selisih = data.stand_meter_akhir === '' ? '' : (num(data.stand_meter_akhir) - num(standMeterAwal)).toFixed(6);

    const submit = (e) => {
        e.preventDefault();
        put(action, { preserveScroll: true });
    };

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />
            <LembarForm judul={title} errors={errors} processing={processing} onSubmit={submit} backUrl={backUrl}>
                <Bagian judul="Stand meter" ket="Selisih dihitung langsung saat Anda mengetik." ikon="tachometer-alt" urut={1} warna="pink">
                    <Isian name="stand_meter_akhir" label="Stand Meter Akhir" tipe="angka" autoFocus value={data.stand_meter_akhir} onChange={(v) => setData('stand_meter_akhir', v)} />
                    <Isian label="Selisih" tipe="angka" value={selisih} readOnly />
                </Bagian>
                <Bagian judul="Data totalisator" ikon="clipboard-list" urut={2} warna="biru">
                    <dl className="f3-info">
                        {info.map((f) => <div key={f.label}><dt>{f.label}</dt><dd>{rapikanTeks(f.value) ?? '-'}</dd></div>)}
                    </dl>
                </Bagian>
            </LembarForm>
        </AppLayout>
    );
}
