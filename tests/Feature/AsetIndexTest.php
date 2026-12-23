<?php

namespace Tests\Feature;

use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\PastikanSetupSelesai;
use App\Models\Aset;
use App\Models\UserLogin;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Tests\TestCase;

class AsetIndexTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config(['database.default' => 'sqlite', 'database.connections.sqlite.database' => ':memory:', 'database.connections.sqlite.url' => null]);
        DB::purge('sqlite');
        Schema::disableForeignKeyConstraints();
        (require database_path('migrations/2023_06_19_143134_create_aset_table.php'))->up();
        $this->withoutMiddleware(PastikanSetupSelesai::class);
        $this->actingAs((new UserLogin)->setRelation('member', null));
        $this->withHeaders([
            'X-Inertia' => 'true',
            'X-Inertia-Version' => (new HandleInertiaRequests)->version(Request::create('/')),
            'X-Requested-With' => 'XMLHttpRequest',
        ]);
    }

    private function asset(string $name, int $count, bool $active): Aset
    {
        return Aset::create([
            'spbu_id' => (string) Str::uuid(), 'nama_aset' => $name, 'jumlah' => $count,
            'tanggal_digunakan' => '2026-12-23', 'harga' => 1234567, 'penyusutan_per_hari' => 20,
            'is_digunakan' => $active, 'keterangan' => 'Administrasi',
        ]);
    }

    public function test_asset_filters_count_units_before_status_and_pagination(): void
    {
        $pc = $this->asset('PC', 2, true);
        $this->asset('PC cadangan', 1, false);
        $this->asset('Dispenser', 4, true);
        $this->get('/master/aset?cari=pc&status=aktif')->assertOk()
            ->assertJsonPath('component', 'Aset/Index')
            ->assertJsonPath('props.summary.semua.aset', 2)
            ->assertJsonPath('props.summary.semua.unit', 3)
            ->assertJsonPath('props.summary.aktif.unit', 2)
            ->assertJsonPath('props.summary.nonaktif.unit', 1)
            ->assertJsonPath('props.assets.total', 1)
            ->assertJsonPath('props.assets.data.0.url', route('aset.show', $pc))
            ->assertJsonPath('props.assets.data.0.digunakan', true);
        $this->get('/master/aset?cari=4')->assertOk()->assertJsonPath('props.assets.data.0.nama', 'Dispenser');
        $this->get('/master/aset?cari=Kosong')->assertOk()->assertJsonPath('props.assets.total', 0)
            ->assertJsonPath('props.summary.semua.unit', 0);
    }

    public function test_asset_order_and_limit_apply_across_pages(): void
    {
        foreach (range(1, 11) as $n) {
            $this->asset('Monitor', $n, true);
        }
        $url = '/master/aset?cari=admin&urut=jumlah&arah=desc&limit=10';
        $this->get($url)->assertOk()->assertJsonCount(10, 'props.assets.data')
            ->assertJsonPath('props.assets.data.0.jumlah', 11)
            ->assertJsonPath('props.summary.semua.unit', 66);
        $this->get($url.'&page=2')->assertOk()->assertJsonCount(1, 'props.assets.data')
            ->assertJsonPath('props.assets.data.0.jumlah', 1);
    }
}
