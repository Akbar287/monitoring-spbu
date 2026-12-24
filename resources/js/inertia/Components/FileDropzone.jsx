import { usePage } from '@inertiajs/react';
import { useCallback, useEffect, useState } from 'react';
import { useDropzone } from 'react-dropzone';
import './form3d.css';

// Area unggah file drag-n-drop (react-dropzone) — dipakai semua field
// type `file` di Form/Index. Satu file; gambar mendapat preview thumbnail.
// Filter ekstensi diterapkan pada file picker via atribut accept native
// (validasi final tetap di server).
const fmtSize = (b) => {
    if (b >= 1048576) return (b / 1048576).toFixed(2) + ' MB';
    if (b >= 1024) return (b / 1024).toFixed(1) + ' KB';
    return b + ' B';
};

export default function FileDropzone({ value, onChange, accept, error, maxSizeKb }) {
    const { uploadMaxKb } = usePage().props;
    const limitKb = maxSizeKb ?? uploadMaxKb ?? 2048;
    const limitLabel = limitKb >= 1024 ? (limitKb / 1024).toFixed(limitKb % 1024 === 0 ? 0 : 1) + ' MB' : limitKb + ' KB';

    const [preview, setPreview] = useState(null);
    const [sizeError, setSizeError] = useState(null);

    useEffect(() => {
        if (value && value.type && value.type.startsWith('image/')) {
            const url = URL.createObjectURL(value);
            setPreview(url);
            return () => URL.revokeObjectURL(url);
        }
        setPreview(null);
        return undefined;
    }, [value]);

    const onDrop = useCallback(
        (accepted, rejected) => {
            if (rejected.length > 0) {
                const r = rejected[0];
                const tooLarge = r.errors?.some((e) => e.code === 'file-too-large');
                setSizeError(
                    tooLarge
                        ? `Ukuran file "${r.file.name}" (${fmtSize(r.file.size)}) melebihi batas maksimal ${limitLabel}.`
                        : 'File tidak dapat diterima.'
                );
                onChange(null);
                return;
            }
            if (accepted.length > 0) {
                setSizeError(null);
                onChange(accepted[0]);
            }
        },
        [onChange, limitLabel]
    );

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        multiple: false,
        noClick: false,
        maxSize: limitKb * 1024,
    });

    const salah = error || sizeError;

    if (value) {
        return (
            <div className="f3-berkas">
                {preview ? <img src={preview} alt="Pratinjau berkas" />
                    : <span><i className={'fas fa-' + (/\.xlsx?$/i.test(value.name) ? 'file-excel' : 'file-alt')} aria-hidden="true" /></span>}
                <div>
                    <strong title={value.name}>{value.name}</strong>
                    {fmtSize(value.size)}
                </div>
                <button type="button" className="f3-kecil rona-merah" aria-label="Hapus file" onClick={() => onChange(null)}>
                    <i className="fas fa-times" aria-hidden="true" /> Hapus
                </button>
            </div>
        );
    }

    return (
        <>
            <div {...getRootProps({
                className: 'f3-unggah' + (isDragActive ? ' seret' : salah ? ' salah' : ''),
                role: 'button', 'aria-label': 'Pilih atau seret file ke sini',
            })}>
                <input {...getInputProps({ accept: accept || undefined })} />
                <span className="f3-map" aria-hidden="true">
                    <span className="belakang" /><span className="kertas"><i className="fas fa-file-alt" /></span><span className="depan" />
                </span>
                <strong>{isDragActive ? 'Lepaskan file di sini' : 'Seret file ke sini'}</strong>
                <small>atau <u>pilih dari perangkat</u>{accept ? ` (${accept})` : ''} · Maks. {limitLabel}</small>
            </div>
            {sizeError && <p className="f3-galat" role="alert"><i className="fas fa-exclamation-circle" aria-hidden="true" /> {sizeError}</p>}
        </>
    );
}
