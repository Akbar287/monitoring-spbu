import { useRef, useState } from 'react';
import axios from 'axios';
import { useDropzone } from 'react-dropzone';
import './member-import.css';

export default function MemberImport({ config, onImported }) {
    const dialog = useRef(null);
    const [file, setFile] = useState(null);
    const [busy, setBusy] = useState(false);
    const [issues, setIssues] = useState([]);
    const limit = new Intl.NumberFormat('id-ID').format(config.maxKb / 1024) + ' MB';
    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        multiple: false,
        disabled: busy,
        maxSize: config.maxKb * 1024,
        accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] },
        onDrop(accepted, rejected) {
            const next = accepted[0];
            if (rejected.length || !next || !/\.xlsx$/i.test(next.name)) {
                setFile(null);
                setIssues(['Pilih satu file .xlsx berukuran maksimal ' + limit + '.']);
                return;
            }
            setFile(next);
            setIssues([]);
        },
    });

    async function submit(event) {
        event.preventDefault();
        if (busy || !file) return;
        setBusy(true);
        setIssues([]);
        const data = new FormData();
        data.append('file_excel', file);
        try {
            const response = await axios.post(config.url, data, { headers: { Accept: 'application/json' } });
            if (!response.data?.count) throw new Error();
            dialog.current.close();
            onImported(response.data.message);
        } catch (error) {
            const { status, data: result } = error.response || {};
            const errors = Object.values(result?.errors || {}).flat();
            const messages = {
                403: 'Anda tidak memiliki izin untuk mengimpor pegawai.',
                413: 'File terlalu besar. Gunakan file maksimal ' + limit + '.',
                419: 'Sesi berakhir. Muat ulang halaman lalu masuk kembali.',
                409: 'Impor dibatalkan. Periksa kembali data pegawai dan coba lagi.',
            };
            setIssues(errors.length ? errors : [messages[status] || 'Impor belum dapat dikonfirmasi. Periksa daftar pegawai sebelum mencoba lagi.']);
        } finally {
            setBusy(false);
        }
    }

    return <>
        <button type="button" className="btn member-upload" onClick={() => dialog.current.showModal()}>
            <i className="fas fa-file-excel mr-2" aria-hidden="true" />Upload Excel
        </button>
        <dialog className="member-import" ref={dialog} aria-labelledby="member-import-title"
            onCancel={event => { if (busy) event.preventDefault(); }}
            onClose={() => { setFile(null); setIssues([]); }}>
            <form data-no-inertia onSubmit={submit} aria-busy={busy}>
                <header>
                    <span className="member-sheet"><i className="fas fa-file-excel" aria-hidden="true" /></span>
                    <div><h2 id="member-import-title">Impor pegawai</h2><p>Data KTP, kontak, dan akun login</p></div>
                    <button type="button" className="member-close" aria-label="Tutup" disabled={busy}
                        onClick={() => dialog.current.close()}><i className="fas fa-times" /></button>
                </header>
                <div className="member-body">
                    <a className="member-template" download href={config.template}>
                        <i className="fas fa-download" aria-hidden="true" /> Unduh template Excel
                    </a>
                    <p>Isi lembar <b>Pegawai</b> mulai baris 2, satu pegawai baru per baris. Lihat lembar <b>Panduan</b> untuk aturan pengisian.</p>
                    <div {...getRootProps({className: 'member-drop' + (isDragActive ? ' over' : ''), role: 'button', 'aria-label': 'Pilih file Excel'})}>
                        <input {...getInputProps()} />
                        <i className={'fas fa-' + (file ? 'file-excel' : 'cloud-upload-alt')} aria-hidden="true" />
                        <strong>{file ? file.name : 'Pilih atau seret file Excel ke sini'}</strong>
                        <span>{file ? 'Klik untuk mengganti file' : '.xlsx · Maksimal ' + limit + ' dan ' + config.maxRows + ' pegawai'}</span>
                    </div>
                    <p className="member-warning"><i className="fas fa-lock" aria-hidden="true" />
                        File berisi NIK dan kata sandi awal. Batasi akses dan hapus salinannya setelah impor berhasil.</p>
                    {issues.length > 0 && <div className="member-issues" role="alert">
                        <strong>Periksa kembali unggahan</strong>
                        <ul>{issues.map((text, i) => <li key={i}>{text}</li>)}</ul>
                    </div>}
                    <p>Jika ada kesalahan atau data duplikat, seluruh impor dibatalkan. Data lama tetap utuh.</p>
                </div>
                <footer>
                    <button type="button" className="btn btn-light" disabled={busy} onClick={() => dialog.current.close()}>Batal</button>
                    <button type="submit" className="btn btn-primary" disabled={!file || busy}>
                        <i className={'fas mr-2 ' + (busy ? 'fa-spinner fa-spin' : 'fa-upload')} aria-hidden="true" />
                        {busy ? 'Mengimpor…' : 'Impor pegawai'}
                    </button>
                </footer>
            </form>
        </dialog>
    </>;
}
