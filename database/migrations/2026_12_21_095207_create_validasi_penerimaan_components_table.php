<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('validasi_penerimaan_components', function (Blueprint $table) {
            $table->uuid('validasi_penerimaan_components_id')->primary();
            $table->string('nama_validasi');
            $table->text('catatan')->nullable();
            $table->smallInteger('urutan');
            $table->boolean('wajib')->default(false);
            $table->boolean('aktif')->default(true);
            $table->timestamps();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('validasi_penerimaan_components');
    }
};
