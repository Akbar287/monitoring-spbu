<?php

namespace App\Console\Commands;

use App\Support\AtgTankReadings;
use Illuminate\Console\Command;

class SyncAtgTankReadings extends Command
{
    protected $signature = 'atg:sync {--full : Periksa ulang riwayat yang tersedia untuk semua tangki}';

    protected $description = 'Sinkronkan pembacaan volume tangki ATG ke database SPBU';

    public function handle(AtgTankReadings $readings): int
    {
        if ($readings->sync((bool) $this->option('full')) !== 200) {
            $this->warn('Sinkronisasi ATG belum lengkap. Pembacaan yang tersimpan tetap tersedia.');

            return self::FAILURE;
        }

        $this->info('Sinkronisasi pembacaan ATG selesai.');

        return self::SUCCESS;
    }
}
