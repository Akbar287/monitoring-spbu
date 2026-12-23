<?php

namespace App\Imports;

use App\Support\JadwalKerja;
use App\Support\JadwalKerjaExcel;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Shared\Date;
use ZipArchive;

final class JadwalKerjaImport
{
    // Judul kolom template lama; urutan kolomnya sama dengan template sekarang.
    private const OLD_HEADERS = ['member_id', 'jabatan_id', 'tanggal', 'jam_kerja', 'nozzle_id'];
    private const MAX_ERRORS = 50;

    /** @return array{created: int, skipped: int} jumlah jadwal baru dan jadwal yang sudah ada */
    public function store(UploadedFile $file): array
    {
        return JadwalKerja::save($this->resolve($this->read($file->getPathname())));
    }

    /** Cocokkan nama dengan data master. */
    private function resolve(array $rows): array
    {
        $members = JadwalKerjaExcel::assignments()->groupBy(fn ($row) => $this->normalize($row->username));
        $shifts = $this->idsByName(JadwalKerjaExcel::shifts());
        $nozzles = $this->idsByName(JadwalKerjaExcel::nozzles());

        $schedules = [];
        $errors = [];
        foreach ($rows as $line => $row) {
            $issues = [];
            foreach (JadwalKerjaExcel::HEADERS as $i => $label) {
                if ($row[$i] === '') {
                    $issues[] = $label.' wajib diisi.';
                }
            }

            [$username, $role, $date, $shift, $nozzle] = $row;
            $assignment = null;
            if ($username !== '') {
                $roles = $members->get($this->normalize($username));
                if (! $roles) {
                    $issues[] = 'Username "'.$username.'" tidak ditemukan atau belum memiliki jabatan.';
                } elseif ($role !== '') {
                    $assignment = $roles->first(fn ($item) => $this->normalize($item->nama_jabatan) === $this->normalize($role));
                    if (! $assignment) {
                        $issues[] = 'Jabatan "'.$role.'" bukan jabatan '.$username.' ('.$roles->pluck('nama_jabatan')->implode(', ').').';
                    }
                }
            }
            $day = $date === '' ? null : $this->date($date);
            if ($date !== '' && ! $day) {
                $issues[] = 'Tanggal "'.$date.'" harus berupa tanggal Excel atau YYYY-MM-DD.';
            }
            $shiftId = $shift === '' ? null : $this->find($shifts, $shift, 'Jam kerja', $issues);
            $nozzleIds = match (true) {
                $nozzle === '' => [],
                $this->normalize($nozzle) === 'all' => $nozzles->flatten()->all(),
                default => array_filter([$this->find($nozzles, $nozzle, 'Nozzle', $issues)]),
            };

            if ($issues) {
                $errors[$line] = 'Baris '.$line.' — '.implode(' ', $issues);
                continue;
            }

            $schedules[] = [
                'member_id' => $assignment->member_id, 'jabatan_id' => $assignment->jabatan_id,
                'jam_kerja_id' => $shiftId, 'tanggal' => $day, 'nozzle' => $nozzleIds,
            ];
        }

        if ($errors) {
            $messages = [];
            foreach (array_slice($errors, 0, self::MAX_ERRORS, true) as $line => $message) {
                $messages['row_'.$line] = $message;
            }
            if (count($errors) > self::MAX_ERRORS) {
                $messages['row_more'] = 'Masih ada '.(count($errors) - self::MAX_ERRORS).' baris lain yang perlu diperbaiki.';
            }
            throw ValidationException::withMessages($messages);
        }

        return $schedules;
    }

    /** @return array<int, array<int, string>> nilai kolom A–E per nomor baris */
    private function read(string $path): array
    {
        try {
            $this->checkSize($path);
            $book = IOFactory::createReaderForFile($path, [IOFactory::READER_XLSX, IOFactory::READER_XLS])
                ->setReadDataOnly(true)->setReadEmptyCells(false)->load($path);
            $sheet = $book->getSheetByName('Jadwal');
            $headers = $sheet ? array_map(fn ($value) => $this->normalize((string) $value), $sheet->rangeToArray('A1:E1', null, false, false)[0]) : [];
            if ($headers !== array_map([$this, 'normalize'], JadwalKerjaExcel::HEADERS) && $headers !== self::OLD_HEADERS) {
                $this->invalid('Gunakan lembar Jadwal dengan judul dan urutan kolom sesuai template.');
            }
            $last = $sheet->getHighestDataRow();
            if ($last > JadwalKerjaExcel::MAX_ROWS + 1) {
                $this->invalid('Maksimal '.JadwalKerjaExcel::MAX_ROWS.' baris jadwal dalam satu file.');
            }

            $rows = [];
            for ($line = 2; $line <= $last; $line++) {
                $row = [];
                foreach (range(1, 5) as $column) {
                    $cell = $sheet->getCell([$column, $line]);
                    // Rumus sederhana (mis. =C2+1) dibaca dari hasil yang disimpan Excel.
                    $value = $cell->isFormula() ? $cell->getOldCalculatedValue() : $cell->getValue();
                    if ($column === 3 && is_numeric($value) && $value >= 1 && $value <= 2958465) {
                        $value = Date::excelToDateTimeObject(floor((float) $value))->format('Y-m-d');
                    }
                    $row[] = trim((string) $value);
                }
                if (implode('', $row) !== '') {
                    $rows[$line] = $row;
                }
            }
            if (! $rows) {
                $this->invalid('Lembar Jadwal masih kosong. Isi data mulai baris 2.');
            }

            return $rows;
        } catch (ValidationException $e) {
            throw $e;
        } catch (\Throwable) {
            $this->invalid('File Excel tidak dapat dibaca. Unduh kembali template lalu simpan sebagai .xlsx.');
        } finally {
            if (isset($book)) {
                $book->disconnectWorksheets();
            }
        }
    }

    private function checkSize(string $path): void
    {
        $zip = new ZipArchive();
        if ($zip->open($path) !== true) {
            return; // .xls bukan arsip zip
        }
        $size = 0;
        for ($i = 0; $i < $zip->numFiles; $i++) {
            $size += $zip->statIndex($i)['size'];
        }
        $zip->close();
        if ($size > 16 * 1024 * 1024) {
            $this->invalid('Isi file terlalu besar. Gunakan template tanpa gambar atau lampiran tambahan.');
        }
    }

    private function date(string $value): ?string
    {
        return Carbon::hasFormat($value, 'Y-m-d') && Carbon::createFromFormat('!Y-m-d', $value)->format('Y-m-d') === $value ? $value : null;
    }

    private function idsByName(Collection $names): Collection
    {
        return $names->mapToGroups(fn ($name, $id) => [$this->normalize($name) => $id]);
    }

    private function find(Collection $ids, string $name, string $label, array &$issues): ?string
    {
        $found = $ids->get($this->normalize($name), collect());
        if ($found->count() === 1) {
            return $found->first();
        }
        $issues[] = $label.' "'.$name.'" '.($found->isEmpty() ? 'tidak ditemukan.' : 'terdaftar lebih dari satu kali di aplikasi.');

        return null;
    }

    private function normalize(string $value): string
    {
        return Str::lower(trim($value));
    }

    private function invalid(string $message): never
    {
        throw ValidationException::withMessages(['file' => $message]);
    }
}
