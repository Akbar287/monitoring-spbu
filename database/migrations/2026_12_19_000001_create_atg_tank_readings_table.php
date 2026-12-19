<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('atg_tank_readings', function (Blueprint $table) {
            $table->id();
            $table->string('site', 80);
            $table->unsignedSmallInteger('tank');
            $table->unsignedBigInteger('source_id')->nullable();
            $table->integer('product')->nullable();
            $table->dateTime('measured_at', 6)->comment('Waktu pengukuran WIB (Asia/Jakarta)');
            $table->decimal('level_mm', 18, 6)->nullable();
            $table->decimal('temp_c', 18, 6)->nullable();
            $table->decimal('volume_l', 18, 6)->nullable();
            $table->decimal('tc_volume_l', 18, 6)->nullable();
            $table->decimal('water', 18, 6)->nullable();
            $table->boolean('history_synced')->default(false);

            $table->unique(['site', 'tank', 'measured_at'], 'atg_readings_site_tank_time_unique');
            $table->index(['tank', 'measured_at'], 'atg_readings_tank_time_index');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('atg_tank_readings');
    }
};
