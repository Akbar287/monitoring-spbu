import { useEffect, useRef, useState } from 'react';
import Isian from '../../Components/Isian';
import { Bagian, Catatan, Lembar } from '../../Components/LembarForm';
import PageHeading from '../../Components/PageHeading';
import AppLayout from '../../Layouts/AppLayout';

const LANGKAH = [['info', 'Jadwal', 'calendar-alt'], ['device', 'Perangkat', 'mobile-alt'], ['scan', 'Pindai QR', 'qrcode']];
const Field = ({ label, value, textarea, ...props }) => <Isian label={label} tipe={textarea ? 'textarea' : 'text'} value={value} readOnly {...props} />;

const Check = ({ title, text, backUrl }) => (
    <Bagian judul={title} ikon="check" urut={1} warna="hijau">
        <div className="f3-sukses">
            <span aria-hidden="true"><i className="fas fa-check" /></span>
            <p>{text} <a href={backUrl}>sebelumnya</a>, atau keluar aplikasi.</p>
        </div>
    </Bagian>
);

const Jadwal = ({ schedule }) => (
    <>
        <Field label="Nama" value={schedule.nama} />
        <Field label="Jabatan" value={schedule.jabatan} />
        <Field label="Tanggal" value={schedule.tanggal} />
        <Field label="Jam Kerja" value={schedule.jamKerja} />
        {schedule.mode === 'out' && <Field label="Jam Masuk" value={schedule.startTime} lebar={6} />}
        <Field label="Deskripsi" value={schedule.deskripsi} textarea lebar={6} />
    </>
);

export default function Show({ title, breadcrumbs = [], schedule, utility, ongoing, backUrl, api }) {
    const [step, setStep] = useState(schedule.mode === 'out' ? 'out-info' : 'info');
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState(null);
    const [cameras, setCameras] = useState([]);
    const [cameraId, setCameraId] = useState('');
    const videoRef = useRef(null);
    const scannerRef = useRef(null);

    const csrf = document.querySelector('meta[name="csrf-token"]')?.content;

    useEffect(() => {
        if (step !== 'scan') return;
        let mounted = true;

        import('qr-scanner').then(({ default: QrScanner }) => {
            if (!mounted || !videoRef.current) return;
            QrScanner.listCameras(true).then((list) => {
                if (!mounted) return;
                setCameras(list);
                if (list[0]) setCameraId(list[0].id);
            });

            scannerRef.current = new QrScanner(videoRef.current, (result) => {
                const value = typeof result === 'string' ? result : result?.data;
                if (value) submitAttendance(value);
            });
        });

        return () => {
            mounted = false;
            scannerRef.current?.stop();
            scannerRef.current?.destroy();
            scannerRef.current = null;
        };
    }, [step]);

    useEffect(() => {
        if (cameraId && scannerRef.current) {
            scannerRef.current.setCamera(cameraId).catch(() => {});
        }
    }, [cameraId]);

    const requestJson = (url, data = {}) =>
        fetch(url, {
            method: 'PUT',
            credentials: 'same-origin',
            headers: {
                'Content-Type': 'application/json',
                Accept: 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
                'X-CSRF-TOKEN': csrf,
            },
            body: JSON.stringify(data),
        }).then((r) => r.json());

    const submitAttendance = (codeValue) => {
        if (busy) return;
        scannerRef.current?.stop();
        setBusy(true);
        setMessage(null);
        requestJson(api.in, { abs: codeValue, code: schedule.id })
            .then((res) => {
                if (res.status) {
                    setStep('complete');
                    return;
                }
                setMessage(res.message === 'qrcode wrong' ? 'QR Code salah.' : 'QR Code tidak valid.');
            })
            .catch(() => setMessage('Gagal mengirim absensi. Periksa koneksi anda.'))
            .finally(() => setBusy(false));
    };

    const closeAttendance = () => {
        if (busy) return;
        setBusy(true);
        requestJson(api.out)
            .then((res) => {
                if (res.status) setStep('out-complete');
            })
            .catch(() => setMessage('Gagal mengirim absen keluar. Periksa koneksi anda.'))
            .finally(() => setBusy(false));
    };

    const startCamera = () => {
        setMessage(null);
        scannerRef.current?.start().catch(() => setMessage('Kamera tidak dapat dibuka.'));
    };

    const stopCamera = () => scannerRef.current?.stop();

    const kembali = (tujuan) => (
        <button type="button" className="f3-tombol tipis" onClick={() => setStep(tujuan)}><i className="fas fa-arrow-left" aria-hidden="true" /> Sebelumnya</button>
    );
    const lanjut = (tujuan, disabled) => (
        <button type="button" className="f3-tombol" disabled={disabled} onClick={() => setStep(tujuan)}>Berikutnya <i className="fas fa-arrow-right" aria-hidden="true" /></button>
    );
    const posisi = LANGKAH.findIndex(([k]) => k === step);

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />
            <Lembar className="sempit">
                {posisi >= 0 && (
                    <ol className="f3-langkah">
                        {LANGKAH.map(([k, nama, ikon], i) => (
                            <li key={k} className={i < posisi ? 'lewat' : i === posisi ? 'kini' : ''} aria-current={i === posisi ? 'step' : undefined}>
                                <span><i className={'fas fa-' + (i < posisi ? 'check' : ikon)} aria-hidden="true" /></span>{nama}
                            </li>
                        ))}
                    </ol>
                )}
                {message && <div role="alert"><Catatan warna="merah" ikon="exclamation-circle">{message}</Catatan></div>}

                {step === 'out-info' && (
                    <Bagian judul="Jadwal kerja Anda" ikon="calendar-alt" urut={1}>
                        <Jadwal schedule={schedule} />
                        <div className="f3-pilihan akhir">
                            <button type="button" className="f3-tombol hijau" disabled={busy} onClick={closeAttendance}>Absen Keluar <i className="fas fa-check" aria-hidden="true" /></button>
                        </div>
                    </Bagian>
                )}
                {step === 'out-complete' && <Check title="Anda telah berhasil Absen Keluar" text="Silakan kembali ke menu" backUrl={backUrl} />}

                {step === 'info' && (
                    <Bagian judul="Jadwal kerja Anda" ikon="calendar-alt" urut={1} key="info">
                        <Jadwal schedule={schedule} />
                        {ongoing && <Catatan warna="merah" ikon="exclamation-triangle">Anda perlu absen keluar terlebih dahulu</Catatan>}
                        <div className="f3-pilihan akhir">{lanjut('device', ongoing)}</div>
                    </Bagian>
                )}
                {step === 'device' && (
                    <Bagian judul="Perangkat Anda" ikon="mobile-alt" urut={1} warna="ungu" key="device">
                        <Field label="Jenis Perangkat & Browser" value={`${utility.typeDevice} (${utility.browser})`} ikon="mobile-alt" />
                        <Field label="Sistem Operasi" value={utility.osAndVersionOs} ikon="cog" />
                        <Field label="Alamat IP" value={utility.ip} ikon="wifi" warna="teal" />
                        <Field label="Kota" value={utility.city} ikon="map-marker-alt" warna="merah" />
                        <div className="f3-pilihan akhir">{kembali('info')}{lanjut('scan')}</div>
                    </Bagian>
                )}
                {step === 'scan' && (
                    <Bagian judul="Pindai kode QR" ket="Arahkan kamera ke kode QR jadwal Anda." ikon="qrcode" urut={1} warna="teal" key="scan">
                        <div className="f3-video"><video ref={videoRef}></video></div>
                        <Isian id="kamera" label="Kamera" ikon="camera" tipe="select" lebar={6} kosong={null} value={cameraId}
                            opsi={cameras.map((camera) => ({ value: camera.id, label: camera.label || camera.id }))} onChange={setCameraId} />
                        {busy && <Catatan ikon="circle-notch fa-spin">Mengirim presensi…</Catatan>}
                        <div className="f3-pilihan akhir">
                            {kembali('device')}
                            <button type="button" className="f3-tombol merah" disabled={busy} onClick={stopCamera}><i className="fas fa-stop" aria-hidden="true" /> Matikan Kamera</button>
                            <button type="button" className="f3-tombol hijau" disabled={busy} onClick={startCamera}><i className="fas fa-camera" aria-hidden="true" /> Mulai Kamera</button>
                        </div>
                    </Bagian>
                )}
                {step === 'complete' && <Check title="Anda telah berhasil Absen Masuk" text="Silakan kembali ke menu" backUrl={backUrl} />}

                <div className="f3-pilihan"><a className="f3-tombol tipis" href={backUrl}><i className="fas fa-arrow-left" aria-hidden="true" /> Kembali</a></div>
            </Lembar>
        </AppLayout>
    );
}
