<?php

namespace Tests\Feature;

use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\PastikanSetupSelesai;
use App\Models\UserLogin;
use App\Models\ValidasiPenerimaan;
use App\Models\ValidasiPenerimaanComponents as Komponen;
use App\Support\Navigation;
use App\Support\Peran;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Tests\TestCase;

class ValidasiPenerimaanKomponenTest extends TestCase
{
    private const URL = '/konfigurasi/validasi-penerimaan';

    private array $isian = ['nama_validasi' => 'Foto Segel & Kunci', 'catatan' => '', 'urutan' => '3', 'wajib' => '1', 'aktif' => '0'];

    private array $inertia;

    protected function setUp(): void
    {
        parent::setUp();
        config(['database.default' => 'sqlite', 'database.connections.sqlite.database' => ':memory:', 'database.connections.sqlite.url' => null]);
        DB::purge('sqlite');
        Schema::disableForeignKeyConstraints();
        foreach (['validasi_penerimaan_components', 'validasi_penerimaan'] as $table) {
            (require glob(database_path('migrations/*_create_'.$table.'_table.php'))[0])->up();
        }
        $this->withoutMiddleware(PastikanSetupSelesai::class);
        $this->inertia = ['X-Inertia' => 'true', 'X-Inertia-Version' => (new HandleInertiaRequests)->version(Request::create('/'))];
        $this->actingAs((new UserLogin)->setRelation('member', null));
    }

    public function test_tambah_lihat_ubah_dan_hapus(): void
    {
        $this->get(self::URL.'/create', $this->inertia)->assertOk()->assertJsonPath('props.fields.2.value', 1);
        $this->post(self::URL, $this->isian)->assertRedirect(self::URL)->assertSessionHasNoErrors();
        $item = Komponen::sole();
        $this->assertSame([true, false, null], [$item->wajib, $item->aktif, $item->catatan]);
        $this->get(self::URL.'/create', $this->inertia)->assertJsonPath('props.fields.2.value', 4);
        $this->getJson(self::URL.'?draw=1&start=0&length=10', ['X-Requested-With' => 'XMLHttpRequest'])->assertOk()
            ->assertJsonPath('data.0.wajib', 'Wajib')->assertJsonPath('data.0.aktif', 'Nonaktif')
            ->assertJsonPath('data.0.nama_validasi', 'Foto Segel & Kunci');

        $url = self::URL.'/'.$item->getKey();
        $this->get($url, $this->inertia)->assertOk()->assertJsonPath('component', 'Show/Index')->assertJsonPath('props.deleteUrl', url($url));
        $this->get($url.'/edit', $this->inertia)->assertOk()->assertJsonPath('props.fields.4.value', '0');
        $this->put($url, ['urutan' => '7', 'wajib' => '0', 'aktif' => '1'] + $this->isian)->assertRedirect(self::URL)->assertSessionHasNoErrors();
        $item->refresh();
        $this->assertSame([7, false, true], [(int) $item->urutan, $item->wajib, $item->aktif]);
        $this->delete($url)->assertRedirect(self::URL);
        $this->assertDatabaseCount('validasi_penerimaan_components', 0);
        $this->get($url)->assertNotFound();
        $this->get(self::URL.'/bukan-uuid')->assertNotFound();
    }

    public function test_isian_salah_dan_nama_ganda_ditolak(): void
    {
        $this->postJson(self::URL, [])->assertJsonValidationErrors(['nama_validasi', 'urutan', 'wajib', 'aktif']);
        Komponen::create($this->isian);
        $this->postJson(self::URL, ['urutan' => 0, 'wajib' => 'ya'] + $this->isian)->assertJsonValidationErrors(['nama_validasi', 'urutan', 'wajib']);
        $this->assertDatabaseCount('validasi_penerimaan_components', 1);
    }

    public function test_yang_sudah_punya_foto_tidak_bisa_dihapus(): void
    {
        $item = Komponen::create($this->isian);
        ValidasiPenerimaan::create(['validasi_penerimaan_components_id' => $item->getKey(), 'file_lo_id' => Str::uuid(), 'nama_file' => 'a.jpg', 'nama_dokumen' => 'a.jpg']);
        $url = self::URL.'/'.$item->getKey();
        $this->get($url, $this->inertia)->assertJsonPath('props.deleteUrl', null)->assertJsonPath('props.notice.color', 'info');
        $this->delete($url)->assertRedirect($url)->assertSessionHasErrors('hapus');
        $this->assertDatabaseCount('validasi_penerimaan', 1);
        $this->assertModelExists($item);
    }

    public function test_submenu_ada_di_konfigurasi(): void
    {
        $menu = collect(Navigation::base(Peran::SUPER_ADMIN))->firstWhere('label', 'Konfigurasi');
        $this->assertContains(url(self::URL), array_column($menu['children'], 'url'));
    }
}
