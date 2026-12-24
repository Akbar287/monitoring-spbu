import RecordTable from '../../Components/RecordTable';
import { confirmSubmission } from '../../../confirmation';
import Isian from '../../Components/Isian';
import { Bagian, Catatan, Lembar } from '../../Components/LembarForm';
import PageHeading from '../../Components/PageHeading';
import { rapikanTeks } from '../../lib/angka.mjs';
import AppLayout from '../../Layouts/AppLayout';

// Detail Open Penjualan — port show.blade.php.
// Aksi Konfirmasi & Hapus memakai <form> HTML murni (full reload) karena
// target redirect-nya (penitipan show / index lama) sebagian masih Blade —
// pola coexistence yang aman, identik dengan perilaku blade lama.
const csrf = () => document.querySelector('meta[name="csrf-token"]')?.content ?? '';

export default function OpenShow({ title, breadcrumbs = [], backUrl, info, pj = [], standMeters = [], isPJ, actions }) {

    const baca = (label, value, tipe) => <Isian label={label} tipe={tipe} value={tipe ? value : rapikanTeks(value)} readOnly lebar={2} />;

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />
            <Lembar>
                <Bagian judul="Detail Open Penjualan" ikon="calendar-alt" urut={1}>
                    {baca('SPBU', info.spbu)}
                    {baca('Tanggal', info.tanggal, 'date')}
                    {baca('Jam Kerja', info.jam_kerja)}
                </Bagian>

                <Bagian judul="PJ Operasional" ikon="users" urut={2}>
                    {pj.length > 0 ? (
                        <div className="table-responsive">
                            <RecordTable name="Penanggung jawab setoran" className="table table-hover">
                                <thead>
                                    <tr>
                                        <th>Jabatan</th>
                                        <th>Nama</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {pj.map((p, i) => (
                                        <tr key={i}>
                                            <td>{p.jabatan}</td>
                                            <td>{p.nama}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </RecordTable>
                        </div>
                    ) : (
                        <p>PJ Operasional belum ditentukan</p>
                    )}
                </Bagian>

                {standMeters.length === 0 && (
                    <Bagian judul="Detail Penjualan" ikon="tachometer-alt" urut={3}><p>Tidak ada Stand Meter yang ditautkan</p></Bagian>
                )}
                {standMeters.map((sm, i) => (
                    <Bagian judul={`Stand Meter #${i + 1}`} ikon="tachometer-alt" urut={i + 3} key={i}>
                        {baca('Nozzle', sm.nozzle)}
                        {baca('Stand Meter Awal', sm.awal)}
                        {baca('Stand Meter Akhir', sm.akhir)}
                    </Bagian>
                ))}

                <Bagian judul="Pilihan" ikon="hand-pointer" urut={4} warna="indigo">
                    <Catatan warna="oranye" ikon="exclamation-triangle">
                        Pastikan Stand Meter dan PJ Operasional sudah terisi dengan benar. Di fase berikutnya kedua data
                        tersebut tidak dapat diubah atau dihapus.
                    </Catatan>
                    <div className="f3-pilihan">
                        <a href={backUrl} className="f3-tombol tipis"><i className="fas fa-arrow-left" aria-hidden="true" /> Kembali</a>
                        {isPJ && (
                            <>
                                <a href={actions.pj} className="f3-tombol teal"><i className="fas fa-users" aria-hidden="true" /> PJ Operasional</a>
                                <a href={actions.detail} className="f3-tombol oranye"><i className="fas fa-tachometer-alt" aria-hidden="true" /> Stand Meter</a>
                                <form action={actions.konfirmasi} method="POST">
                                    <input type="hidden" name="_token" value={csrf()} />
                                    <input type="hidden" name="_method" value="put" />
                                    <button type="submit" className="f3-tombol hijau"><i className="fas fa-arrow-right" aria-hidden="true" /> Konfirmasi</button>
                                </form>
                            </>
                        )}
                        <form action={actions.delete} method="POST" onSubmit={(event) => confirmSubmission(event, 'Open Penjualan akan dihapus.', true)}>
                            <input type="hidden" name="_token" value={csrf()} />
                            <input type="hidden" name="_method" value="delete" />
                            <button type="submit" className="f3-tombol merah"><i className="fas fa-trash" aria-hidden="true" /> Hapus</button>
                        </form>
                    </div>
                </Bagian>
            </Lembar>
        </AppLayout>
    );
}
