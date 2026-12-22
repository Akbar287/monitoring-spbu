<?php

namespace App\Support;

use App\Models\Jabatan;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Validation\ValidationException;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

final class MenuPermissionPlan
{
    public static function positions(): Collection
    {
        return Jabatan::where('is_aktif', true)
            ->whereHas('level', fn ($q) => $q->where('is_aktif', true))
            ->with('level')->orderBy('nama_jabatan')->orderBy('jabatan_id')->get();
    }

    /** Usulan awal mengikuti navigasi web dan grup middleware API yang lama. */
    public static function initial(Collection $positions): array
    {
        $catalog = PermissionCatalog::channels();
        $restricted = $writable = [];
        foreach (Route::getRoutes() as $route) {
            if (! in_array('permission', $route->middleware(), true) || str_contains($route->uri(), '{jenis}')) {
                continue;
            }
            $key = PermissionCatalog::key($route);
            $channel = PermissionCatalog::channel($route);
            if (PermissionCatalog::requiresManage($route, $route->methods()[0])) {
                $writable[$channel][$key] = true;
            }
            if ($channel === 'Mobile' && in_array('akses.penuh', $route->middleware(), true)) {
                $restricted[$key] = true;
            }
        }

        $matrix = [];
        foreach ($positions as $position) {
            $visible = ['profil' => true, 'notifikasi' => true];
            foreach (Navigation::base($position->level->nama_level) as $group) {
                foreach ($group['children'] ?? [$group] as $item) {
                    $visible[PermissionCatalog::keyFromUrl($item['url'])] = true;
                }
            }
            $visible['procurement/pembelian'] = isset($visible['procurement/perencanaan']);
            $visible['konversi'] = isset($visible['stok/penerimaan']);
            $full = Akses::jabatanPenuh($position->nama_jabatan);

            foreach ($catalog as $channel => $menus) {
                foreach ($menus as $key => $_) {
                    $allowed = $channel === 'Web' ? ($visible[$key] ?? false) : ($full || ! isset($restricted[$key]));
                    if ($key === 'persediaan/validasi-penerimaan') {
                        $allowed = isset($visible['stok/validasi-penerimaan']);
                    }
                    if ($key === 'persediaan/volume-dombak') {
                        $allowed = isset($visible['stok/volume-dombak']);
                    }
                    $manage = isset($writable[$channel][$key]) && $key !== 'stok/stok-summary';
                    if ($key === 'tera/kualitas-minyak') {
                        $manage = in_array($position->nama_jabatan, [Peran::MANAJER, Peran::ADMINISTRASI, Peran::OPERATOR], true);
                    }
                    $matrix[$position->getKey()][$channel][$key] = ! $allowed ? 'Tolak' : ($manage ? 'Kelola' : 'Lihat');
                }
            }
        }

        return $matrix;
    }

    /** Nama role memakai ID tetap agar perubahan nama jabatan tidak memindahkan hak akses. */
    public static function roleName(Jabatan $position): string
    {
        return 'jabatan:'.$position->getKey();
    }

    public static function assigned(Collection $positions): array
    {
        $positions->loadMissing('roles.permissions');
        $matrix = [];
        foreach ($positions as $position) {
            $role = $position->roles->first(fn ($role) => $role->guard_name === 'web' && $role->name === self::roleName($position));
            foreach ($role?->permissions ?? [] as $permission) {
                $parts = explode(':', $permission->name);
                if ($permission->guard_name !== 'web' || count($parts) !== 3 || $parts[0] !== 'menu'
                    || ! preg_match('/\.(lihat|kelola)$/D', $parts[2])) {
                    continue;
                }
                [, $channel, $key] = $parts;
                $manage = str_ends_with($key, '.kelola');
                $key = preg_replace('/\.(lihat|kelola)$/', '', $key);
                $id = $position->getKey();
                if ($manage || ! isset($matrix[$id][$channel][$key])) {
                    $matrix[$id][$channel][$key] = $manage ? 'Kelola' : 'Lihat';
                }
            }
        }

        return $matrix;
    }

    public static function check(array $matrix, Collection $positions): void
    {
        $catalog = PermissionCatalog::channels();
        if ($positions->isEmpty() || count($matrix) !== $positions->count()) {
            throw ValidationException::withMessages(['matrix' => 'Daftar jabatan berubah. Muat ulang dan periksa kembali izin.']);
        }
        foreach ($positions as $position) {
            $row = $matrix[$position->getKey()] ?? null;
            if (! is_array($row) || count($row) !== count($catalog)) {
                throw ValidationException::withMessages(['matrix' => 'Izin tidak lengkap untuk '.$position->nama_jabatan.'.']);
            }
            foreach ($catalog as $channel => $menus) {
                $values = $row[$channel] ?? null;
                if (! is_array($values) || count($values) !== count($menus)) {
                    throw ValidationException::withMessages(['matrix' => "Daftar menu $channel tidak sesuai. Muat ulang halaman."]);
                }
                foreach ($menus as $key => [, $label]) {
                    if (! in_array($values[$key] ?? null, PermissionCatalog::OPTIONS, true)) {
                        throw ValidationException::withMessages(['matrix' => "Izin $channel untuk $label tidak valid."]);
                    }
                }
            }
        }
    }

    /** Draf dan penerapan berbagi kunci baris untuk mencegah penimpaan dari tab lain. */
    public static function save(?array $matrix, ?int $revision, bool $publish, ?string $userId = null): void
    {
        DB::transaction(function () use ($matrix, $revision, $publish, $userId) {
            $state = DB::table('menu_permission_settings')->where('id', 1)->lockForUpdate()->sole();
            if ($revision !== null && (int) $state->revision !== $revision) {
                throw ValidationException::withMessages(['revision' => 'Ada perubahan dari sesi lain. Muat ulang sebelum melanjutkan.']);
            }
            if ($matrix === null) {
                if (! $publish || ! $state->draft) {
                    throw ValidationException::withMessages(['matrix' => 'Simpan draf terlebih dahulu.']);
                }
                $matrix = json_decode($state->draft, true, 512, JSON_THROW_ON_ERROR);
            }
            $positions = self::positions();
            self::check($matrix, $positions);
            $changes = ['updated_at' => now(), 'revision' => $state->revision + 1];
            if ($publish) {
                self::sync($matrix, $positions);
                $changes += ['draft' => null, 'published_at' => now(), 'published_by' => $userId];
                DB::afterCommit(fn () => app(PermissionRegistrar::class)->forgetCachedPermissions());
            } else {
                $changes['draft'] = json_encode($matrix, JSON_THROW_ON_ERROR);
            }
            DB::table('menu_permission_settings')->where('id', 1)->update($changes);
        });
    }

    private static function sync(array $matrix, Collection $positions): void
    {
        $records = [];
        foreach (PermissionCatalog::channels() as $channel => $menus) {
            foreach ($menus as $key => $_) {
                foreach (['lihat', 'kelola'] as $action) {
                    $records[] = ['name' => "menu:$channel:$key.$action", 'guard_name' => 'web',
                        'created_at' => now(), 'updated_at' => now()];
                }
            }
        }
        Permission::insertOrIgnore($records);
        $permissions = Permission::where('guard_name', 'web')->where('name', 'like', 'menu:%')->get()->keyBy('name');
        foreach ($positions as $position) {
            $role = Role::findOrCreate(self::roleName($position), 'web');
            $granted = [];
            foreach ($matrix[$position->getKey()] as $channel => $menus) {
                foreach ($menus as $key => $value) {
                    if ($value !== 'Tolak') {
                        $granted[] = $permissions["menu:$channel:$key.lihat"];
                    }
                    if ($value === 'Kelola') {
                        $granted[] = $permissions["menu:$channel:$key.kelola"];
                    }
                }
            }
            $role->syncPermissions($granted);
            $position->assignRole($role);
        }
    }
}
