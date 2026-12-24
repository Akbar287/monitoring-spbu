<?php

namespace Tests\Feature;

use App\Http\Middleware\EnsureAksesPenuh;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\PastikanSetupSelesai;
use App\Models\Ktp;
use App\Models\Member;
use App\Models\StatusMember;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Tests\TestCase;

class NomorDaruratTest extends TestCase
{
    private Member $member;

    private array $ktp = ['nik' => '0123456789012345', 'nama' => 'Nama Contoh', 'jenis_kelamin' => 'pria', 'tempat_lahir' => 'Surabaya', 'tanggal_lahir' => '1994-07-11'];

    protected function setUp(): void
    {
        parent::setUp();
        config(['database.default' => 'sqlite', 'database.connections.sqlite.database' => ':memory:', 'database.connections.sqlite.url' => null]);
        DB::purge('sqlite');
        Schema::disableForeignKeyConstraints();
        foreach (['status_member', 'ktp', 'member', 'userlogin', 'divisi', 'level', 'jabatan', 'jabatan_member', 'spbu', 'spbu_member'] as $table) {
            (require glob(database_path('migrations/*_create_'.$table.'_table.php'))[0])->up();
        }
        $this->withoutMiddleware([PastikanSetupSelesai::class, EnsureAksesPenuh::class]);
        $this->member = Ktp::create($this->ktp + ['verified' => true])->member()->create([
            'status_member_id' => StatusMember::create(['nama_status' => 'Aktif'])->getKey(), 'email' => 'a@example.test',
            'no_hp' => '0812', 'no_wa' => '0812', 'no_hp_emergency' => '0813', 'avatar' => 'default.png', 'bergabung_sejak' => '2024-08-12',
        ]);
        $this->actingAs($this->member->user_login()->create(['username' => 'contoh', 'password' => 'Sandi-Uji-012', 'is_aktif' => true]));
    }

    private function darurat(): array
    {
        $member = $this->member->fresh();

        return [$member->no_hp_emergency, $member->no_wa_emergency];
    }

    public function test_profil_web_menampilkan_dan_mengubah_nomor_darurat(): void
    {
        $inertia = ['X-Inertia' => 'true', 'X-Inertia-Version' => (new HandleInertiaRequests)->version(Request::create('/'))];
        $this->get(route('profil'), $inertia)->assertOk()->assertJsonFragment(['label' => 'No. HP Darurat', 'value' => '0813']);
        $this->get(route('profil.edit'), $inertia)->assertOk()->assertJsonPath('props.values.no_hp_emergency', '0813');
        $data = $this->ktp + ['email' => 'a@example.test', 'no_hp' => '0812', 'no_wa' => '0812', 'username' => 'contoh'];
        $url = route('profil.store');
        $this->post($url, $data + ['no_hp_emergency' => '', 'no_wa_emergency' => '+62814'])->assertRedirect('/profil')->assertSessionHasNoErrors();
        $this->assertSame([null, '+62814'], $this->darurat());
        $this->post($url, $data + ['no_wa_emergency' => 'ibu'])->assertSessionHasErrors('no_wa_emergency');
        $this->assertSame([null, '+62814'], $this->darurat());
    }

    public function test_nama_darurat_di_profil_dan_api(): void
    {
        $inertia = ['X-Inertia' => 'true', 'X-Inertia-Version' => (new HandleInertiaRequests)->version(Request::create('/'))];
        $nama = fn () => $this->member->fresh()->nama_emergency;
        $web = $this->ktp + ['email' => 'a@example.test', 'no_hp' => '0812', 'no_wa' => '0812', 'username' => 'contoh'];
        $this->post(route('profil.store'), $web + ['nama_emergency' => 'Ibu'])->assertSessionHasNoErrors();
        $this->get(route('profil'), $inertia)->assertJsonFragment(['label' => 'Nama Kontak Darurat', 'value' => 'Ibu']);
        $this->get(route('profil.edit'), $inertia)->assertJsonPath('props.values.nama_emergency', 'Ibu');

        $this->actingAs($this->member->user_login()->sole()); // permintaan baru memuat ulang data pegawai
        $this->getJson('/api/v1/profil')->assertJsonPath('data.nama_emergency', 'Ibu');
        $this->putJson('/api/v1/profil', ['email' => 'a@example.test', 'nama_emergency' => 'Ayah'])->assertOk()->assertJsonPath('data.nama_emergency', 'Ayah');

        // Aplikasi lama tidak mengirim nama darurat; nilainya tidak boleh hilang.
        $master = $this->ktp + ['status_member_id' => $this->member->status_member_id, 'bergabung_sejak' => '2024-08-12', 'is_aktif' => true, 'email' => 'a@example.test', 'username' => 'contoh'];
        $url = '/api/v1/master/member/'.$this->member->getKey();
        $this->putJson($url, $master)->assertOk()->assertJsonPath('data.nama_emergency', 'Ayah');
        $this->putJson($url, $master + ['nama_emergency' => str_repeat('a', 256)])->assertUnprocessable();
        $this->assertSame('Ayah', $nama());
        $this->putJson($url, $master + ['nama_emergency' => null])->assertOk();
        $this->assertNull($nama());
        $baru = ['email' => 'b@example.test', 'username' => 'baru', 'password' => 'Sandi-Uji-012', 'nama_emergency' => 'Paman'] + $master;
        $this->postJson('/api/v1/master/member', $baru)->assertCreated()->assertJsonPath('data.nama_emergency', 'Paman');
    }

    public function test_profil_mobile(): void
    {
        $this->getJson('/api/v1/profil')->assertOk()->assertJsonPath('data.no_hp_emergency', '0813')->assertJsonPath('data.no_wa_emergency', null);
        // Aplikasi lama tidak mengirim nomor darurat.
        $this->putJson('/api/v1/profil', ['email' => 'a@example.test', 'no_hp' => '0899'])->assertOk();
        $this->assertSame(['0813', null], $this->darurat());
        $this->putJson('/api/v1/profil', ['email' => 'a@example.test', 'no_hp_emergency' => null, 'no_wa_emergency' => '0815'])
            ->assertOk()->assertJsonPath('data.no_wa_emergency', '0815');
        $this->assertSame([null, '0815'], $this->darurat());
        $this->putJson('/api/v1/profil', ['email' => 'a@example.test', 'no_hp_emergency' => '08-1'])->assertUnprocessable()->assertSee('hanya boleh berisi angka');
    }

    public function test_master_pegawai_mobile(): void
    {
        $data = $this->ktp + ['status_member_id' => $this->member->status_member_id, 'bergabung_sejak' => '2024-08-12', 'is_aktif' => true, 'email' => 'a@example.test', 'username' => 'contoh'];
        $url = '/api/v1/master/member/'.$this->member->getKey();
        $this->getJson($url)->assertOk()->assertJsonPath('data.no_hp_emergency', '0813');
        $this->putJson($url, $data)->assertOk();
        $this->assertSame(['0813', null], $this->darurat());
        $this->putJson($url, $data + ['no_wa_emergency' => '0816'])->assertOk()->assertJsonPath('data.no_wa_emergency', '0816');
        $baru = ['email' => 'b@example.test', 'username' => 'baru', 'password' => 'Sandi-Uji-012', 'no_hp_emergency' => '0817'] + $data;
        $this->postJson('/api/v1/master/member', $baru)->assertCreated()->assertJsonPath('data.no_hp_emergency', '0817');
        $this->postJson('/api/v1/master/member', ['email' => 'c@example.test', 'username' => 'tiga', 'no_hp_emergency' => 'x'] + $baru)->assertUnprocessable()->assertSee('hanya boleh berisi angka');
    }
}
