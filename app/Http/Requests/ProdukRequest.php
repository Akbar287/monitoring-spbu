<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class ProdukRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, \Illuminate\Contracts\Validation\ValidationRule|array|string>
     */
    public function rules(): array
    {
        return [
            'nama_produk' => ['string', 'required'],
            'is_aktif' => ['required'],
            'is_subsidi' => ['sometimes', 'required', 'boolean'],
            'nama_jenis' => ['string', 'required'],
            'oktan' => ['integer', 'required']
        ];
    }
}
