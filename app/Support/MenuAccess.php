<?php

namespace App\Support;

use App\Models\UserLogin;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Schema;
use RuntimeException;

final class MenuAccess
{
    // Satu instance per permintaan. Gunakan ulang hasil pemetaan Spatie untuk seluruh grup menu.
    private array $assigned = [];

    public static function directory(): string
    {
        return storage_path('app/permission-menu');
    }

    public static function path(): string
    {
        return self::directory().'/active.json';
    }

    public function __construct(private ?array $matrix = null, private bool $spatie = false)
    {
    }

    public static function load(): self
    {
        if (Schema::hasTable('menu_permission_settings')) {
            $settings = DB::table('menu_permission_settings')->where('id', 1)->sole();
            if ($settings->published_at !== null) {
                return new self(null, true);
            }
        }
        if (! is_dir(self::directory()) && ! config('permission.required')) {
            return new self();
        }

        // Jangan kembali ke aturan lama jika berkas aktif hilang atau rusak.
        $data = json_decode(File::get(self::path()), true, 512, JSON_THROW_ON_ERROR);
        if (($data['version'] ?? null) !== 1 || ! is_array($data['roles'] ?? null)) {
            throw new RuntimeException('Matriks izin tidak dapat dimuat.');
        }

        return new self($data['roles']);
    }

    public function active(): bool
    {
        return $this->spatie || $this->matrix !== null;
    }

    public static function administrator(?UserLogin $user): bool
    {
        return $user?->member?->jabatan->contains(fn ($role) => $role->is_aktif
            && $role->level?->is_aktif && $role->nama_jabatan === Peran::SUPER_ADMIN
            && $role->level->nama_level === Peran::SUPER_ADMIN) ?? false;
    }

    public function snapshot(): ?array
    {
        return $this->matrix;
    }

    /** Pegawai rangkap jabatan mendapat izin tertinggi dari jabatan aktifnya. */
    public function permissions(?UserLogin $user, string $channel): array
    {
        $permissions = [];
        $positions = $user?->member?->jabatan;
        if (! $positions) {
            return [];
        }
        if ($this->spatie) {
            $ids = implode(',', $positions->modelKeys());
            $matrix = $this->assigned[$ids] ??= MenuPermissionPlan::assigned($positions);
        } else {
            $matrix = $this->matrix;
        }
        foreach ($positions as $role) {
            if (! $role->is_aktif || ! $role->level?->is_aktif) {
                continue;
            }
            foreach ($matrix[$role->getKey()][$channel] ?? [] as $key => $value) {
                if ($value === 'Kelola' || ($value === 'Lihat' && ! isset($permissions[$key]))) {
                    $permissions[$key] = $value;
                }
            }
        }

        if ($channel === 'Web' && self::administrator($user)) {
            $permissions[PermissionCatalog::ADMIN] = 'Kelola';
        }

        return $permissions;
    }

    public function allows(?UserLogin $user, string $channel, string $key, bool $manage = false): bool
    {
        $access = $this->permissions($user, $channel)[$key] ?? null;

        return $access === 'Kelola' || (! $manage && $access === 'Lihat');
    }

    public function web(string $key, bool $manage = false): bool
    {
        return ! $this->active() || $this->allows(auth()->user(), 'Web', $key, $manage);
    }

    public function filter(array $menus): array
    {
        if (! $this->active()) {
            return $menus;
        }
        $permissions = $this->permissions(auth()->user(), 'Web');

        return array_values(array_filter($menus, fn ($item) => isset($permissions[PermissionCatalog::keyFromUrl($item['url'])])));
    }
}
