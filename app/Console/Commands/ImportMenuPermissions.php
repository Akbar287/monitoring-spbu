<?php

namespace App\Console\Commands;

use App\Models\Jabatan;
use App\Support\MenuPermissionPlan;
use App\Support\PermissionCatalog;
use Illuminate\Console\Command;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\Reader\Xlsx;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;
use RuntimeException;
use Throwable;

class ImportMenuPermissions extends Command
{
    protected $signature = 'permission:import {file : Lokasi matriks .xlsx} {--draft : Simpan draf} {--apply : Aktifkan setelah validasi}';

    protected $description = 'Periksa matriks izin Web dan Mobile tanpa mengubah akses, kecuali dengan --apply';

    public function handle(): int
    {
        try {
            $path = $this->argument('file');
            if (! is_file($path) || strtolower(pathinfo($path, PATHINFO_EXTENSION)) !== 'xlsx') {
                throw new RuntimeException('Pilih berkas Excel .xlsx yang tersedia.');
            }
            $roles = Jabatan::where('is_aktif', true)->whereHas('level', fn ($q) => $q->where('is_aktif', true))->get();
            $ids = $roles->pluck('jabatan_id', 'nama_jabatan')->all();
            if (! $ids || count($ids) !== $roles->count()) {
                throw new RuntimeException('Daftar jabatan aktif kosong atau memiliki nama ganda.');
            }

            $sheets = ['Web' => PermissionCatalog::web(), 'Mobile' => PermissionCatalog::mobile()];
            $reader = new Xlsx();
            $reader->setLoadSheetsOnly(array_keys($sheets));
            $book = $reader->load($path);
            $matrix = [];
            $report = [];
            foreach ($sheets as $channel => $menus) {
                $sheet = $book->getSheetByName($channel);
                if (! $sheet) {
                    throw new RuntimeException("Lembar $channel tidak ditemukan.");
                }
                foreach ($this->readSheet($sheet, $menus, $ids) as $id => $permissions) {
                    $matrix[$id][$channel] = $permissions;
                    $counts = array_count_values($permissions);
                    $report[] = [$channel, array_search($id, $ids, true), $counts['Tolak'] ?? 0,
                        $counts['Lihat'] ?? 0, $counts['Kelola'] ?? 0];
                }
            }

            $this->table(['Layanan', 'Jabatan', ...PermissionCatalog::OPTIONS], $report);
            if ($this->option('draft')) {
                if ($this->option('apply')) {
                    throw new RuntimeException('Pilih salah satu opsi --draft atau --apply.');
                }
                MenuPermissionPlan::save($matrix, null, false);
                $this->info('Draf tersimpan. Izin aktif belum berubah.');

                return self::SUCCESS;
            }
            if (! $this->option('apply')) {
                $this->info('Matriks valid. Tidak ada perubahan akses.');

                return self::SUCCESS;
            }

            MenuPermissionPlan::save($matrix, null, true);
            $this->info('Izin Web dan Mobile aktif. Pengguna akan mendapat izin baru pada permintaan berikutnya.');

            return self::SUCCESS;
        } catch (Throwable $error) {
            $this->error($error->getMessage());

            return self::FAILURE;
        } finally {
            if (isset($book)) {
                $book->disconnectWorksheets();
            }
        }
    }

    private function readSheet(Worksheet $sheet, array $menus, array $ids): array
    {
        $name = $sheet->getTitle();
        $gap = 5 + count($menus) - Coordinate::columnIndexFromString($sheet->getHighestDataColumn());
        $missing = $name === 'Mobile' ? match ($gap) {
            1 => ['persediaan/volume-dombak' => 'Tolak'],
            3 => ['persediaan/volume-dombak' => 'Tolak', 'procurement/kitir' => 'Tolak', 'persediaan/validasi-penerimaan' => 'Tolak'],
            default => [],
        } : [];
        if ($missing) {
            $menus = array_diff_key($menus, $missing);
            if ($this->option('apply')) {
                throw new RuntimeException('Excel lama belum memuat semua menu Mobile. Gunakan --draft dan tinjau izin baru di aplikasi.');
            }
            $this->warn(implode(', ', array_keys($missing)).' diisi Tolak. Tinjau di Role & Permission sebelum aktivasi.');
        }
        $lastColumn = Coordinate::stringFromColumnIndex(5 + count($menus));
        if ($sheet->getHighestDataColumn() !== $lastColumn || $sheet->getHighestDataRow() !== 7 + count($ids)) {
            throw new RuntimeException("Jumlah kolom menu atau baris jabatan di $name berbeda dari aplikasi.");
        }

        $columns = [];
        for ($i = 0; $i < count($menus); $i++) {
            $col = Coordinate::stringFromColumnIndex(6 + $i);
            $labels = [$sheet->getCell($col.'6')->getValue(), $sheet->getCell($col.'7')->getValue()];
            $key = array_search($labels, $menus, true);
            if ($key === false || in_array($key, $columns, true)) {
                throw new RuntimeException("Judul menu $name!$col tidak dikenal atau ganda.");
            }
            $columns[$col] = $key;
        }

        $rows = [];
        for ($i = 8; $i <= 7 + count($ids); $i++) {
            $role = $sheet->getCell('B'.$i)->getValue();
            if (! is_string($role) || ! isset($ids[$role]) || isset($rows[$ids[$role]])) {
                throw new RuntimeException("Jabatan $name!B$i tidak dikenal, tidak aktif, atau ganda.");
            }
            $rows[$ids[$role]] = $missing;
            foreach ($columns as $col => $key) {
                // Baca nilai literal saja. Jangan pernah mengeksekusi rumus dari berkas masukan.
                $value = $sheet->getCell($col.$i)->getValue();
                if (! in_array($value, PermissionCatalog::OPTIONS, true)) {
                    throw new RuntimeException("Isi $name!$col$i dengan Tolak, Lihat, atau Kelola.");
                }
                $rows[$ids[$role]][$key] = $value;
            }
        }

        return $rows;
    }
}
