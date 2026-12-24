<?php

namespace Tests\Feature;

use App\Http\Middleware\PastikanSetupSelesai;
use App\Models\Jabatan;
use App\Models\Level;
use App\Models\Member;
use App\Models\UserLogin;
use App\Support\MenuAccess;
use App\Support\Peran;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Tests\TestCase;

class SetoranPersetujuanTest extends TestCase
{
    private const BOLEH = [
        'Super Admin' => ['admin', 'top'], 'Komisaris' => ['top'], 'Direktur Utama' => ['top'], 'Direktur' => ['admin'],
        Peran::MANAJER => ['admin'], 'Supervisor' => ['admin'], 'Administrasi' => ['admin'],
        'Operator' => [], 'Keamanan' => [], 'Kebersihan' => [], 'Teknisi' => [],
    ];

    private string $id;

    protected function setUp(): void
    {
        parent::setUp();
        config(['database.default' => 'sqlite', 'database.connections.sqlite.database' => ':memory:', 'database.connections.sqlite.url' => null]);
        DB::purge('sqlite');
        Schema::disableForeignKeyConstraints();
        foreach (['spbu', 'jam_kerja', 'status_setoran', 'stand_meter', 'penjualan', 'detail_penjualan', 'penarikan', 'file_penarikan', 'pj_operasional_setoran', 'ktp', 'member'] as $nama) {
            (require glob(database_path('migrations/*_create_'.$nama.'_table.php'))[0])->up();
        }
        $this->id = (string) Str::uuid();
        DB::table('status_setoran')->insert(['status_setoran_id' => $this->id, 'nama_status' => 'Setoran Ke Bank']);
        DB::table('penjualan')->insert(['penjualan_id' => $this->id, 'spbu_id' => $this->id, 'jam_kerja_id' => $this->id,
            'status_setoran_id' => $this->id, 'tanggal' => '2026-12-24', 'total_uang_kotak' => 0, 'total_penjualan' => 0,
            'is_accepted_admin' => false, 'is_accepted_top' => false]);
        DB::table('status_setoran')->insert(['status_setoran_id' => 'selesai', 'nama_status' => 'Selesai']);
        DB::table('member')->insert(['member_id' => $this->id, 'ktp_id' => $this->id, 'status_member_id' => $this->id,
            'email' => 'uji@example.test', 'avatar' => 'default.png']);
        DB::table('penarikan')->insert(['penarikan_id' => $this->id, 'penjualan_id' => $this->id, 'member_id' => $this->id, 'tanggal' => '2026-12-24',
            'nama_bank' => 'BRI', 'no_referensi' => 'R1', 'metode_transfer' => 'Transfer', 'total_uang' => 1000, 'is_accepted' => false]);
        $this->withoutMiddleware([PastikanSetupSelesai::class, ThrottleRequests::class]);
    }

    private function login(string $level, bool $matriks): void
    {
        $jabatan = new Jabatan(['is_aktif' => true, 'nama_jabatan' => $level]);
        $jabatan->jabatan_id = (string) Str::uuid();
        $jabatan->setRelation('level', new Level(['nama_level' => $level, 'is_aktif' => true]));
        $user = new UserLogin(['member_id' => (string) Str::uuid()]);
        $user->user_login_id = (string) Str::uuid();
        $this->actingAs($user->setRelation('member', (new Member)->setRelation('ktp', null)->setRelation('jabatan', new Collection([$jabatan]))));
        $this->app->instance(MenuAccess::class, $matriks
            ? new MenuAccess([$jabatan->getKey() => ['Mobile' => ['setoran' => 'Kelola', 'setoran/bank' => 'Kelola']]]) : new MenuAccess);
    }

    private function nilai(string $peran, ?bool $isi = null): bool
    {
        $baris = DB::table('penjualan')->where('penjualan_id', $this->id);
        if ($isi !== null) {
            $baris->update(['is_accepted_'.$peran => $isi]);
        }

        return (bool) $baris->value('is_accepted_'.$peran);
    }

    public function test_web_hanya_menerima_level_yang_berwenang(): void
    {
        foreach (self::BOLEH as $level => $izin) {
            $this->login($level, false);
            $aksi = array_column($this->get('/setoran/setoran-bank/'.$this->id)->assertOk()->viewData('page')['props']['actions'], 'label');
            foreach (['admin' => 'Konfirmasi Admin', 'top' => 'Konfirmasi Top'] as $peran => $tombol) {
                $ya = in_array($peran, $izin, true);
                $this->assertSame($ya, in_array($tombol, $aksi, true), "$level tombol $peran");
                foreach (['0x003' => true, '0x002' => false] as $kode => $setuju) {
                    $this->nilai($peran, ! $setuju);
                    $status = $this->put(route("setoran.setoran_bank.update_status_{$peran}_$kode", $this->id))->getStatusCode();
                    $this->assertSame($ya ? 302 : 403, $status, "$level web $peran $kode");
                    $this->assertSame($ya ? $setuju : ! $setuju, $this->nilai($peran));
                }
            }
            // Tindakan di luar persetujuan tetap milik Administrasi.
            $this->assertSame($level === 'Administrasi', in_array('Kembali ke Closing', $aksi, true));
        }
    }

    public function test_api_mobile_hanya_menerima_level_yang_berwenang(): void
    {
        $url = '/api/v1/setoran/'.$this->id;
        foreach (self::BOLEH as $level => $izin) {
            $this->login($level, true);
            foreach (['admin', 'top'] as $peran) {
                $ya = in_array($peran, $izin, true);
                $this->getJson($url)->assertOk()->assertJsonPath('data.boleh_'.$peran, $ya);
                foreach ([true, false] as $setuju) {
                    $this->nilai($peran, ! $setuju);
                    $respons = $this->postJson($url.'/persetujuan', ['peran' => $peran, 'setuju' => $setuju]);
                    $this->assertSame($ya ? 200 : 403, $respons->getStatusCode(), "$level api $peran");
                    if (! $ya) {
                        $this->assertStringContainsString('tidak berwenang', $respons->json('message'));
                    }
                    $this->assertSame($ya ? $setuju : ! $setuju, $this->nilai($peran));
                }
            }
        }
    }

    private function bank(?bool $isi = null): bool
    {
        if ($isi !== null) {
            DB::table('penarikan')->update(['is_accepted' => $isi]);
        }

        return (bool) DB::table('penarikan')->value('is_accepted');
    }

    public function test_konfirmasi_transaksi_bank_mengikuti_kewenangan_admin(): void
    {
        $web = '/setoran/setoran-bank/'.$this->id.'/bank/'.$this->id;
        $api = '/api/v1/setoran/'.$this->id.'/bank/'.$this->id;
        foreach (self::BOLEH as $level => $izin) {
            $ya = in_array('admin', $izin, true);
            $this->bank(false);
            $this->login($level, false);
            $props = $this->get($web)->assertOk()->viewData('page')['props'];
            $aksi = array_column($props['actions'], 'label');
            $this->assertSame($ya, in_array('Konfirmasi', $aksi, true), "$level tombol bank");
            // Ubah dan hapus tetap milik Administrasi.
            $this->assertSame($level === 'Administrasi', in_array('Ubah', $aksi, true));
            $this->assertSame($level === 'Administrasi', $props['deleteUrl'] !== null);
            foreach (['0x003' => true, '0x002' => false] as $kode => $setuju) {
                $this->bank(! $setuju);
                $this->assertSame($ya ? 302 : 403, $this->put("$web/update_confirmation_$kode")->getStatusCode(), "$level web bank");
                $this->assertSame($ya ? $setuju : ! $setuju, $this->bank());
            }
            $this->login($level, true);
            $this->getJson($api)->assertOk()->assertJsonPath('data.boleh_konfirmasi', $ya);
            foreach ([true, false] as $setuju) {
                $this->bank(! $setuju);
                $this->assertSame($ya ? 200 : 403, $this->postJson("$api/konfirmasi", ['setuju' => $setuju])->getStatusCode(), "$level api bank");
                $this->assertSame($ya ? $setuju : ! $setuju, $this->bank());
            }
        }

        // Konfirmasi tidak bisa dibatalkan lewat ubah atau hapus.
        $this->login('Administrasi', false);
        $this->bank(true);
        $isi = ['tanggal' => '2026-12-24', 'member_id' => $this->id, 'total_uang' => '5', 'nama_bank' => 'BCA', 'no_referensi' => 'R2', 'metode_transfer' => 'Transfer'];
        $this->put($web, $isi)->assertSessionHasErrors('total_uang');
        $this->delete($web)->assertSessionHasErrors('total_uang');
        $this->assertDatabaseHas('penarikan', ['nama_bank' => 'BRI', 'is_accepted' => true]);
        $this->bank(false);
        $this->put($web, $isi)->assertSessionHasNoErrors();
        $this->assertDatabaseHas('penarikan', ['nama_bank' => 'BCA']);
        $this->delete($web);
        $this->assertDatabaseCount('penarikan', 0);
    }

    public function test_selesai_butuh_kewenangan_admin_dan_kedua_persetujuan(): void
    {
        $api = '/api/v1/setoran/'.$this->id;
        $web = '/setoran/setoran-bank/'.$this->id;
        $status = fn () => DB::table('penjualan')->value('status_setoran_id');
        foreach (self::BOLEH as $level => $izin) {
            $ya = in_array('admin', $izin, true);
            foreach ([[false, false], [true, false], [false, true], [true, true]] as [$admin, $top]) {
                $boleh = $ya && $admin && $top;
                foreach (['web', 'selesai', 'maju'] as $jalur) {
                    DB::table('penjualan')->update(['is_accepted_admin' => $admin, 'is_accepted_top' => $top, 'status_setoran_id' => $this->id]);
                    $this->login($level, $jalur !== 'web');
                    if ($jalur === 'web') {
                        $aksi = array_column($this->get($web)->assertOk()->viewData('page')['props']['actions'], 'label');
                        $this->assertSame($boleh, in_array('Selesai', $aksi, true), "$level tombol selesai");
                        $respons = $this->put("$web/check");
                        $harap = $ya ? 302 : 403;
                    } else {
                        $respons = $this->postJson("$api/$jalur");
                        $harap = $boleh ? 200 : ($ya ? 422 : 403);
                    }
                    $this->assertSame($harap, $respons->getStatusCode(), "$level $jalur");
                    $this->assertSame($boleh ? 'selesai' : $this->id, $status(), "$level $jalur");
                }
            }
        }

        // Perpindahan ke tahap lain tidak ikut dibatasi.
        DB::table('status_setoran')->insert(['status_setoran_id' => 'closing', 'nama_status' => 'Closing Penjualan']);
        DB::table('penjualan')->update(['is_accepted_admin' => false, 'status_setoran_id' => 'closing']);
        $this->login('Operator', true);
        $this->postJson("$api/maju")->assertOk();
        $this->assertSame($this->id, $status());
    }
}
