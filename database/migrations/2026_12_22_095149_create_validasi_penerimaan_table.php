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
        Schema::create('validasi_penerimaan', function (Blueprint $table) {
            $table->uuid('validasi_penerimaan_id')->primary();
            $table->uuid('validasi_penerimaan_components_id');
            $table->uuid('file_lo_id');
            $table->string('nama_file');
            $table->string('nama_dokumen');
            $table->text('catatan')->nullable();
            $table->timestamps();

            $table->foreign('validasi_penerimaan_components_id')->references('validasi_penerimaan_components_id')->on('validasi_penerimaan_components')->cascadeOnDelete();
            $table->foreign('file_lo_id')->references('file_lo_id')->on('file_lo')->cascadeOnDelete();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('validasi_penerimaan');
    }
};
