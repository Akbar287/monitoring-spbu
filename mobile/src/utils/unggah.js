// Samakan dengan App\Support\Upload::MAKS_KB di server.
export const MAKS_UNGGAH_KB = 5120;

/** Tolak berkas terlalu besar sebelum dikirim. Tanpa fileSize, server yang memeriksa. */
export function cekUkuran(aset, maksKb = MAKS_UNGGAH_KB) {
    if (aset?.fileSize > maksKb * 1024) {
        throw new Error(`Ukuran gambar maksimal ${String(Math.round((maksKb / 1024) * 10) / 10).replace('.', ',')} MB.`);
    }
}
