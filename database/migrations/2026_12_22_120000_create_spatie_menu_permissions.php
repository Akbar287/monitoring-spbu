<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        foreach (['permissions', 'roles'] as $tableName) {
            Schema::create($tableName, function (Blueprint $table) {
                $table->id();
                $table->string('name');
                $table->string('guard_name');
                $table->timestamps();
                $table->unique(['name', 'guard_name']);
            });
        }

        // Jabatan yang menerima role memakai UUID. ID internal Spatie tetap bigint.
        foreach (['permissions' => 'permission_id', 'roles' => 'role_id'] as $name => $key) {
            Schema::create('model_has_'.$name, function (Blueprint $table) use ($name, $key) {
                $table->foreignId($key)->constrained($name)->cascadeOnDelete();
                $table->string('model_type');
                $table->uuid('model_id');
                $table->index(['model_id', 'model_type']);
                $table->primary([$key, 'model_id', 'model_type'], 'model_'.$name.'_primary');
            });
        }
        Schema::create('role_has_permissions', function (Blueprint $table) {
            $table->foreignId('permission_id')->constrained('permissions')->cascadeOnDelete();
            $table->foreignId('role_id')->constrained('roles')->cascadeOnDelete();
            $table->primary(['permission_id', 'role_id']);
        });

        Schema::create('menu_permission_settings', function (Blueprint $table) {
            $table->unsignedSmallInteger('id')->primary();
            $table->unsignedBigInteger('revision')->default(0);
            $table->json('draft')->nullable();
            $table->timestamp('published_at')->nullable();
            $table->uuid('published_by')->nullable();
            $table->timestamps();
        });
        DB::table('menu_permission_settings')->insert(['id' => 1, 'created_at' => now()]);
    }

    public function down(): void
    {
        foreach (['menu_permission_settings', 'role_has_permissions', 'model_has_roles',
            'model_has_permissions', 'roles', 'permissions'] as $tableName) {
            Schema::dropIfExists($tableName);
        }
    }
};
