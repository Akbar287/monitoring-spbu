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
        Schema::create('kitir_produk', function (Blueprint $table) {
            $table->uuid('kitir_produk_id')->primary();
            $table->uuid('kitir_id');
            $table->uuid('produk_id');
            $table->decimal('stok_lo', 16, 6);
            $table->decimal('stok_rencana', 16, 6);
            $table->decimal('stok_sisa', 16, 6);
            $table->text('keterangan')->nullable();
            $table->timestamps();

            $table->foreign('kitir_id')->references('kitir_id')->on('kitir')->cascadeOnDelete();
            $table->foreign('produk_id')->references('produk_id')->on('produk')->cascadeOnDelete();
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('kitir_produk');
    }
};
