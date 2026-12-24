<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /** Diberi guard karena kolom bisa sudah ditambahkan lewat database/sql. */
    public function up(): void
    {
        if (Schema::hasColumn('detail_rencana_pembelian', 'is_lanjut_bayar')) {
            return;
        }

        Schema::table('detail_rencana_pembelian', function (Blueprint $table) {
            // false: produk dibatalkan di tahap Pembayaran, tidak ditagih dan tidak dikirim.
            $table->boolean('is_lanjut_bayar')->default(true);
        });
    }

    public function down(): void
    {
        Schema::table('detail_rencana_pembelian', function (Blueprint $table) {
            $table->dropColumn('is_lanjut_bayar');
        });
    }
};
