<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class MemberRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /** Terima juga "true"/"false" berupa teks. */
    protected function prepareForValidation(): void
    {
        foreach (['verified', 'is_aktif'] as $field) {
            $nilai = ['true' => true, 'false' => false][$this->input($field) ?: ''] ?? null;
            if (is_string($this->input($field)) && $nilai !== null) {
                $this->merge([$field => $nilai]);
            }
        }
    }

    public function rules(): array
    {
        $member = $this->route('member');
        $telepon = ['nullable', 'string', 'max:16', 'regex:/^\+?[0-9]+$/D'];
        // NIK lama yang belum 16 digit tidak menghalangi perubahan data lain.
        $nikLama = $member && $member->ktp?->nik === $this->input('nik');

        return [
            'nik' => ['required', 'string', $nikLama ? 'max:16' : 'regex:/^[0-9]{16}$/D'],
            'nama' => ['required', 'string', 'max:128'],
            'tempat_lahir' => ['required', 'string', 'max:128'],
            'tanggal_lahir' => ['required', 'date_format:Y-m-d', 'before_or_equal:today'],
            'jenis_kelamin' => ['required', 'in:pria,wanita'],
            'verified' => ['required', 'boolean'],
            'email' => ['required', 'email', 'max:255', Rule::unique('member', 'email')->ignore($member?->getKey(), 'member_id')],
            'no_hp' => $telepon,
            'no_wa' => $telepon,
            'nama_emergency' => ['nullable', 'string', 'max:255'],
            'no_hp_emergency' => $telepon,
            'no_wa_emergency' => $telepon,
            'bergabung_sejak' => ['required', 'date_format:Y-m-d', 'after:tanggal_lahir'],
            'status_member_id' => ['required', 'uuid', 'exists:status_member,status_member_id'],
            'username' => ['required', 'string', 'max:32',
                Rule::unique('userlogin', 'username')->ignore($member?->user_login?->getKey(), 'user_login_id')],
            'password' => [$member?->user_login ? 'nullable' : 'required', 'string', 'min:8'],
            'is_aktif' => ['required', 'boolean'],
        ];
    }

    public function messages(): array
    {
        return [
            'required' => ':attribute wajib diisi.',
            'max' => ':attribute maksimal :max karakter.',
            'min' => ':attribute minimal :min karakter.',
            'in' => 'Pilih :attribute dari daftar.',
            'exists' => 'Pilih :attribute dari daftar.',
            'unique' => ':attribute ini sudah dipakai.',
            'email' => 'Format email tidak valid.',
            'regex' => ':attribute hanya boleh berisi angka dan tanda + di awal.',
            'nik.regex' => 'NIK harus terdiri dari 16 digit.',
            'date_format' => ':attribute tidak valid.',
            'before_or_equal' => 'Tanggal lahir tidak boleh di masa depan.',
            'after' => 'Tanggal bergabung harus setelah tanggal lahir.',
        ];
    }

    public function attributes(): array
    {
        return [
            'nik' => 'NIK', 'nama' => 'Nama', 'tempat_lahir' => 'Tempat lahir', 'tanggal_lahir' => 'Tanggal lahir',
            'jenis_kelamin' => 'Jenis kelamin', 'verified' => 'Verifikasi KTP', 'email' => 'Email',
            'no_hp' => 'Nomor HP', 'no_wa' => 'Nomor WhatsApp',
            'nama_emergency' => 'Nama kontak darurat',
            'no_hp_emergency' => 'Nomor HP darurat', 'no_wa_emergency' => 'Nomor WhatsApp darurat',
            'bergabung_sejak' => 'Tanggal bergabung', 'status_member_id' => 'Status pegawai',
            'username' => 'Username', 'password' => 'Password', 'is_aktif' => 'Status akun',
        ];
    }
}
