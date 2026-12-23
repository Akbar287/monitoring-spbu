<?php

namespace App\Support;

use App\Models\StatusKehadiran;
use App\Models\ValidateBarcode;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;

/** Penyimpanan jadwal kerja, dipakai input manual dan impor Excel. */
final class JadwalKerja
{
    /**
     * Baris dengan pegawai, jabatan, jam kerja, dan tanggal yang sama digabung nozzle-nya.
     * Jadwal yang sudah ada tidak diubah.
     *
     * @param  array<int, array{member_id: string, jabatan_id: string, jam_kerja_id: string, tanggal: string, nozzle: array<int, string>}>  $rows
     * @return array{created: int, skipped: int}
     */
    public static function save(array $rows): array
    {
        $schedules = [];
        foreach ($rows as $row) {
            $key = self::key($row);
            $nozzles = ($schedules[$key]['nozzle'] ?? []) + array_fill_keys($row['nozzle'], true);
            $schedules[$key] = ['nozzle' => $nozzles] + $row;
        }
        if (! $schedules) {
            return ['created' => 0, 'skipped' => 0];
        }

        return DB::transaction(function () use ($schedules) {
            // Kunci baris status agar dua penyimpanan bersamaan tidak membuat jadwal ganda.
            $status = StatusKehadiran::where('nama_kehadiran', 'Dijadwalkan')->lockForUpdate()->first();
            if (! $status) {
                throw ValidationException::withMessages(['file' => 'Status kehadiran "Dijadwalkan" belum ada di aplikasi. Hubungi admin.']);
            }

            $dates = array_column($schedules, 'tanggal');
            $existing = DB::table('penjadwalan')->whereBetween('tanggal', [min($dates), max($dates)])
                ->get(['member_id', 'jabatan_id', 'jam_kerja_id', 'tanggal'])
                ->mapWithKeys(fn ($row) => [self::key((array) $row) => true])->all();
            $new = array_diff_key($schedules, $existing);
            self::insert($new, $status->getKey());

            return ['created' => count($new), 'skipped' => count($schedules) - count($new)];
        });
    }

    /** Data QR absen baru untuk satu jadwal. */
    public static function barcode(string $scheduleId, ValidateBarcode $setting): array
    {
        $now = Carbon::now();

        return [
            'random_string_barcode_id' => (string) Str::uuid(), 'penjadwalan_id' => $scheduleId,
            'validate_barcode_id' => $setting->getKey(), 'barcode' => hash('sha512', $scheduleId.Str::random(40)),
            'start' => $now, 'finish' => $now->copy()->addSeconds((int) $setting->is_expired),
            'is_done' => false, 'is_active' => true, 'created_at' => $now, 'updated_at' => $now,
        ];
    }

    private static function insert(array $schedules, string $statusId): void
    {
        $now = Carbon::now();
        $setting = ValidateBarcode::aktif();
        foreach (array_chunk($schedules, 500) as $chunk) {
            $rows = $nozzles = $codes = [];
            foreach ($chunk as $schedule) {
                $id = (string) Str::uuid();
                foreach (array_keys($schedule['nozzle']) as $nozzleId) {
                    $nozzles[] = ['penjadwalan_id' => $id, 'nozzle_id' => $nozzleId];
                }
                unset($schedule['nozzle']);
                $rows[] = $schedule + [
                    'penjadwalan_id' => $id, 'status_kehadiran_id' => $statusId,
                    'is_attended' => false, 'is_confirm' => false, 'created_at' => $now, 'updated_at' => $now,
                ];
                $codes[] = self::barcode($id, $setting);
            }
            DB::table('penjadwalan')->insert($rows);
            foreach (array_chunk($nozzles, 1000) as $part) {
                DB::table('penjadwalan_nozzle')->insert($part);
            }
            DB::table('random_string_barcode')->insert($codes);
        }
    }

    private static function key(array $row): string
    {
        return implode('|', [$row['member_id'], $row['jabatan_id'], $row['jam_kerja_id'], substr($row['tanggal'], 0, 10)]);
    }
}
