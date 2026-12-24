<?php

namespace App\Exports;

use App\Imports\MemberImport;
use App\Models\Member;
use Maatwebsite\Excel\Concerns\FromCollection;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;
use Maatwebsite\Excel\Concerns\WithCustomValueBinder;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithStyles;
use Maatwebsite\Excel\Concerns\WithTitle;
use PhpOffice\PhpSpreadsheet\Cell\StringValueBinder;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

/**
 * Daftar pegawai dengan judul, urutan, dan isian yang sama seperti template impor,
 * tanpa kata sandi. Semua sel berupa teks: nol di depan NIK dan nomor telepon tetap
 * ada, dan nama yang diawali "=" tidak dijalankan sebagai rumus.
 */
class MemberExport extends StringValueBinder implements FromCollection, ShouldAutoSize, WithCustomValueBinder, WithHeadings, WithStyles, WithTitle
{
    private static function kolom(): array
    {
        return array_diff_key(MemberImport::COLUMNS, ['password' => 0]) + ['jabatan' => 'Jabatan'];
    }

    public function title(): string
    {
        return 'Pegawai';
    }

    public function headings(): array
    {
        return array_values(self::kolom());
    }

    public function collection()
    {
        $ya = fn ($nilai) => filter_var($nilai, FILTER_VALIDATE_BOOLEAN);

        return Member::with(['ktp', 'status_member', 'user_login', 'jabatan'])->get()
            ->sortBy(fn ($m) => mb_strtolower((string) $m->ktp?->nama))->values()
            ->map(function ($m) use ($ya) {
                $isi = [
                    'jenis_kelamin' => ucfirst((string) $m->ktp?->jenis_kelamin),
                    'verified' => $ya($m->ktp?->verified) ? 'Terverifikasi' : 'Tidak Terverifikasi',
                    'status' => $m->status_member?->nama_status,
                    'username' => $m->user_login?->username,
                    'is_aktif' => $ya($m->user_login?->is_aktif) ? 'Aktif' : 'Tidak Aktif',
                    'jabatan' => $m->jabatan->pluck('nama_jabatan')->implode(', '),
                ] + ($m->ktp?->only(['nik', 'nama', 'tempat_lahir', 'tanggal_lahir']) ?? []);

                return array_map(fn ($kolom) => (string) ($isi[$kolom] ?? $m->getAttribute($kolom)), array_keys(self::kolom()));
            });
    }

    public function styles(Worksheet $sheet): void
    {
        $akhir = $sheet->getHighestColumn();
        $sheet->getStyle('A:'.$akhir)->getNumberFormat()->setFormatCode('@');
        $sheet->getStyle("A1:{$akhir}1")->applyFromArray(['font' => ['bold' => true], 'fill' => ['fillType' => 'solid', 'color' => ['rgb' => 'DBEAFE']]]);
        $sheet->freezePane('A2');
        $sheet->setAutoFilter($sheet->calculateWorksheetDimension());
    }
}
