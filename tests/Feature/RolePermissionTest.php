<?php

namespace Tests\Feature;

use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\PastikanSetupSelesai;
use App\Models\Jabatan;
use App\Models\Level;
use App\Models\Member;
use App\Models\UserLogin;
use App\Support\MenuAccess;
use App\Support\MenuPermissionPlan;
use App\Support\Navigation;
use App\Support\Peran;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class RolePermissionTest extends TestCase
{
    private Jabatan $admin;

    private Jabatan $operator;

    private array $headers;

    protected function setUp(): void
    {
        parent::setUp();
        config(['database.default' => 'sqlite', 'database.connections.sqlite.database' => ':memory:', 'database.connections.sqlite.url' => null]);
        DB::purge('sqlite');
        $this->withoutMiddleware(PastikanSetupSelesai::class);
        $this->withoutVite();
        $this->headers = ['X-Inertia' => 'true', 'X-Inertia-Version' => (new HandleInertiaRequests)->version(Request::create('/'))];
        foreach (['*_create_level_table', '*_create_jabatan_table', '*_create_member_table',
            '*_create_jabatan_member_table', '*_create_spatie_menu_permissions'] as $name) {
            (require glob(database_path('migrations/'.$name.'.php'))[0])->up();
        }
        Schema::disableForeignKeyConstraints();
        $this->admin = $this->position(Peran::SUPER_ADMIN);
        $this->operator = $this->position(Peran::OPERATOR);
        Schema::enableForeignKeyConstraints();
        $this->loginWith($this->admin);
    }

    private function position(string $name): Jabatan
    {
        $level = Level::create(['nama_level' => $name, 'is_aktif' => true, 'divisi_id' => Str::uuid()]);

        return Jabatan::create(['nama_jabatan' => $name, 'is_aktif' => true, 'level_id' => $level->getKey()]);
    }

    private function loginWith(Jabatan $position): UserLogin
    {
        $this->app->forgetInstance(MenuAccess::class);
        $member = (new Member)->setRelation('ktp', null)->setRelation('jabatan', new Collection([$position->fresh()]));
        $user = (new UserLogin)->setRelation('member', $member);
        $user->user_login_id = (string) Str::uuid();
        $this->actingAs($user);

        return $user;
    }

    public function test_only_super_admin_can_view_draft_or_publish(): void
    {
        $url = route('role-permission.index');
        $this->assertStringContainsString($url, json_encode(Navigation::for(Peran::SUPER_ADMIN), JSON_UNESCAPED_SLASHES));
        $this->loginWith($this->operator);
        $this->assertStringNotContainsString($url, json_encode(Navigation::for(Peran::OPERATOR), JSON_UNESCAPED_SLASHES));
        $this->get($url)->assertForbidden();
        $this->putJson(route('role-permission.draft'))->assertForbidden();
        $this->postJson(route('role-permission.publish'))->assertForbidden();
    }

    public function test_non_admin_cannot_grant_or_modify_super_admin_through_master_data(): void
    {
        $this->loginWith($this->operator);
        $admin = $this->admin->getKey();
        Schema::disableForeignKeyConstraints();
        $member = Member::create(['ktp_id' => Str::uuid(), 'status_member_id' => Str::uuid(),
            'email' => 'admin@example.test', 'avatar' => 'default.png', 'bergabung_sejak' => '2026-01-01']);
        Schema::enableForeignKeyConstraints();
        $url = '/master/member/'.$member->getKey();
        $this->postJson($url.'/jabatan/'.$admin)->assertForbidden();
        $member->jabatan()->attach($admin);
        $this->deleteJson($url.'/jabatan/'.$admin)->assertForbidden();
        $this->putJson($url.'/reset')->assertForbidden();
        $this->putJson('/api/v1'.$url.'/reset-password')->assertForbidden();
        $this->postJson('/konfigurasi/jabatan', ['nama_jabatan' => Peran::SUPER_ADMIN])->assertForbidden();
        $this->putJson('/konfigurasi/level/'.$this->admin->level_id, ['nama_level' => 'Lain'])->assertForbidden();
        $this->deleteJson('/konfigurasi/jabatan/'.$admin)->assertForbidden();
        $this->postJson('/api/v1/master/member', ['jabatan_id' => $admin])->assertForbidden();
        $this->postJson('/api/v1/master/member/'.Str::uuid().'/jabatan', ['jabatan_id' => $admin])->assertForbidden();
        $this->assertDatabaseCount('roles', 0);
    }

    public function test_spatie_grants_and_revokes_by_position_after_explicit_publication(): void
    {
        $id = $this->operator->getKey();
        $url = route('role-permission.index');
        $props = $this->get($url, $this->headers)->assertOk()->assertJsonPath('component', 'Konfigurasi/RolePermission')
            ->assertJsonPath('props.active', false)->assertJsonPath('props.hasDraft', false)->json('props');
        $matrix = $props['matrix'];
        $this->assertSame('Kelola', $matrix[$id]['Web']['stok/validasi-penerimaan']);
        $this->assertSame('Tolak', $matrix[$id]['Mobile']['master/aset']);
        $this->assertSame('Kelola', $matrix[$id]['Mobile']['persediaan/validasi-penerimaan']);
        $this->assertSame('Lihat', $matrix[$id]['Mobile']['persediaan/volume-dombak']);
        $this->assertSame('Tolak', $matrix[$id]['Mobile']['procurement/kitir']);
        $matrix[$id]['Web']['stok/validasi-penerimaan'] = 'Lihat';
        $matrix[$id]['Web']['stok/volume-dombak'] = 'Tolak';
        $matrix[$id]['Mobile']['master/aset'] = 'Kelola';
        $this->putJson(route('role-permission.draft'), ['revision' => 0, 'matrix' => $matrix])->assertRedirect($url);
        $this->assertDatabaseCount('roles', 0);
        $this->assertFalse(MenuAccess::load()->active());
        $this->get($url, $this->headers)->assertOk()->assertJsonPath('props.hasDraft', true);
        $this->postJson(route('role-permission.publish'), ['revision' => 1, 'confirm' => true])->assertRedirect($url);
        $this->assertDatabaseCount('model_has_roles', 2);
        $role = Role::findByName(MenuPermissionPlan::roleName($this->operator), 'web');
        $this->assertTrue($role->hasPermissionTo('menu:Web:stok/validasi-penerimaan.lihat'));
        $this->assertFalse($role->hasPermissionTo('menu:Web:stok/validasi-penerimaan.kelola'));
        $this->assertTrue($role->hasPermissionTo('menu:Mobile:master/aset.kelola'));
        $this->assertFalse($role->hasPermissionTo('menu:Web:master/aset.lihat'));

        $operator = $this->loginWith($this->operator);
        $access = app(MenuAccess::class);
        $this->assertTrue($access->active());
        $this->assertTrue($access->allows($operator, 'Web', 'stok/validasi-penerimaan'));
        $this->assertFalse($access->allows($operator, 'Web', 'stok/validasi-penerimaan', true));
        $this->get('/stok/volume-dombak')->assertForbidden();
        $this->postJson('/api/v1/master/aset', [])->assertUnprocessable();
        $this->get($url)->assertForbidden();

        $this->loginWith($this->admin);
        $this->get($url, $this->headers)->assertOk()->assertJsonPath('props.active', true)
            ->assertJsonPath('props.matrix.'.$id.'.Web.stok/validasi-penerimaan', 'Lihat');
        $matrix[$id]['Mobile']['master/aset'] = 'Tolak';
        $this->putJson(route('role-permission.draft'), ['revision' => 2, 'matrix' => $matrix])->assertRedirect($url);
        $this->postJson(route('role-permission.publish'), ['revision' => 3, 'confirm' => true])->assertRedirect($url);
        $this->loginWith($this->operator);
        $this->postJson('/api/v1/master/aset', [])->assertForbidden();
        $this->assertDatabaseCount('roles', 2);
        $this->assertDatabaseCount('model_has_roles', 2);
    }

    public static function templateLama(): array
    {
        return [['49', 'Tolak'], ['51', 'Lihat']];
    }

    /** @dataProvider templateLama */
    public function test_excel_lama_dapat_ditinjau_tanpa_memberikan_izin_baru_otomatis(string $jumlah, string $izin): void
    {
        $file = sys_get_temp_dir().'/izin-'.Str::uuid().'.xlsx';
        $book = new \PhpOffice\PhpSpreadsheet\Spreadsheet();
        try {
            foreach (\App\Support\PermissionCatalog::channels() as $channel => $menus) {
                $sheet = ($channel === 'Web' ? $book->getActiveSheet() : $book->createSheet())->setTitle($channel);
                if ($channel === 'Mobile') {
                    unset($menus['persediaan/volume-dombak']);
                    if ($jumlah === '49') {
                        unset($menus['procurement/kitir'], $menus['persediaan/validasi-penerimaan']);
                    }
                }
                $sheet->setCellValue('B8', Peran::OPERATOR)->setCellValue('B9', Peran::SUPER_ADMIN);
                foreach (array_values($menus) as $i => [$group, $name]) {
                    $column = \PhpOffice\PhpSpreadsheet\Cell\Coordinate::stringFromColumnIndex($i + 6);
                    $sheet->setCellValue($column.'6', $group)->setCellValue($column.'7', $name)
                        ->setCellValue($column.'8', 'Lihat')->setCellValue($column.'9', 'Kelola');
                }
            }
            (new \PhpOffice\PhpSpreadsheet\Writer\Xlsx($book))->save($file);
            $this->artisan('permission:import', ['file' => $file, '--apply' => true])->assertFailed();
            $this->artisan('permission:import', ['file' => $file, '--draft' => true])->assertSuccessful();
            $draft = json_decode(DB::table('menu_permission_settings')->value('draft'), true);
            $mobile = $draft[$this->operator->getKey()]['Mobile'];
            $this->assertSame('Lihat', $mobile['procurement/delivery']);
            $this->assertSame('Tolak', $mobile['persediaan/volume-dombak']);
            $this->assertSame($izin, $mobile['procurement/kitir']);
            $this->assertSame($izin, $mobile['persediaan/validasi-penerimaan']);
            $this->assertFalse(MenuAccess::load()->active());
        } finally {
            $book->disconnectWorksheets();
            if (is_file($file)) {
                unlink($file);
            }
        }
    }

    public function test_reject_stale_invalid_and_unconfirmed_drafts(): void
    {
        $url = route('role-permission.draft');
        $publish = route('role-permission.publish');
        $matrix = MenuPermissionPlan::initial(MenuPermissionPlan::positions());
        $this->postJson($publish, ['confirm' => true, 'revision' => 0])->assertJsonValidationErrors('matrix');
        $this->putJson($url, ['revision' => 0, 'matrix' => $matrix])->assertRedirect();
        $this->putJson($url, ['revision' => 0, 'matrix' => $matrix])->assertJsonValidationErrors('revision');
        $this->postJson($publish, ['revision' => 0, 'confirm' => true])->assertJsonValidationErrors('revision');
        $this->postJson($publish, ['revision' => 1])->assertJsonValidationErrors('confirm');
        $this->postJson($publish, ['revision' => 1, 'confirm' => true, 'matrix' => $matrix])->assertJsonValidationErrors('matrix');
        $matrix[$this->operator->getKey()]['Web']['home'] = 'Admin';
        $this->putJson($url, ['revision' => 1, 'matrix' => $matrix])->assertJsonValidationErrors('matrix');
        unset($matrix[$this->operator->getKey()]);
        $this->putJson($url, ['revision' => 1, 'matrix' => $matrix])->assertJsonValidationErrors('matrix');
        $this->assertDatabaseCount('roles', 0);
        $this->assertDatabaseHas('menu_permission_settings', ['revision' => 1, 'published_at' => null]);
    }
}
