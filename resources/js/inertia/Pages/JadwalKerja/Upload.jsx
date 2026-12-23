import { confirmAction } from '../../../confirmation';
import { router, useForm, usePage } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import FileDropzone from '../../Components/FileDropzone';

export default function Upload({
    title,
    breadcrumbs = [],
    deleteAction,
    uploadAction,
    templateUrl,
    backUrl,
    maxKb,
    maxRows,
    withoutRole = [],
    memberUrl,
    filters,
    members = [],
    jamKerja = [],
}) {
    const { urls } = usePage().props;
    const deleteForm = useForm({
        waktu_mulai: filters?.waktu_mulai || '',
        waktu_selesai: filters?.waktu_selesai || '',
        jam_kerja: filters?.jam_kerja || 'all',
        member: filters?.member || 'all',
    });
    const uploadForm = useForm({ file: null });

    const submitDelete = async (e) => {
        e.preventDefault();
        if (!await confirmAction('Jadwal kerja yang sesuai dengan filter saat ini akan dihapus.', true)) return;
        router.delete(deleteAction, { data: deleteForm.data, preserveScroll: true });
    };

    const submitUpload = (e) => {
        e.preventDefault();
        uploadForm.post(uploadAction, {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => uploadForm.reset(),
        });
    };

    const chooseFile = (file) => {
        uploadForm.clearErrors();
        uploadForm.setData('file', file);
    };

    // Kesalahan isi Excel dikirim server per baris (row_2, row_3, …).
    const issues = Object.values(uploadForm.errors);

    return (
        <AppLayout title={title}>
            <div className="section-header">
                <h1>{title}</h1>
                <div className="section-header-breadcrumb">
                    <div className="breadcrumb-item">
                        <a href={urls.home}>Dashboard</a>
                    </div>
                    {breadcrumbs.map((b) => (
                        <div key={b.label} className="breadcrumb-item">
                            {b.url ? <a href={b.url}>{b.label}</a> : b.label}
                        </div>
                    ))}
                    <div className="breadcrumb-item">Upload</div>
                </div>
            </div>

            <div className="section-body">
                <div className="row justify-content-center">
                    <div className="col-md-12">
                        <div className="card">
                            <div className="card-header">
                                <h4>Hapus Data Jadwal</h4>
                            </div>
                            <div className="card-body">
                                <form onSubmit={submitDelete}>
                                    <div className="row">
                                        <div className="col-12 col-md-6 mb-2">
                                            <input
                                                type="date"
                                                className="form-control"
                                                value={deleteForm.data.waktu_mulai}
                                                onChange={(e) => deleteForm.setData('waktu_mulai', e.target.value)}
                                            />
                                        </div>
                                        <div className="col-12 col-md-6 mb-2">
                                            <input
                                                type="date"
                                                className="form-control"
                                                value={deleteForm.data.waktu_selesai}
                                                onChange={(e) => deleteForm.setData('waktu_selesai', e.target.value)}
                                            />
                                        </div>
                                        <div className="col-12 col-md-6 mb-2">
                                            <select
                                                className="custom-select"
                                                value={deleteForm.data.jam_kerja}
                                                disabled={jamKerja.length === 0}
                                                onChange={(e) => deleteForm.setData('jam_kerja', e.target.value)}
                                            >
                                                <option value="all">Semua Jam Kerja</option>
                                                {jamKerja.map((j) => (
                                                    <option key={j.value} value={j.value}>
                                                        {j.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                        <div className="col-12 col-md-6 mb-2">
                                            <select
                                                className="custom-select"
                                                value={deleteForm.data.member}
                                                disabled={members.length === 0}
                                                onChange={(e) => deleteForm.setData('member', e.target.value)}
                                            >
                                                <option value="all">Semua Pegawai</option>
                                                {members.map((m) => (
                                                    <option key={m.value} value={m.value}>
                                                        {m.label}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    </div>
                                    <button type="submit" className="btn btn-danger" disabled={deleteForm.processing}>
                                        <i className="fas fa-eraser mr-1"></i> Hapus Data
                                    </button>
                                </form>
                            </div>
                        </div>
                    </div>

                    <div className="col-md-12">
                        <div className="card">
                            <div className="card-header">
                                <h4>Upload Jadwal Kerja</h4>
                            </div>
                            <div className="card-body">
                                <form onSubmit={submitUpload} aria-busy={uploadForm.processing}>
                                    {withoutRole.length > 0 && (
                                        <div className="alert alert-warning">
                                            <strong>{withoutRole.length} pegawai aktif belum memiliki jabatan</strong> sehingga
                                            belum bisa dijadwalkan: {withoutRole.join(', ')}. Atur jabatannya di{' '}
                                            <a href={memberUrl}>Master Pegawai</a>, lalu unduh ulang template.
                                        </div>
                                    )}
                                    <p>
                                        Unduh template, isi lembar <b>Jadwal</b> mulai baris 2, lalu unggah kembali. Daftar
                                        pegawai, jam kerja, dan nozzle ada di lembar <b>Referensi</b>. Maksimal{' '}
                                        {maxRows} baris per file.
                                    </p>
                                    <div className="row mb-3 justify-content-center">
                                        <label className="col-md-4 col-form-label text-md-right">File</label>
                                        <div className="col-md-6">
                                            <FileDropzone
                                                value={uploadForm.data.file}
                                                onChange={chooseFile}
                                                accept=".xlsx,.xls"
                                                maxSizeKb={maxKb}
                                                error={issues.length > 0}
                                            />
                                            {issues.length > 0 && (
                                                <div className="alert alert-danger mt-3 mb-0" role="alert">
                                                    <strong>Upload dibatalkan, belum ada jadwal yang disimpan.</strong>
                                                    <ul className="mb-0 pl-3" style={{ maxHeight: 220, overflow: 'auto' }}>
                                                        {issues.map((text) => (
                                                            <li key={text}>{text}</li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <div className="d-flex flex-wrap align-items-center" style={{ gap: 8 }}>
                                        <a href={backUrl} className="btn btn-primary">
                                            <i className="fas fa-arrow-left mr-1"></i> Kembali
                                        </a>
                                        <a href={templateUrl} download className="btn btn-info">
                                            <i className="fas fa-file mr-1"></i> Unduh Template
                                        </a>
                                        <button type="submit" className="btn btn-success" disabled={!uploadForm.data.file || uploadForm.processing}>
                                            <i className={`fas mr-1 ${uploadForm.processing ? 'fa-spinner fa-spin' : 'fa-save'}`}></i>{' '}
                                            {uploadForm.processing ? 'Mengunggah…' : 'Upload File'}
                                        </button>
                                    </div>
                                </form>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
