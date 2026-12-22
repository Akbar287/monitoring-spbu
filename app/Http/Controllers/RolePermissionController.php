<?php

namespace App\Http\Controllers;

use App\Support\MenuAccess;
use App\Support\MenuPermissionPlan;
use App\Support\PermissionCatalog;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class RolePermissionController extends Controller
{
    public function index(MenuAccess $access): Response
    {
        $state = DB::table('menu_permission_settings')->where('id', 1)->sole();
        $roles = MenuPermissionPlan::positions();
        $catalog = PermissionCatalog::channels();
        $current = $state->published_at
            ? MenuPermissionPlan::assigned($roles)
            : ($access->snapshot() ?? MenuPermissionPlan::initial($roles));
        $draft = $state->draft ? json_decode($state->draft, true, 512, JSON_THROW_ON_ERROR) : null;
        $matrix = $baseline = [];
        $needsReview = $draft !== null && count($roles) !== count($draft);
        foreach ($roles as $role) {
            $id = $role->getKey();
            foreach ($catalog as $channel => $menus) {
                foreach ($menus as $key => $_) {
                    $value = $current[$id][$channel][$key] ?? 'Tolak';
                    $baseline[$id][$channel][$key] = $value;
                    if ($draft !== null && ! isset($draft[$id][$channel][$key])) {
                        $needsReview = true;
                    }
                    $matrix[$id][$channel][$key] = $draft === null ? $value : ($draft[$id][$channel][$key] ?? 'Tolak');
                }
            }
        }

        return Inertia::render('Konfigurasi/RolePermission', [
            'positions' => $roles->map(fn ($role) => ['id' => $role->getKey(), 'name' => $role->nama_jabatan]),
            'catalog' => $catalog,
            'matrix' => $matrix,
            'baseline' => $baseline,
            'revision' => (int) $state->revision,
            'active' => $access->active(),
            'hasDraft' => $draft !== null,
            'needsReview' => $needsReview,
            'draftUrl' => route('role-permission.draft'),
            'publishUrl' => route('role-permission.publish'),
            'configUrl' => $access->web('konfigurasi') ? route('menu.konfigurasi') : null,
        ]);
    }

    public function draft(Request $request): RedirectResponse
    {
        $data = $request->validate(['revision' => 'required|integer|min:0', 'matrix' => 'required|array']);
        MenuPermissionPlan::save($data['matrix'], (int) $data['revision'], false);

        return redirect()->route('role-permission.index');
    }

    public function publish(Request $request): RedirectResponse
    {
        $data = $request->validate(['revision' => 'required|integer|min:0', 'confirm' => 'accepted', 'matrix' => 'prohibited']);
        MenuPermissionPlan::save(null, (int) $data['revision'], true, $request->user()->getKey());

        return redirect()->route('role-permission.index');
    }
}
