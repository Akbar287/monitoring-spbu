<?php

namespace Tests\Feature;

use App\Http\Middleware\PastikanSetupSelesai;
use App\Models\DokumenStok;
use App\Models\Jabatan;
use App\Models\Level;
use App\Models\Member;
use App\Models\StokInventory;
use App\Models\UserLogin;
use App\Support\MenuAccess;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Tests\TestCase;

class MonitoringStokTest extends TestCase
{
    private StokInventory $stok;

    private array $dombak = [];

    private string $produk;

    protected function setUp(): void
    {
        parent::setUp();
        config(['database.default' => 'sqlite', 'database.connections.sqlite.database' => ':memory:', 'database.connections.sqlite.url' => null]);
        DB::purge('sqlite');
        Schema::disableForeignKeyConstraints();
        foreach (['jam_kerja', 'dombak', 'stok_inventory', 'type_dokumen_stok', 'dokumen_stok', 'stok_inventory_dombak'] as $nama) {
            (require glob(database_path('migrations/*_create_'.$nama.'_table.php'))[0])->up();
        }
        $this->withoutMiddleware(PastikanSetupSelesai::class);

        $this->produk = (string) Str::uuid();
        foreach ([['Shift 3', '22:00:00', '06:00:00', 3], ['Shift 1', '06:00:00', '14:00:00', 1], ['Shift 2', '14:00:00', '22:00:00', 2]] as [$nama, $masuk, $pulang, $urutan]) {
            DB::table('jam_kerja')->insert(['jam_kerja_id' => (string) Str::uuid(), 'nama_jam_kerja' => $nama, 'jam_datang_in' => $masuk, 'jam_pulang_out' => $pulang,
                'urutan' => $urutan] + array_fill_keys(array_diff(Schema::getColumnListing('jam_kerja'),
                    ['jam_kerja_id', 'nama_jam_kerja', 'jam_datang_in', 'jam_pulang_out', 'urutan', 'created_at', 'updated_at']), '00:00:00'));
        }
        DB::table('type_dokumen_stok')->insert(['type_dokumen_stok_id' => (string) Str::uuid(), 'type_movement' => 'Commit Change From User', 'deskripsi' => '-']);
        $this->stok = StokInventory::create(['produk_id' => $this->produk, 'stok' => 13000]);
        foreach (['A' => 8000, 'B' => 5000, 'C' => null] as $nama => $isi) {
            $this->dombak[$nama] = $id = (string) Str::uuid();
            DB::table('dombak')->insert(['dombak_id' => $id, 'nama_dombak' => $nama] + array_fill_keys(array_diff(Schema::getColumnListing('dombak'),
                ['dombak_id', 'nama_dombak', 'created_at', 'updated_at']), 0));
            if ($isi) {
                $this->stok->stok_inventory_dombak()->create(['dombak_id' => $id, 'stok' => $isi]);
            }
        }

        $jabatan = new Jabatan(['is_aktif' => true, 'nama_jabatan' => 'Super Admin']);
        $jabatan->jabatan_id = (string) Str::uuid();
        $jabatan->setRelation('level', new Level(['nama_level' => 'Super Admin', 'is_aktif' => true]));
        $user = new UserLogin(['member_id' => (string) Str::uuid()]);
        $user->user_login_id = (string) Str::uuid();
        $this->actingAs($user->setRelation('member', (new Member)->setRelation('ktp', null)->setRelation('jabatan', new Collection([$jabatan]))));
        $this->app->instance(MenuAccess::class, new MenuAccess);
    }

    private function simpan(array $isi)
    {
        return $this->put(route('monitoring.update', $this->stok), ['produk_id' => $this->produk, 'dombak_id' => array_values($this->dombak), 'stok' => $isi]);
    }

    private function dokumen(): array
    {
        return DokumenStok::with('jam_kerja')->get()->mapWithKeys(fn ($d) => [array_search($d->dombak_id, $this->dombak) => [
            (float) $d->stok_awal, (float) $d->stok_akhir, substr($d->tanggal, 0, 10), substr($d->waktu, -8), $d->jam_kerja->nama_jam_kerja, (bool) $d->is_confirmation]])->sortKeys()->all();
    }

    public function test_perubahan_stok_dicatat_per_dombak(): void
    {
        Carbon::setTestNow('2026-12-24 15:30:00');
        $this->simpan(['7500.5', '5000', '250'])->assertSessionHasNoErrors()->assertRedirect('/stok/monitoring/'.$this->stok->getKey());

        // Stok awal milik dombak itu sendiri; dombak B tidak berubah sehingga tidak dicatat.
        $this->assertSame([
            'A' => [8000.0, 7500.5, '2026-12-24', '15:30:00', 'Shift 2', true],
            'C' => [0.0, 250.0, '2026-12-24', '15:30:00', 'Shift 2', true],
        ], $this->dokumen());
        $this->assertEquals(12750.5, $this->stok->fresh()->stok);
        $this->assertEquals([7500.5, 5000, 250], array_map(fn ($id) => (float) $this->stok->stok_inventory_dombak()->where('dombak_id', $id)->value('stok'), array_values($this->dombak)));
    }

    public function test_dombak_dikosongkan_dini_hari_masuk_shift_malam_sebelumnya(): void
    {
        Carbon::setTestNow('2026-12-24 02:15:00');
        $this->simpan(['8000', '0', '0'])->assertSessionHasNoErrors();

        $this->assertSame(['B' => [5000.0, 0.0, '2026-12-23', '02:15:00', 'Shift 3', true]], $this->dokumen());
        $this->assertEquals(8000, $this->stok->fresh()->stok);
        $this->assertSame([$this->dombak['A']], $this->stok->stok_inventory_dombak()->pluck('dombak_id')->all());
    }

    public function test_isian_kosong_ditolak_tanpa_mengubah_stok(): void
    {
        $this->simpan(['8000', '', '-1'])->assertSessionHasErrors(['stok.1', 'stok.2']);
        $this->assertSame([[], 13000.0], [$this->dokumen(), (float) $this->stok->fresh()->stok]);
    }
}
