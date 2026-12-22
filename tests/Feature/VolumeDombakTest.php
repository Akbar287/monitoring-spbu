<?php

namespace Tests\Feature;

use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\PastikanSetupSelesai;
use App\Models\UserLogin;
use App\Models\Member;
use App\Models\Jabatan;
use App\Models\Level;
use App\Support\Navigation;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class VolumeDombakTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();

        config([
            'database.default' => 'sqlite',
            'database.connections.sqlite.database' => ':memory:',
            'database.connections.sqlite.url' => null,
            'atg.base_url' => 'https://atg.example/api',
        ]);
        $migration = require database_path('migrations/2026_12_19_000001_create_atg_tank_readings_table.php');
        $migration->up();
    }

    public function test_dashboard_preserves_the_tank_mapping_in_inventory_navigation(): void
    {
        $this->signIn();
        $this->withoutVite();

        $menu = collect(Navigation::for('Operator'))->firstWhere('label', 'Manajemen Persediaan');
        $this->assertContains(['label' => 'Volume Dombak', 'url' => route('volume-dombak.index')], $menu['children']);

        $this->get(route('volume-dombak.index'))->assertOk()->assertViewHas('page', function (array $page) {
            return $page['component'] === 'VolumeDombak/Index'
                && array_column($page['props']['tanks'], 'product') === [5, 1, 2, 3, 1]
                && $page['props']['tanks'][5]['name'] === 'Bio Solar 2';
        });
    }

    public function test_history_requires_authentication_and_reads_only_from_the_database(): void
    {
        $reading = $this->reading(5, '2026-12-19T14:00:00+07:00');
        Http::fake(['https://atg.example/api/inventory/history*' => Http::response([$reading])]);

        $url = route('volume-dombak.data', ['source' => 'history', 'tank' => 5, 'limit' => 9000]);
        $this->getJson($url)->assertUnauthorized();
        $this->signIn();

        $this->getJson(route('volume-dombak.data', ['source' => 'history', 'tank' => 6]))
            ->assertUnprocessable()->assertJsonValidationErrors('tank');
        $this->getJson($url)->assertOk()->assertExactJson([]);

        Http::assertNothingSent();
    }

    public function test_empty_activity_and_invalid_upstream_data_have_distinct_responses(): void
    {
        $this->signIn();
        Http::fake([
            'https://atg.example/api/alarms*' => Http::response([]),
            'https://atg.example/api/inventory' => Http::response(['error' => 'Invalid payload']),
        ]);

        $this->getJson(route('volume-dombak.data', 'alarms'))->assertOk()->assertExactJson([]);
        $this->getJson(route('volume-dombak.data', 'inventory'))->assertStatus(502);
    }

    public function test_inventory_sync_skips_existing_history_and_saves_only_new_readings(): void
    {
        $this->signIn();
        $previous = $this->reading(5, '2026-12-19T14:00:00+07:00');
        $latest = $this->reading(5, '2026-12-19T15:00:00+07:00', 10400);
        $other = $this->reading(1, '2026-12-19T14:00:00+07:00');
        $duplicate = $this->reading(5, '2026-12-19T07:00:00Z', 9999);
        Http::fake([
            'https://atg.example/api/inventory' => Http::sequence()->push([$previous, $other])->push([$previous, $other])->push([$latest, $other]),
            'https://atg.example/api/inventory/history?tank=5&limit=5000' => Http::sequence()->push([$previous])->push([$duplicate, $latest]),
            'https://atg.example/api/inventory/history?tank=1&limit=5000' => Http::response([$other]),
        ]);

        $inventory = route('volume-dombak.data', 'inventory');
        $this->getJson($inventory)->assertOk()->assertHeader('X-ATG-Sync', 'synced');
        $this->getJson($inventory)->assertOk()->assertHeader('X-ATG-Sync', 'synced');
        Http::assertSentCount(4);

        $this->getJson($inventory)->assertOk()->assertJsonPath('1.volume_l', 10400);
        $this->getJson(route('volume-dombak.data', ['source' => 'history', 'tank' => 5]))
            ->assertOk()->assertJsonCount(2)->assertJsonPath('0.volume_l', 10500)
            ->assertJsonPath('1.ts', '2026-12-19T15:00:00.000000+07:00');

        Http::assertSentCount(6);
        $this->assertDatabaseCount('atg_tank_readings', 3);
        $this->assertDatabaseHas('atg_tank_readings', ['tank' => 5, 'volume_l' => 10500, 'history_synced' => true]);
    }

    public function test_incomplete_history_is_retried_and_saved_readings_survive_an_outage(): void
    {
        $this->signIn();
        $current = $this->reading(5, '2026-12-19T15:00:00+07:00');
        $previous = $this->reading(5, '2026-12-19T14:30:00+07:00');
        Http::fake([
            'https://atg.example/api/inventory' => Http::response([$current]),
            'https://atg.example/api/inventory/history*' => Http::sequence()->push([], 503)->push([$previous, $current]),
        ]);

        $inventory = route('volume-dombak.data', 'inventory');
        $this->getJson($inventory)->assertOk()->assertHeader('X-ATG-Sync', 'incomplete')->assertJsonPath('0.volume_l', 10500);
        $this->assertDatabaseCount('atg_tank_readings', 1);

        $this->getJson($inventory)->assertOk()->assertHeader('X-ATG-Sync', 'synced');

        Http::swap(new \Illuminate\Http\Client\Factory);
        Http::fake(function (Request $request) {
            throw new ConnectionException('ATG unreachable');
        });

        $this->getJson($inventory)->assertOk()->assertHeader('X-ATG-Sync', 'incomplete')->assertJsonPath('0.volume_l', 10500);
        $this->getJson(route('volume-dombak.data', ['source' => 'history', 'tank' => 5]))
            ->assertOk()->assertJsonCount(2);
        $this->assertDatabaseCount('atg_tank_readings', 2);
    }

    public function test_mobile_reads_only_the_latest_24_samples_per_tank_via_spbu(): void
    {
        $url = '/api/v1/persediaan/volume-dombak';
        $this->getJson($url)->assertUnauthorized();
        $role = (new Jabatan(['is_aktif' => true]))->setRelation('level', new Level(['nama_level' => 'Operator', 'is_aktif' => true]));
        $member = (new Member)->setRelation('jabatan', collect([$role]));
        $this->actingAs((new UserLogin)->setRelation('member', $member));
        $base = 'http://172.17.0.1:8080/api';
        config(['atg.base_url' => $base]);
        $samples = array_map(fn ($minute) => $this->reading(5, sprintf('2026-12-19T14:%02d:00', $minute), 9000 - $minute)
            + ['tc_volume_l' => 8840, 'temp_c' => 28.1, 'level_mm' => 1524, 'water' => 0], range(0, 25));
        Http::preventStrayRequests();
        Http::fake([
            $base.'/inventory' => Http::response([$samples[25]]),
            $base.'/inventory/history?tank=5&limit=5000' => Http::response($samples),
        ]);
        $this->getJson($url)->assertOk()->assertJsonPath('data.synced', true)
            ->assertJsonCount(5, 'data.tanks')->assertJsonPath('data.tanks.0.latest', null)
            ->assertJsonPath('data.tanks.4.name', 'Bio Solar 2')->assertJsonPath('data.tanks.4.product', 1)
            ->assertJsonPath('data.tanks.4.latest.temp_c', 28.1)->assertJsonPath('data.tanks.4.latest.water', 0)
            ->assertJsonCount(24, 'data.tanks.4.history')->assertJsonPath('data.tanks.4.history.0.volume_l', 8998)
            ->assertJsonPath('data.tanks.4.history.23.ts', '2026-12-19T14:25:00.000000+07:00')
            ->assertDontSee('172.17.0.1');
        $this->assertDatabaseCount('atg_tank_readings', 26);
        Http::assertSentCount(2);
    }

    private function reading(int $tank, string $time, int $volume = 10500): array
    {
        return ['site' => '24.34520', 'tank' => $tank, 'id' => 10, 'product' => 4, 'volume_l' => $volume, 'ts' => $time];
    }

    private function signIn(): void
    {
        $this->withoutMiddleware([HandleInertiaRequests::class, PastikanSetupSelesai::class]);
        $this->actingAs(new UserLogin);
    }
}
