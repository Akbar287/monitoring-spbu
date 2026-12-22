<?php

namespace App\Support\Procurement;

use App\Models\FileLo;
use App\Models\ValidasiPenerimaanComponents as Komponen;
use App\Support\Upload;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Throwable;

final class BuktiPenerimaan
{
    public static function simpan(Request $request, FileLo $fileLo, Komponen $komponen)
    {
        $data = $request->validate([
            'foto' => ['nullable', 'image', 'mimes:jpg,jpeg,png,webp', 'max:'.Upload::maxKb()],
            'catatan' => ['nullable', 'string', 'max:2000'],
        ], [
            'foto.image' => 'Berkas harus berupa foto.',
            'foto.mimes' => 'Gunakan foto JPG, PNG, atau WebP.',
            'foto.max' => 'Ukuran foto melebihi batas unggahan.',
            'catatan.max' => 'Catatan maksimal 2.000 karakter.',
        ]);

        $disk = Storage::disk('local');
        $baru = null;
        try {
            $lama = DB::transaction(function () use ($fileLo, $komponen, $data, &$baru) {
                // Kunci LO yang sama saat mengganti bukti dan saat mencatat penerimaan.
                $lo = FileLo::lockForUpdate()->findOrFail($fileLo->getKey());
                abort_unless(FileLo::menungguPenerimaan()->whereKey($lo)->exists(), 409);
                abort_unless($komponen->refresh()->aktif, 404);
                $bukti = $lo->validasi_penerimaan()->firstOrNew(['validasi_penerimaan_components_id' => $komponen->getKey()]);
                $lama = $bukti->exists ? $bukti->path() : null;
                if ($foto = $data['foto'] ?? null) {
                    $baru = $foto->store('validasi-penerimaan/'.$lo->getKey(), 'local');
                    if (! $baru) {
                        throw ValidationException::withMessages(['foto' => 'Foto gagal disimpan. Coba unggah kembali.']);
                    }
                    $bukti->nama_file = basename($baru);
                    $bukti->nama_dokumen = mb_substr($foto->getClientOriginalName(), 0, 255);
                } elseif (! $bukti->exists || ! $bukti->tersedia()) {
                    throw ValidationException::withMessages(['foto' => 'Pilih foto terlebih dahulu.']);
                }
                if (array_key_exists('catatan', $data)) {
                    $bukti->catatan = $data['catatan'];
                }
                $bukti->saveOrFail();

                return $lama;
            });
        } catch (Throwable $e) {
            if ($baru) {
                $disk->delete($baru);
            }
            throw $e;
        }

        if ($baru && $lama && $baru !== $lama) {
            $disk->delete($lama);
        }
    }
}
