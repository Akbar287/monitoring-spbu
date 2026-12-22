<?php

namespace Tests\Feature;

use App\Http\Middleware\PastikanSetupSelesai;
use App\Models\Jabatan;
use App\Models\Level;
use App\Models\Member;
use App\Models\UserLogin;
use App\Support\MenuAccess;
use App\Support\Navigation;
use App\Support\PermissionCatalog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Route;
use Tests\TestCase;

class PermissionMenuTest extends TestCase
{
    private UserLogin $user;

    protected function setUp(): void
    {
        parent::setUp();
        config(['database.default' => 'sqlite', 'database.connections.sqlite.database' => ':memory:', 'database.connections.sqlite.url' => null]);
        DB::purge('sqlite');
        $this->withoutMiddleware(PastikanSetupSelesai::class);
        $member = (new Member)->setRelation('ktp', null)->setRelation('jabatan', collect([$this->role('r1')]));
        $this->user = (new UserLogin)->setRelation('member', $member);
        $this->actingAs($this->user);
        $this->withoutVite();
    }

    private function role(string $id): Jabatan
    {
        $role = new Jabatan(['nama_jabatan' => 'Operator', 'is_aktif' => true]);
        $role->jabatan_id = $id;

        return $role->setRelation('level', new Level(['nama_level' => 'Operator', 'is_aktif' => true]));
    }

    public function test_semua_layanan_terautentikasi_memiliki_kolom_dan_middleware(): void
    {
        $catalog = ['Web' => PermissionCatalog::web(), 'Mobile' => PermissionCatalog::mobile()];
        // Pengelolaan matriks adalah akses tetap khusus Super Admin.
        $catalog['Web'][PermissionCatalog::ADMIN] = ['Konfigurasi', 'Role & Permission'];
        $covered = [];
        foreach (Route::getRoutes() as $route) {
            $middleware = $route->middleware();
            if (array_intersect(['auth', 'auth:sanctum'], $middleware) && ! $route->named('mobile.auth.*', 'logout', 'password.confirm')
                && $route->uri() !== 'password/confirm') {
                $this->assertContains('permission', $middleware, $route->uri());
            }
            if (! in_array('permission', $middleware, true)) {
                continue;
            }
            $channel = PermissionCatalog::channel($route);
            foreach (str_contains($route->uri(), '{jenis}') ? ['aset', 'fasilitas'] : [null] as $jenis) {
                $copy = clone $route;
                if ($jenis) {
                    $copy->bind(Request::create(str_replace(['{jenis}', '{id}', '{lampiran}'], [$jenis, 'a', 'b'], $copy->uri()), $copy->methods()[0]));
                }
                $key = PermissionCatalog::key($copy);
                $this->assertArrayHasKey($key, $catalog[$channel], $route->uri());
                if ($jenis) {
                    $this->assertSame('master/'.$jenis, $key);
                }
                $covered[$channel][$key] = true;
            }
        }
        foreach ($catalog as $channel => $menus) {
            $this->assertSame([], array_diff_key($menus, $covered[$channel]));
            $this->assertCount(count($menus), array_unique($menus, SORT_REGULAR));
        }
    }

    public function test_mobile_volume_dombak_mengikuti_izin_sendiri_dan_memakai_data_lokal(): void
    {
        (require database_path('migrations/2026_12_19_000001_create_atg_tank_readings_table.php'))->up();
        config(['atg.base_url' => null]);
        Http::preventStrayRequests();
        Http::fake();
        $url = '/api/v1/persediaan/volume-dombak';
        $this->getJson($url)->assertStatus(503);
        DB::table('atg_tank_readings')->insert([
            'site' => '24.34520', 'tank' => 2, 'measured_at' => '2026-12-19 14:00:00', 'volume_l' => 9000,
        ]);
        $this->getJson($url)->assertOk()->assertJsonPath('data.synced', false)
            ->assertJsonPath('data.tanks.1.latest.volume_l', 9000);

        $this->user->member->jabatan->first()->level->nama_level = 'Lainnya';
        $this->getJson($url)->assertForbidden();
        $this->app->instance(MenuAccess::class, new MenuAccess(['r1' => ['Mobile' => ['persediaan/volume-dombak' => 'Lihat']]]));
        $this->getJson($url)->assertOk();
        $this->app->instance(MenuAccess::class, new MenuAccess(['r1' => ['Mobile' => ['persediaan/monitoring' => 'Kelola']]]));
        $this->getJson($url)->assertForbidden();
        Http::assertNothingSent();
    }

    public function test_web_menu_dan_akses_langsung_mengikuti_matriks(): void
    {
        $this->app->instance(MenuAccess::class, new MenuAccess(['r1' => ['Web' => [
            'stok/volume-dombak' => 'Lihat', 'master/aset' => 'Lihat', 'stok/penerimaan' => 'Tolak',
        ]]]));
        $menu = Navigation::for('Operator');
        $this->assertSame(['Master Data', 'Manajemen Persediaan'], array_column($menu, 'label'));
        $this->assertSame(['Volume Dombak'], array_column($menu[1]['children'], 'label'));
        $this->get('/home')->assertRedirect('/master/aset');
        $this->getJson('/home')->assertForbidden();
        $this->get('/stok/volume-dombak')->assertOk();
        $this->get('/stok')->assertForbidden();
        $this->get('/stok/penerimaan')->assertForbidden();
        $this->get('/master/aset/create')->assertForbidden();
        $this->post('/master/aset')->assertForbidden();
        $this->postJson('/api/jadwalkerja/delete')->assertForbidden()->assertJsonPath('status', false);
        $this->getJson('/api/chart')->assertForbidden();
        $this->getJson('/api/v1/master/aset')->assertForbidden();
    }

    public function test_mobile_kelola_melewati_batas_lama_tetapi_tetap_menjalankan_validasi(): void
    {
        $this->app->instance(MenuAccess::class, new MenuAccess(['r1' => ['Mobile' => [
            'master/aset' => 'Kelola', 'master/fasilitas' => 'Lihat', 'master/member' => 'Tolak',
        ]]]));
        $this->postJson('/api/v1/master/aset', [])->assertUnprocessable()->assertJsonValidationErrors('nama_aset');
        $this->getJson('/api/v1/master/member')->assertForbidden()->assertJsonPath('status', false);
        $this->postJson('/api/v1/master/fasilitas', [])->assertForbidden();
        $this->deleteJson('/api/v1/master/fasilitas/1/lampiran/2')->assertForbidden();
        $this->get('/master/aset')->assertForbidden();
    }

    public function test_rangkap_jabatan_tidak_mengikutsertakan_jabatan_atau_level_nonaktif(): void
    {
        $access = new MenuAccess(['r1' => ['Web' => ['home' => 'Lihat']], 'r2' => ['Web' => ['home' => 'Kelola']]]);
        $role = $this->role('r2');
        $this->user->member->jabatan->push($role);
        $this->assertTrue($access->allows($this->user, 'Web', 'home', true));
        $role->is_aktif = false;
        $this->assertFalse($access->allows($this->user, 'Web', 'home', true));
        $role->is_aktif = true;
        $role->level->is_aktif = false;
        $this->assertFalse($access->allows($this->user, 'Web', 'home', true));
        $this->assertTrue($access->allows($this->user, 'Web', 'home'));
        $this->assertFalse($access->allows(null, 'Web', 'home'));
        $this->assertFalse($access->allows($this->user, 'Web', 'belum-terdaftar'));
    }

    public function test_tanpa_aktivasi_aturan_lama_tetap_berlaku(): void
    {
        $this->app->instance(MenuAccess::class, new MenuAccess());
        $this->assertSame(Navigation::base('Operator'), Navigation::for('Operator'));
        $this->get('/stok/volume-dombak')->assertOk();
        $this->assertFalse(request()->attributes->has('permission.menu'));
    }

    public function test_klasifikasi_tindakan_khusus(): void
    {
        foreach (['pembelian.perencanaan' => true, 'rekap-pajak.export' => false, 'jadwal_kerja.cek_api' => false,
            'jadwal_kerja.destroy_api' => true, 'validasi-penerimaan.store' => true, 'validasi-penerimaan.foto' => false] as $name => $expected) {
            $route = Route::getRoutes()->getByName($name);
            $this->assertSame($expected, PermissionCatalog::requiresManage($route, $route->methods()[0]), $name);
        }
    }
}
