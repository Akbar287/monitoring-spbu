<?php

namespace App\Imports;

use App\Models\Ktp;
use App\Models\StatusMember;
use App\Support\Upload;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Reader\Xlsx;
use PhpOffice\PhpSpreadsheet\Shared\Date;
use ZipArchive;

final class MemberImport
{
    public const MAX_ROWS = 100;

    public const COLUMNS = [
        'nik' => 'NIK', 'nama' => 'Nama sesuai KTP', 'tempat_lahir' => 'Tempat lahir',
        'tanggal_lahir' => 'Tanggal lahir', 'jenis_kelamin' => 'Jenis kelamin', 'verified' => 'Verifikasi KTP',
        'bergabung_sejak' => 'Bergabung sejak', 'email' => 'Email', 'no_hp' => 'Nomor HP',
        'no_wa' => 'Nomor WhatsApp', 'nama_emergency' => 'Nama kontak darurat', 'no_hp_emergency' => 'Nomor HP darurat',
        'no_wa_emergency' => 'Nomor WhatsApp darurat', 'status' => 'Status member', 'username' => 'Username',
        'password' => 'Kata sandi awal', 'is_aktif' => 'Status akun',
    ];

    /** Kolom yang belum ada di tiap versi template; file lama yang sudah telanjur diisi tetap diterima. */
    private const KOLOM_BARU = [[], ['nama_emergency'], ['nama_emergency', 'no_hp_emergency', 'no_wa_emergency']];

    public static function maxKb(): int
    {
        return min(2048, Upload::maxKb());
    }

    public function store(UploadedFile $file): int
    {
        $rows = $this->read($file->getPathname());

        return DB::transaction(function () use ($rows) {
            // Serialisasi pemeriksaan duplikat antar-impor, termasuk NIK tanpa indeks unik.
            $statuses = StatusMember::orderBy('status_member_id')->lockForUpdate()->get()
                ->groupBy(fn ($status) => Str::lower(trim($status->nama_status)));
            $errors = [];
            $seen = [];
            foreach ($rows as $line => $data) {
                $messages = $this->validateRow($data);
                if ($statuses->get($data['status'], collect())->count() !== 1) {
                    $messages[] = 'Status member harus cocok dengan satu status di aplikasi.';
                }
                foreach (['nik', 'email', 'username'] as $field) {
                    $key = Str::lower($data[$field]);
                    if ($key === '') {
                        continue;
                    }
                    if (isset($seen[$field][$key])) {
                        $messages[] = self::COLUMNS[$field].' sama dengan baris '.$seen[$field][$key].'.';
                    } else {
                        $seen[$field][$key] = $line;
                    }
                }
                if ($messages) {
                    $errors[$line] = $messages;
                }
            }

            // Sertakan arsip soft delete agar identitas lama tidak dipakai ulang.
            foreach (['nik' => 'ktp', 'email' => 'member', 'username' => 'userlogin'] as $field => $table) {
                $keys = $seen[$field] ?? [];
                $existing = DB::table($table)->whereIn(DB::raw("lower($field)"), array_map('strval', array_keys($keys)))->pluck($field);
                foreach ($existing as $value) {
                    $errors[$keys[Str::lower($value)]][] = self::COLUMNS[$field].' sudah terdaftar.';
                }
            }
            if ($errors) {
                ksort($errors);
                $messages = [];
                foreach ($errors as $line => $issues) {
                    $messages['row_'.$line] = 'Baris '.$line.' — '.implode(' ', array_unique($issues));
                }
                throw ValidationException::withMessages($messages);
            }

            foreach ($rows as $data) {
                $ktp = Ktp::create([
                    'nik' => $data['nik'], 'nama' => $data['nama'], 'tempat_lahir' => $data['tempat_lahir'],
                    'tanggal_lahir' => $data['tanggal_lahir'], 'jenis_kelamin' => $data['jenis_kelamin'],
                    'verified' => $data['verified'] === 'terverifikasi',
                ]);
                $member = $ktp->member()->create([
                    'status_member_id' => $statuses[$data['status']]->first()->getKey(),
                    'bergabung_sejak' => $data['bergabung_sejak'], 'email' => $data['email'],
                    'no_hp' => $data['no_hp'] === '' ? null : $data['no_hp'],
                    'no_wa' => $data['no_wa'] === '' ? null : $data['no_wa'],
                    'nama_emergency' => ($data['nama_emergency'] ?? '') === '' ? null : $data['nama_emergency'],
                    'no_hp_emergency' => ($data['no_hp_emergency'] ?? '') === '' ? null : $data['no_hp_emergency'],
                    'no_wa_emergency' => ($data['no_wa_emergency'] ?? '') === '' ? null : $data['no_wa_emergency'],
                    'avatar' => 'default.png',
                ]);
                $member->user_login()->create([
                    'username' => $data['username'], 'password' => Hash::make($data['password']),
                    'is_aktif' => $data['is_aktif'] === 'aktif',
                ]);
            }

            return count($rows);
        });
    }

    private function validateRow(array $data): array
    {
        $validator = Validator::make($data, [
            'nik' => ['required', 'regex:/^[0-9]{16}$/D'],
            'nama' => 'required|max:128',
            'tempat_lahir' => 'required|max:128',
            'tanggal_lahir' => 'required|date_format:Y-m-d|before_or_equal:today',
            'jenis_kelamin' => 'required|in:pria,wanita',
            'verified' => 'required|in:terverifikasi,tidak terverifikasi',
            'bergabung_sejak' => 'required|date_format:Y-m-d|after:tanggal_lahir',
            'email' => 'required|email|max:255',
            'no_hp' => ['nullable', 'max:16', 'regex:/^\+?[0-9]+$/D'],
            'no_wa' => ['nullable', 'max:16', 'regex:/^\+?[0-9]+$/D'],
            'nama_emergency' => 'nullable|max:255',
            'no_hp_emergency' => ['nullable', 'max:16', 'regex:/^\+?[0-9]+$/D'],
            'no_wa_emergency' => ['nullable', 'max:16', 'regex:/^\+?[0-9]+$/D'],
            'username' => 'required|max:32',
            'password' => 'required|string|min:8',
            'is_aktif' => 'required|in:aktif,tidak aktif',
        ], [
            'required' => ':attribute wajib diisi.',
            'max' => ':attribute maksimal :max karakter.',
            'min' => ':attribute minimal :min karakter.',
            'nik.regex' => 'NIK harus terdiri dari 16 digit.',
            'regex' => ':attribute hanya boleh berisi angka dan tanda + di awal.',
            'email' => 'Format email tidak valid.',
            'in' => 'Pilih :attribute dari daftar di template.',
            'date_format' => ':attribute harus berupa tanggal Excel atau YYYY-MM-DD.',
            'before_or_equal' => 'Tanggal lahir tidak boleh di masa depan.',
            'after' => 'Tanggal bergabung harus setelah tanggal lahir.',
        ], self::COLUMNS);
        $errors = $validator->errors()->all();
        if (strlen($data['password']) > 72) {
            $errors[] = 'Kata sandi awal maksimal 72 byte.';
        }

        return $errors;
    }

    private function read(string $path): array
    {
        try {
            $this->checkArchive($path);
            $reader = new Xlsx();
            $book = $reader->setReadDataOnly(true)->setReadEmptyCells(false)->setLoadSheetsOnly('Pegawai')->load($path);
            $sheet = $book->getSheetByName('Pegawai');
            $judul = $sheet ? array_values(array_filter($sheet->rangeToArray('A1:'.Coordinate::stringFromColumnIndex(count(self::COLUMNS)).'1', null, false, false)[0], fn ($v) => $v !== null)) : [];
            $kolom = collect(self::KOLOM_BARU)->map(fn ($belumAda) => array_diff_key(self::COLUMNS, array_flip($belumAda)))
                ->first(fn ($versi) => $judul === array_values($versi));
            if (! $kolom) {
                $this->invalid('Gunakan lembar Pegawai dengan judul dan urutan kolom sesuai template.');
            }
            $akhir = Coordinate::stringFromColumnIndex(count($kolom));
            if ($sheet->getHighestDataRow() > self::MAX_ROWS + 1 || $sheet->getHighestDataColumn() !== $akhir) {
                $this->invalid('Isi hanya kolom A sampai '.$akhir.' pada baris 2 hingga '.(self::MAX_ROWS + 1).'.');
            }

            $rows = [];
            for ($line = 2; $line <= $sheet->getHighestDataRow(); $line++) {
                $data = [];
                foreach (array_keys($kolom) as $i => $field) {
                    $cell = $sheet->getCell([$i + 1, $line]);
                    $value = $cell->getValue();
                    if ($cell->isFormula() || $cell->getDataType() === DataType::TYPE_ERROR) {
                        $this->invalid("Baris $line — ".self::COLUMNS[$field].' harus berisi nilai biasa tanpa rumus.');
                    }
                    if ($cell->getDataType() === DataType::TYPE_NUMERIC && $value !== null) {
                        if (in_array($field, ['nik', 'no_hp', 'no_wa', 'no_hp_emergency', 'no_wa_emergency', 'username', 'password'], true)) {
                            $this->invalid("Baris $line — ketik ulang ".self::COLUMNS[$field].' dengan format Teks agar digit tidak berubah.');
                        }
                        if (in_array($field, ['tanggal_lahir', 'bergabung_sejak'], true)) {
                            if ($value < 1 || $value > 2958465 || (int) $value != $value) {
                                $this->invalid("Baris $line — ".self::COLUMNS[$field].' tidak valid.');
                            }
                            $value = Date::excelToDateTimeObject($value)->format('Y-m-d');
                        }
                    }
                    $data[$field] = $field === 'password' ? (string) $value : trim((string) $value);
                }
                if (! array_filter($data, fn ($value) => $value !== '')) {
                    continue;
                }
                foreach (['jenis_kelamin', 'verified', 'status', 'is_aktif'] as $field) {
                    $data[$field] = Str::lower($data[$field]);
                }
                $rows[$line] = $data;
            }
            if (! $rows) {
                $this->invalid('Lembar Pegawai masih kosong. Isi data mulai baris 2.');
            }

            return $rows;
        } catch (ValidationException $e) {
            throw $e;
        } catch (\Throwable $e) {
            $this->invalid('File Excel tidak dapat dibaca. Unduh kembali template dan simpan sebagai .xlsx.');
        } finally {
            if (isset($book)) {
                $book->disconnectWorksheets();
            }
        }
    }

    private function checkArchive(string $path): void
    {
        $zip = new ZipArchive();
        if ($zip->open($path) !== true) {
            $this->invalid('File bukan dokumen Excel yang dapat dibaca.');
        }
        try {
            $size = 0;
            for ($i = 0; $i < $zip->numFiles; $i++) {
                $entry = $zip->statIndex($i);
                $size += $entry['size'];
                if ($size > 8 * 1024 * 1024 || $zip->numFiles > 200 || str_ends_with($entry['name'], '.bin')) {
                    $this->invalid('Gunakan template Excel tanpa makro, gambar, atau lampiran tambahan.');
                }
            }
        } finally {
            $zip->close();
        }
    }

    private function invalid(string $message): never
    {
        throw ValidationException::withMessages(['file_excel' => $message]);
    }
}
