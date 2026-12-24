import { confirmAction } from '../../../confirmation';
import { router, useForm } from '@inertiajs/react';
import Isian from '../../Components/Isian';
import LembarForm, { Bagian, Catatan, Lembar } from '../../Components/LembarForm';
import PageHeading from '../../Components/PageHeading';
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

    const hapus = (name) => ({ value: deleteForm.data[name], onChange: (v) => deleteForm.setData(name, v) });

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />
            <LembarForm judul={title} processing={uploadForm.processing} onSubmit={submitUpload} backUrl={backUrl} backLabel="Kembali"
                nonaktif={!uploadForm.data.file} alasan="Pilih file Excel untuk mengunggah." simpan="Upload File" menyimpan="Mengunggah…" ikonSimpan="upload"
                kaki={<a href={templateUrl} download className="f3-tombol hijau"><i className="fas fa-file-excel" aria-hidden="true" /> Unduh Template</a>}>
                <Bagian judul="Upload jadwal kerja" ikon="file-excel" urut={1} warna="hijau">
                    {withoutRole.length > 0 && (
                        <Catatan warna="oranye" ikon="exclamation-triangle">
                            <strong>{withoutRole.length} pegawai aktif belum memiliki jabatan</strong> sehingga
                            belum bisa dijadwalkan: {withoutRole.join(', ')}. Atur jabatannya di{' '}
                            <a href={memberUrl}>Master Pegawai</a>, lalu unduh ulang template.
                        </Catatan>
                    )}
                    <p>
                        Unduh template, isi lembar <b>Jadwal</b> mulai baris 2, lalu unggah kembali. Daftar
                        pegawai, jam kerja, dan nozzle ada di lembar <b>Referensi</b>. Maksimal{' '}
                        {maxRows} baris per file.
                    </p>
                    <div>
                        <FileDropzone value={uploadForm.data.file} onChange={chooseFile} accept=".xlsx,.xls" maxSizeKb={maxKb} error={issues.length > 0} />
                    </div>
                    {issues.length > 0 && (
                        <div role="alert">
                            <Catatan warna="merah" ikon="exclamation-circle">
                                <strong>Upload dibatalkan, belum ada jadwal yang disimpan.</strong>
                                <ul>{issues.map((text) => <li key={text}>{text}</li>)}</ul>
                            </Catatan>
                        </div>
                    )}
                </Bagian>
            </LembarForm>

            <Lembar className="jarak">
                <form onSubmit={submitDelete}>
                    <Bagian judul="Hapus data jadwal" ket="Jadwal yang cocok dengan pilihan ini akan dihapus." ikon="eraser" urut={2} warna="merah">
                        <Isian id="waktu_mulai" label="Dari Tanggal" tipe="date" {...hapus('waktu_mulai')} />
                        <Isian id="waktu_selesai" label="Sampai Tanggal" tipe="date" {...hapus('waktu_selesai')} />
                        <Isian id="jam_kerja" label="Jam Kerja" tipe="select" kosong={null} disabled={jamKerja.length === 0}
                            opsi={[{ value: 'all', label: 'Semua Jam Kerja' }, ...jamKerja]} {...hapus('jam_kerja')} />
                        <Isian id="member" label="Pegawai" tipe="select" kosong={null} disabled={members.length === 0}
                            opsi={[{ value: 'all', label: 'Semua Pegawai' }, ...members]} {...hapus('member')} />
                        <div className="f3-pilihan akhir">
                            <button type="submit" className="f3-tombol merah" disabled={deleteForm.processing}><i className="fas fa-eraser" aria-hidden="true" /> Hapus Data</button>
                        </div>
                    </Bagian>
                </form>
            </Lembar>
        </AppLayout>
    );
}
