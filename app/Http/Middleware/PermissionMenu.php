<?php

namespace App\Http\Middleware;

use App\Models\Jabatan;
use App\Models\Level;
use App\Models\Member;
use App\Support\ApiResponse;
use App\Support\MenuAccess;
use App\Support\Navigation;
use App\Support\Peran;
use App\Support\PermissionCatalog;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class PermissionMenu
{
    public function handle(Request $request, Closure $next): Response
    {
        if ($request->routeIs('role-permission.*')) {
            abort_unless(MenuAccess::administrator($request->user()), 403);

            return $next($request);
        }

        // Lindungi pengelola matriks juga saat aturan lama masih berjalan.
        if (! $request->isMethodSafe() && $this->targetsAdministrator($request)) {
            abort_unless(MenuAccess::administrator($request->user()), 403);
        }

        $access = app(MenuAccess::class);
        if (! $access->active()) {
            return $next($request);
        }

        $route = $request->route();
        $channel = PermissionCatalog::channel($route);
        $key = PermissionCatalog::key($route);
        $manage = PermissionCatalog::requiresManage($route, $request->method());
        if (! $access->allows($request->user(), $channel, $key, $manage)) {
            // Login web selalu menuju /home. Jangan membuka data Dashboard jika hanya submenu yang diizinkan.
            if ($route->named('home') && ! $request->expectsJson()) {
                $first = Navigation::for(Peran::level($request->user()))[0] ?? null;
                $url = $first['children'][0]['url'] ?? $first['url'] ?? null;
                if ($url) {
                    return redirect()->to($url);
                }
                foreach (['profil', 'notifikasi'] as $account) {
                    if ($access->web($account)) {
                        return redirect()->to('/'.$account);
                    }
                }
            }
            $message = $manage ? 'Anda tidak memiliki izin Kelola untuk menu ini.' : 'Anda tidak memiliki akses ke menu ini.';
            if ($request->is('api/*') || $request->expectsJson()) {
                return ApiResponse::fail($message, 403);
            }
            abort(403, $message);
        }

        $request->attributes->set('permission.menu', $key);

        return $next($request);
    }

    private function targetsAdministrator(Request $request): bool
    {
        $id = $request->route('id');
        if ($request->routeIs('level.*', 'mobile.konfigurasi.level.*')) {
            $level = $request->route('level') ?? $id;

            return $request->input('nama_level') === Peran::SUPER_ADMIN
                || ($level && Level::whereKey($level)->where('nama_level', Peran::SUPER_ADMIN)->exists());
        }
        if ($request->routeIs('jabatan.*', 'mobile.konfigurasi.jabatan.*')) {
            $position = $request->route('jabatan') ?? $id;

            return $request->input('nama_jabatan') === Peran::SUPER_ADMIN
                || ($position && Jabatan::whereKey($position)->where('nama_jabatan', Peran::SUPER_ADMIN)->exists());
        }
        if ($request->routeIs('member.jabatan.*', 'mobile.master.member.jabatan.*', 'mobile.master.member.store')) {
            $position = $request->route('jabatan');
            if (! $position) {
                $position = $request->validate(['jabatan_id' => 'nullable|uuid'])['jabatan_id'] ?? null;
            }

            return $position && Jabatan::whereKey($position)->where('nama_jabatan', Peran::SUPER_ADMIN)->exists();
        }
        if ($request->routeIs('member.update', 'member.destroy', 'member.reset_pw',
            'mobile.master.member.update', 'mobile.master.member.destroy', 'mobile.master.member.reset')) {
            return Member::whereKey($request->route('member') ?? $id)
                ->whereHas('jabatan', fn ($query) => $query->where('nama_jabatan', Peran::SUPER_ADMIN))->exists();
        }

        return false;
    }
}
