import { useCallback, useEffect, useMemo, useState } from 'react';
import { Halaman, Field, Loading, Notice } from '../../components/ui';
import { BagianForm, KakiForm } from '../../components/Form';
import { SaklarField } from '../../components/Saklar';
import AngkaField from '../../components/AngkaField';
import { angkaPolos } from '../../utils/angka';
import SelectField from '../../components/SelectField';
import DateField from '../../components/DateField';
import TimeField from '../../components/TimeField';
import MultiSelectField from '../../components/MultiSelectField';
import { Petak } from '../../components/Tata';
import { Kelola } from '../../api/endpoints';
import { REGISTRY, bagianForm, fieldUntuk } from '../../master/registry';
import { useOpsi } from '../../master/OpsiContext';

/**
 * Form tambah/ubah generik untuk seluruh resource master.
 * Bentuk field dibaca dari src/master/registry.js sehingga satu layar ini
 * melayani kesembilan resource.
 */
export default function MasterFormScreen({ route, navigation }) {
    const { resource, mode = 'buat', id } = route.params;
    const konf = REGISTRY[resource];
    const fields = useMemo(() => fieldUntuk(resource, mode), [resource, mode]);
    const { ambil } = useOpsi();

    const [nilai, setNilai] = useState(() => nilaiAwal(fields));
    const [memuat, setMemuat] = useState(mode === 'ubah');
    const [proses, setProses] = useState(false);
    const [error, setError] = useState(null);

    // Mode ubah: ambil detail lalu isi form dari kunci yang namanya sama
    useEffect(() => {
        if (mode !== 'ubah' || !id) return;
        let batal = false;

        (async () => {
            try {
                const data = await Kelola.detail(konf.endpoint, id);
                if (batal) return;
                const isi = { ...nilaiAwal(fields) };
                fields.forEach((f) => {
                    if (f.type === 'password') return; // tidak pernah diisi ulang
                    const v = data[f.name];
                    if (v === undefined || v === null) return;

                    if (f.type === 'switch') isi[f.name] = Boolean(v);
                    else if (f.type === 'multiselect') isi[f.name] = (Array.isArray(v) ? v : []).map(String);
                    else if (f.type === 'number' || f.type === 'uang') isi[f.name] = angkaPolos(v);
                    else isi[f.name] = String(v);
                });
                setNilai(isi);
            } catch (e) {
                if (!batal) setError(e);
            } finally {
                if (!batal) setMemuat(false);
            }
        })();

        return () => { batal = true; };
    }, [mode, id, konf.endpoint, fields]);

    const ubah = useCallback((name, v) => setNilai((s) => ({ ...s, [name]: v })), []);

    const kirim = async () => {
        if (proses) return;
        setError(null);
        setProses(true);
        try {
            const payload = bangunPayload(fields, nilai);
            if (mode === 'ubah') {
                await Kelola.ubah(konf.endpoint, id, payload);
            } else {
                await Kelola.simpan(konf.endpoint, payload);
            }
            navigation.goBack();
        } catch (e) {
            setError(e);
        } finally {
            setProses(false);
        }
    };

    const judul = `${mode === 'ubah' ? 'Ubah' : 'Tambah'} ${konf?.label || 'Data'}`;
    if (memuat) return <Halaman judul={judul} warna="ungu" keyboard><Loading /></Halaman>;

    const kelompok = bagianForm(fields);

    return (
        <Halaman judul={judul} warna="ungu" keyboard
            form={{
                ikon: [konf?.ikon?.replace('-outline', '') ?? 'albums', 'create', 'checkmark-circle'],
                gambar: resource === 'spbu' ? 'stasiun' : resource === 'dombak' ? 'tangki' : undefined,
                pesan: mode === 'ubah' ? `Perbarui data ${konf?.label ?? ''}, lalu simpan.` : `Lengkapi data ${konf?.label ?? ''} baru.`,
            }}>
            {!!konf?.catatanForm && <Notice tone="warning">{konf.catatanForm}</Notice>}

            {kelompok.map(({ isi, ...bagian }, i) => (
                <BagianForm key={bagian.judul} {...bagian} nomor={kelompok.length > 1 ? i + 1 : undefined} urutan={i + 1}>
                        <Petak dalamKartu>{isi.map((f) => {
                            const pesanError = error?.fieldError?.(f.name);

                            if (f.type === 'switch') {
                                return (
                                    <SaklarField key={f.name} label={f.label} hint={f.hint} value={Boolean(nilai[f.name])}
                                        onChange={(v) => ubah(f.name, v)} disabled={proses} />
                                );
                            }

                            if (f.type === 'select') {
                                return (
                                    <SelectField
                                        key={f.name}
                                        cepat
                                        label={f.label + (f.required ? ' *' : '')}
                                        value={nilai[f.name]}
                                        options={ambil(f.opsi)}
                                        onChange={(v) => ubah(f.name, v)}
                                        error={pesanError}
                                        hint={f.hint}
                                        disabled={proses}
                                    />
                                );
                            }

                            if (f.type === 'multiselect') {
                                return (
                                    <MultiSelectField
                                        key={f.name}
                                        label={f.label}
                                        value={nilai[f.name]}
                                        options={ambil(f.opsi)}
                                        onChange={(v) => ubah(f.name, v)}
                                        error={pesanError}
                                        hint={f.hint}
                                        disabled={proses}
                                    />
                                );
                            }

                            if (f.type === 'time') {
                                return (
                                    <TimeField
                                        key={f.name}
                                        label={f.label + (f.required ? ' *' : '')}
                                        value={nilai[f.name]}
                                        onChange={(v) => ubah(f.name, v)}
                                        error={pesanError}
                                        hint={f.hint}
                                        disabled={proses}
                                    />
                                );
                            }

                            if (f.type === 'date') {
                                return (
                                    <DateField
                                        key={f.name}
                                        label={f.label + (f.required ? ' *' : '')}
                                        value={nilai[f.name]}
                                        onChange={(v) => ubah(f.name, v)}
                                        error={pesanError}
                                        hint={f.hint}
                                        disabled={proses}
                                    />
                                );
                            }

                            if (f.type === 'number' || f.type === 'uang') {
                                return (
                                    <AngkaField
                                        key={f.name}
                                        label={f.label + (f.required ? ' *' : '')}
                                        value={nilai[f.name]}
                                        onChangeText={(v) => ubah(f.name, v)}
                                        desimal={f.type === 'number' ? 0 : 6}
                                        presisi={f.presisi}
                                        error={pesanError}
                                        hint={f.hint}
                                        editable={!proses}
                                    />
                                );
                            }

                            return (
                                <Field
                                    key={f.name}
                                    label={f.label + (f.required ? ' *' : '')}
                                    value={nilai[f.name]}
                                    onChangeText={(v) => ubah(f.name, v)}
                                    error={pesanError}
                                    hint={f.hint}
                                    editable={!proses}
                                    multiline={f.type === 'textarea'}
                                    numberOfLines={f.type === 'textarea' ? 3 : 1}
                                    secureTextEntry={f.type === 'password'}
                                    maxLength={f.maxLength}
                                    autoCapitalize={f.autoCapitalize || (f.type === 'password' ? 'none' : 'sentences')}
                                    autoCorrect={false}
                                    keyboardType={f.keyboard || 'default'}
                                />
                            );
                        })}</Petak>
                </BagianForm>
            ))}

            <KakiForm
                error={error && (error.status === 422 ? 'Periksa kembali isian yang ditandai merah.' : error.message)}
                label={mode === 'ubah' ? 'Simpan Perubahan' : 'Simpan'}
                warna="ungu" loading={proses} onPress={kirim}
            />
        </Halaman>
    );
}

function nilaiAwal(fields) {
    return Object.fromEntries(
        fields.map((f) => {
            if (f.type === 'switch') return [f.name, Boolean(f.default)];
            if (f.type === 'multiselect') return [f.name, f.default ?? []];
            return [f.name, f.default ?? ''];
        })
    );
}

/** Ubah nilai form (semuanya string/boolean) menjadi tipe yang diharapkan API. */
function bangunPayload(fields, nilai) {
    const payload = {};

    fields.forEach((f) => {
        const v = nilai[f.name];

        if (f.type === 'switch') {
            payload[f.name] = Boolean(v);
            return;
        }

        if (f.type === 'multiselect') {
            payload[f.name] = Array.isArray(v) ? v : [];
            return;
        }

        // password kosong saat mengubah = tidak diganti
        if (f.type === 'password' && !String(v || '').trim()) return;

        if (v === '' || v === undefined || v === null) {
            if (!f.required) payload[f.name] = null;
            else payload[f.name] = '';   // biarkan server yang menolak
            return;
        }

        if (f.type === 'number' || f.type === 'uang') {
            payload[f.name] = Number(v); // AngkaField sudah memberi angka polos
        } else {
            payload[f.name] = v;
        }
    });

    return payload;
}
