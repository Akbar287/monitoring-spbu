<?php

namespace App\Http\Controllers;

use App\Imports\MemberImport;
use Illuminate\Database\QueryException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class MemberImportController extends Controller
{
    public function template(): BinaryFileResponse
    {
        return response()->download(resource_path('templates/Template-Pegawai.xlsx'));
    }

    public function store(Request $request, MemberImport $import): JsonResponse
    {
        $request->validate([
            'file_excel' => ['bail', 'required', 'file', 'max:'.MemberImport::maxKb(), 'extensions:xlsx', 'mimes:xlsx'],
        ], [
            'file_excel.required' => 'Pilih file Excel yang sudah diisi.',
            'file_excel.file' => 'File tidak dapat dibaca.',
            'file_excel.uploaded' => 'Unggahan gagal. Periksa ukuran file.',
            'file_excel.max' => 'Ukuran file melebihi batas :max KB.',
            'file_excel.extensions' => 'Gunakan template Excel berformat .xlsx.',
            'file_excel.mimes' => 'Gunakan template Excel berformat .xlsx.',
        ]);

        try {
            $count = $import->store($request->file('file_excel'));
        } catch (QueryException $e) {
            // Pesan SQL dapat memuat identitas pegawai. Jangan kirimkan nilai tersebut ke browser.
            return response()->json(['message' => 'Impor dibatalkan. Periksa apakah data sudah terdaftar atau coba lagi.'], 409);
        }

        return response()->json(['count' => $count, 'message' => $count.' pegawai berhasil ditambahkan.']);
    }
}
