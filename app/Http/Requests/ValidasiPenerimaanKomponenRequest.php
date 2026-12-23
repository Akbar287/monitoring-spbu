<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ValidasiPenerimaanKomponenRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'nama_validasi' => ['required', 'string', 'max:255',
                Rule::unique('validasi_penerimaan_components', 'nama_validasi')
                    ->ignore($this->route('komponen')?->getKey(), 'validasi_penerimaan_components_id')],
            'catatan' => ['nullable', 'string', 'max:2000'],
            'urutan' => ['required', 'integer', 'between:1,999'],
            'wajib' => ['required', 'boolean'],
            'aktif' => ['required', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'required' => ':attribute wajib diisi.',
            'nama_validasi.unique' => 'Nama validasi ini sudah ada.',
            'nama_validasi.max' => 'Nama validasi maksimal 255 karakter.',
            'catatan.max' => 'Petunjuk maksimal 2.000 karakter.',
            'urutan.integer' => 'Urutan harus berupa bilangan bulat.',
            'urutan.between' => 'Urutan harus antara 1 dan 999.',
        ];
    }

    public function attributes(): array
    {
        return ['nama_validasi' => 'Nama validasi', 'catatan' => 'Petunjuk', 'urutan' => 'Urutan', 'wajib' => 'Sifat', 'aktif' => 'Status'];
    }
}
