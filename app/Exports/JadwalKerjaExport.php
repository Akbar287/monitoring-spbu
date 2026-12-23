<?php

namespace App\Exports;

use App\Support\JadwalKerjaExcel;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Cell\DataValidation;
use PhpOffice\PhpSpreadsheet\NamedRange;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

final class JadwalKerjaExport
{
    public function write(string $path): void
    {
        $book = new Spreadsheet();
        $sheet = $book->getActiveSheet()->setTitle('Jadwal');
        $sheet->fromArray(JadwalKerjaExcel::HEADERS);
        $ref = $book->createSheet()->setTitle('Referensi');
        $ref->fromArray(['Username', 'Jabatan Pegawai', 'Petunjuk Pengisian', 'Jam Kerja', 'Nozzle', 'Daftar Jabatan']);

        foreach ([$sheet, $ref] as $ws) {
            $ws->freezePane('A2');
            $ws->getRowDimension(1)->setRowHeight(26);
            $ws->getStyle('A1:E1')->applyFromArray([
                'font' => ['bold' => true, 'color' => ['rgb' => 'FFFFFF']],
                'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => $ws === $sheet ? '244B84' : '08756B']],
                'alignment' => ['vertical' => 'center'],
            ]);
            foreach (['A' => 26, 'B' => 32, 'C' => 20, 'D' => 28, 'E' => 22] as $column => $width) {
                $ws->getColumnDimension($column)->setWidth($width);
                $sheet->getStyle($column)->getNumberFormat()->setFormatCode($column === 'C' ? 'yyyy-mm-dd' : '@');
            }
        }
        $ref->getColumnDimension('C')->setWidth(75);
        $ref->duplicateStyle($ref->getStyle('A1'), 'F1');
        $ref->getColumnDimension('F')->setWidth(32);
        $ref->fromArray([
            ['Isi lembar Jadwal mulai baris 2. Semua kolom wajib diisi.'],
            ['Salin pasangan username dan jabatan dari kolom A dan B di sini.'],
            ['Gunakan tanggal Excel atau teks YYYY-MM-DD, misalnya 2026-12-31.'],
            ['Pilih jam kerja dan nozzle dari daftar terpisah di kolom D dan E.'],
            ['Gunakan all untuk semua nozzle. Untuk beberapa nozzle, ulangi jadwal'],
            ['pada baris berikutnya dan ganti nama nozzle. Jadwal lama dilewati.'],
        ], null, 'C2');

        $assignments = JadwalKerjaExcel::assignments();
        $lists = [
            'A' => $assignments->pluck('username'),
            'B' => $assignments->pluck('nama_jabatan'),
            'D' => JadwalKerjaExcel::shifts()->values(),
            'E' => JadwalKerjaExcel::nozzles()->values()->prepend('all'),
            'F' => $assignments->pluck('nama_jabatan')->unique()->values(),
        ];
        // Kolom Jadwal => kolom Referensi sumber pilihannya.
        $choices = ['A' => 'A', 'B' => 'F', 'D' => 'D', 'E' => 'E'];
        foreach ($lists as $column => $values) {
            if ($values->isEmpty()) {
                continue;
            }
            foreach ($values as $i => $value) {
                $ref->setCellValueExplicit($column.($i + 2), $value, DataType::TYPE_STRING);
            }
            $target = array_search($column, $choices, true);
            if ($target === false) {
                continue;
            }
            $name = 'Pilihan_'.$column;
            $range = sprintf('$%s$2:$%s$%d', $column, $column, $values->count() + 1);
            $book->addNamedRange(new NamedRange($name, $ref, $range));
            $validation = (new DataValidation())->setType(DataValidation::TYPE_LIST)
                ->setFormula1($name)->setShowDropDown(true)->setShowErrorMessage(true)
                ->setError('Pilih nilai dari lembar Referensi.')->setAllowBlank(true)
                ->setSqref($target.'2:'.$target.(JadwalKerjaExcel::MAX_ROWS + 1));
            $sheet->setDataValidation($target.'2', $validation);
        }

        try {
            (new Xlsx($book))->save($path);
        } finally {
            $book->disconnectWorksheets();
        }
    }
}
