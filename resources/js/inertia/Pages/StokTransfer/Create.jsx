import { useForm } from '@inertiajs/react';
import { useState } from 'react';
import Isian from '../../Components/Isian';
import LembarForm, { Bagian, Catatan } from '../../Components/LembarForm';
import PageHeading from '../../Components/PageHeading';
import { angkaRingkas } from '../../lib/angka.mjs';
import AppLayout from '../../Layouts/AppLayout';

// Form Tambah Stok Transfer — port 1:1 blok `stok-transfer.create` custom.js.
// Rantai ganda:
//  Dombak-1: pilih -> /master/dombak/api {type:'transfer'} -> volume tercatat +
//            daftar Dombak-2 + buka input tinggi; tinggi sebelum/setelah ->
//            /master/dombak/konversi/api -> volume sebelum/setelah + terpindah.
//  Dombak-2: pilih -> /master/dombak/api -> volume tercatat terakhir + buka
//            tinggi; tinggi sebelum/setelah -> konversi -> volume kedua +
//            selisih (loss/profit). Submit baru aktif setelah tinggi-setelah
//            Dombak-2 valid (paritas lama).
export default function Create({ title, breadcrumbs = [], backUrl, action, jamKerjaOptions = [], dombakOptions = [], api }) {
    const { data, setData, post, processing, errors } = useForm({
        tanggal: '',
        jam_kerja_id: '',
        waktu: '',
        dombak_id: '',
        volume_tercatat: '',
        tinggi_dombak: '',
        tinggi_dombak_setelahnya: '',
        volume_sebelumnya: '',
        volume_setelah: '',
        volume: '',
        dombak_kedua_id: '',
        volume_sebelumnya_kedua_terakhir: '',
        tinggi_dombak_kedua: '',
        tinggi_dombak_kedua_setelah: '',
        volume_sebelumnya_kedua: '',
        volume_sebelumnya_kedua_setelah: '',
        volume_kedua: '',
        volume_selisih_kedua: '',
    });

    const [dombak2Options, setDombak2Options] = useState([]);
    const [dombak2Disabled, setDombak2Disabled] = useState(true);
    const [dombak2Empty, setDombak2Empty] = useState(false);
    const [tinggi1Disabled, setTinggi1Disabled] = useState(true);
    const [tinggi2Disabled, setTinggi2Disabled] = useState(true);
    const [canSubmit, setCanSubmit] = useState(false);

    const pf = (v) => parseFloat(String(v ?? '').replaceAll(',', '')) || 0;
    const teks = (calc) => calc.toFixed(6);

    const jsonGet = (url, params) =>
        fetch(url + '?' + new URLSearchParams(params), {
            credentials: 'same-origin',
            headers: { Accept: 'application/json', 'X-Requested-With': 'XMLHttpRequest' },
        }).then((r) => r.json());

    // ---------- Dombak pertama ----------
    const checkVolume1 = (dombakId) => {
        if (dombakId === '') return;
        jsonGet(api.dombak, { dombak_id: dombakId, type: 'transfer' })
            .then((res) => {
                if (res.status == 200) {
                    if (res.data != null) {
                        setData((d) => ({ ...d, volume_tercatat: res.data.stok }));
                        setTinggi1Disabled(false);
                        if ((res.dombak || []).length > 0) {
                            setDombak2Options(
                                res.dombak.map((e) => ({
                                    value: e.dombak_id,
                                    label: e.nama_dombak + ' (' + e.nama_produk + ': ' + angkaRingkas(e.stok) + ' Liter)',
                                }))
                            );
                            setDombak2Disabled(false);
                            setDombak2Empty(false);
                        } else {
                            setDombak2Options([]);
                            setDombak2Disabled(true);
                            setDombak2Empty(true);
                        }
                    } else {
                        setData((d) => ({ ...d, volume_tercatat: 'Tidak ada Data' }));
                        setTinggi1Disabled(true);
                    }
                }
            })
            .catch((err) => console.error(err));
    };

    const checkKonv1 = (jenis, snap) => {
        const { dombakId, tinggi, tinggiSetelah } = snap;
        if (jenis === 'sebelumnya') {
            if (dombakId === '' || tinggi === '') {
                setData((d) => ({ ...d, volume_sebelumnya: '0' }));
                return;
            }
            jsonGet(api.konversi, { dombak_id: dombakId, tinggi })
                .then((res) => {
                    if (res.status == 200) {
                        if (res.data != null) {
                            setData((d) => {
                                const calc = pf(d.volume_setelah) - pf(res.data.volume);
                                return { ...d, volume_sebelumnya: res.data.volume, volume: teks(calc) };
                            });
                        } else {
                            setData((d) => ({ ...d, volume_sebelumnya: 'Tidak ada Data', volume: '0' }));
                        }
                    }
                })
                .catch((err) => console.error(err));
        } else {
            if (dombakId === '' || tinggiSetelah === '') {
                setData((d) => ({ ...d, volume_setelah: '0' }));
                return;
            }
            jsonGet(api.konversi, { dombak_id: dombakId, tinggi: tinggiSetelah })
                .then((res) => {
                    if (res.status == 200) {
                        if (res.data != null) {
                            setData((d) => {
                                const calc = pf(res.data.volume) - pf(d.volume_sebelumnya);
                                return { ...d, volume_setelah: res.data.volume, volume: teks(calc) };
                            });
                        } else {
                            setData((d) => ({ ...d, volume_setelah: 'Tidak ada Data', volume: '0' }));
                        }
                    }
                })
                .catch((err) => console.error(err));
        }
    };

    // ---------- Dombak kedua ----------
    const checkVolume2 = (dombakId) => {
        if (dombakId === '') return;
        jsonGet(api.dombak, { dombak_id: dombakId })
            .then((res) => {
                if (res.status == 200) {
                    if (res.data != null) {
                        setData((d) => ({ ...d, volume_sebelumnya_kedua_terakhir: res.data.stok }));
                        setTinggi2Disabled(false);
                    } else {
                        setData((d) => ({ ...d, volume_sebelumnya_kedua_terakhir: 'Tidak ada Data' }));
                        setTinggi2Disabled(true);
                    }
                }
            })
            .catch((err) => console.error(err));
    };

    const checkKonv2 = (jenis, snap) => {
        const { dombak2Id, tinggi2, tinggi2Setelah } = snap;
        if (jenis === 'sebelumnya') {
            if (dombak2Id === '' || tinggi2 === '') {
                setData((d) => ({ ...d, volume_sebelumnya_kedua: '0' }));
                return;
            }
            jsonGet(api.konversi, { dombak_id: dombak2Id, tinggi: tinggi2 })
                .then((res) => {
                    if (res.status == 200) {
                        if (res.data != null) {
                            setData((d) => {
                                const calc = pf(d.volume_sebelumnya_kedua) - pf(res.data.volume);
                                const calc2 = pf(res.data.volume) - pf(d.volume_sebelumnya_kedua) - pf(d.volume) * -1;
                                return {
                                    ...d,
                                    volume_sebelumnya_kedua: res.data.volume,
                                    volume_kedua: teks(calc),
                                    volume_selisih_kedua: teks(calc2),
                                };
                            });
                        } else {
                            setData((d) => ({ ...d, volume_sebelumnya_kedua: 'Tidak ada Data', volume_kedua: '0' }));
                        }
                    }
                })
                .catch((err) => console.error(err));
        } else {
            if (dombak2Id === '' || tinggi2Setelah === '') {
                setData((d) => ({ ...d, volume_sebelumnya_kedua_setelah: '0' }));
                return;
            }
            jsonGet(api.konversi, { dombak_id: dombak2Id, tinggi: tinggi2Setelah })
                .then((res) => {
                    if (res.status == 200) {
                        if (res.data != null) {
                            setData((d) => {
                                const calc = pf(res.data.volume) - pf(d.volume_sebelumnya_kedua);
                                const calc2 = pf(res.data.volume) - pf(d.volume_sebelumnya_kedua) - pf(d.volume) * -1;
                                return {
                                    ...d,
                                    volume_sebelumnya_kedua_setelah: res.data.volume,
                                    volume_kedua: teks(calc),
                                    volume_selisih_kedua: teks(calc2),
                                };
                            });
                            setCanSubmit(true);
                        } else {
                            setData((d) => ({ ...d, volume_sebelumnya_kedua_setelah: 'Tidak ada Data', volume_kedua: '0' }));
                            setCanSubmit(false);
                        }
                    }
                })
                .catch((err) => console.error(err));
        }
    };

    // ---------- handlers ----------
    const onDombak1 = (v) => {
        setData('dombak_id', v);
        const snap = { dombakId: v, tinggi: data.tinggi_dombak, tinggiSetelah: data.tinggi_dombak_setelahnya };
        checkKonv1('sebelumnya', snap);
        checkKonv1('setelahnya', snap);
        checkVolume1(v);
    };
    const onTinggi1Blur = () =>
        checkKonv1('sebelumnya', { dombakId: data.dombak_id, tinggi: data.tinggi_dombak, tinggiSetelah: data.tinggi_dombak_setelahnya });
    const onTinggi1SetelahBlur = () =>
        checkKonv1('setelahnya', { dombakId: data.dombak_id, tinggi: data.tinggi_dombak, tinggiSetelah: data.tinggi_dombak_setelahnya });

    const onDombak2 = (v) => {
        setData('dombak_kedua_id', v);
        const snap = { dombak2Id: v, tinggi2: data.tinggi_dombak_kedua, tinggi2Setelah: data.tinggi_dombak_kedua_setelah };
        checkKonv2('sebelumnya', snap);
        checkKonv2('setelahnya', snap);
        checkVolume2(v);
    };
    const onTinggi2Blur = () =>
        checkKonv2('sebelumnya', { dombak2Id: data.dombak_kedua_id, tinggi2: data.tinggi_dombak_kedua, tinggi2Setelah: data.tinggi_dombak_kedua_setelah });
    const onTinggi2SetelahBlur = () =>
        checkKonv2('setelahnya', { dombak2Id: data.dombak_kedua_id, tinggi2: data.tinggi_dombak_kedua, tinggi2Setelah: data.tinggi_dombak_kedua_setelah });

    const submit = (e) => {
        e.preventDefault();
        post(action, { preserveScroll: true });
    };

    const hasil = (name, label) => <Isian id={name} label={label} tipe="angka" value={data[name]} readOnly lebar={2} />;
    const tinggi = (name, label, disabled, onBlur) => (
        <Isian name={name} label={label} tipe="angka" presisi value={data[name]} disabled={disabled} onBlur={onBlur}
            hint={disabled ? 'Terbuka setelah dombak dipilih.' : undefined} onChange={(v) => setData(name, v)} />
    );

    return (
        <AppLayout title={title}>
            <PageHeading title={title} breadcrumbs={breadcrumbs} />
            <LembarForm judul={title} errors={errors} processing={processing} onSubmit={submit} backUrl={backUrl}
                nonaktif={!canSubmit} alasan="Isi tinggi kedua dombak untuk menyimpan.">
                <Bagian judul="Informasi umum" ikon="calendar-alt" urut={1}>
                    <Isian name="tanggal" label="Tanggal" tipe="date" value={data.tanggal} onChange={(v) => setData('tanggal', v)} />
                    <Isian name="waktu" label="Waktu" tipe="time" value={data.waktu} onChange={(v) => setData('waktu', v)} />
                    <Isian name="jam_kerja_id" label="Jam Kerja" tipe="select" lebar={6} value={data.jam_kerja_id} opsi={jamKerjaOptions} onChange={(v) => setData('jam_kerja_id', v)} />
                </Bagian>

                <Bagian judul="Dombak pertama (asal)" ket="Ukur tinggi sebelum dan setelah BBM dipindahkan." ikon="arrow-up" urut={2} warna="oranye">
                    <Isian name="dombak_id" label="Dombak" tipe="select" kosong="Silakan pilih dombak" value={data.dombak_id} opsi={dombakOptions} onChange={onDombak1} />
                    <Isian id="volume_tercatat" label="Volume Tercatat Terakhir (liter)" tipe="angka" value={data.volume_tercatat} readOnly />
                    {tinggi('tinggi_dombak', 'Tinggi Dombak Sebelum (cm)', tinggi1Disabled, onTinggi1Blur)}
                    {tinggi('tinggi_dombak_setelahnya', 'Tinggi Dombak Setelah (cm)', tinggi1Disabled, onTinggi1SetelahBlur)}
                    {hasil('volume_sebelumnya', 'Volume Sebelumnya (liter)')}
                    {hasil('volume_setelah', 'Volume Setelah (liter)')}
                    {hasil('volume', 'Volume Dipindahkan (liter)')}
                </Bagian>

                <Bagian judul="Dombak kedua (tujuan)" ket="Ukur tinggi sebelum dan setelah BBM diterima." ikon="arrow-down" urut={3} warna="teal">
                    {dombak2Empty && (
                        <Catatan warna="oranye" ikon="exclamation-triangle">
                            Tidak ada dombak lain dengan produk yang sama sebagai tujuan transfer. Tautkan dombak lain ke
                            produk ini dulu di menu <strong>Master → Dombak</strong>.
                        </Catatan>
                    )}
                    <Isian name="dombak_kedua_id" label="Dombak Kedua" tipe="select" disabled={dombak2Disabled}
                        kosong={dombak2Disabled ? 'Pilih dombak pertama dahulu' : 'Silakan pilih dombak kedua'}
                        value={data.dombak_kedua_id} opsi={dombak2Options} onChange={onDombak2} />
                    <Isian id="volume_sebelumnya_kedua_terakhir" label="Volume Tercatat Terakhir (liter)" tipe="angka" value={data.volume_sebelumnya_kedua_terakhir} readOnly />
                    {tinggi('tinggi_dombak_kedua', 'Tinggi Dombak Sebelum (cm)', tinggi2Disabled, onTinggi2Blur)}
                    {tinggi('tinggi_dombak_kedua_setelah', 'Tinggi Dombak Setelah (cm)', tinggi2Disabled, onTinggi2SetelahBlur)}
                    {hasil('volume_sebelumnya_kedua', 'Volume Sebelumnya (liter)')}
                    {hasil('volume_sebelumnya_kedua_setelah', 'Volume Setelah (liter)')}
                    {hasil('volume_kedua', 'Volume Terpindah (liter)')}
                    <Isian id="volume_selisih_kedua" label="Loss/Profit (liter)" tipe="angka" value={data.volume_selisih_kedua} readOnly lebar={6} />
                </Bagian>
            </LembarForm>
        </AppLayout>
    );
}
