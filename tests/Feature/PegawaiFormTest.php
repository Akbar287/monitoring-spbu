<?php

namespace Tests\Feature;

use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\PastikanSetupSelesai;
use App\Models\Member;
use App\Models\StatusMember;
use App\Models\UserLogin;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class PegawaiFormTest extends TestCase
{
    private const URL = '/master/member';

    private array $isian;

    private array $inertia;

    protected function setUp(): void
    {
        parent::setUp();
        config(['database.default' => 'sqlite', 'database.connections.sqlite.database' => ':memory:', 'database.connections.sqlite.url' => null]);
        DB::purge('sqlite');
        foreach (['status_member', 'ktp', 'member', 'userlogin', 'level', 'jabatan', 'jabatan_member'] as $table) {
            foreach (glob(database_path('migrations/*_create_'.$table.'_table.php')) as $file) {
                (require $file)->up();
            }
        }
        $this->withoutMiddleware(PastikanSetupSelesai::class);
        $this->inertia = ['X-Inertia' => 'true', 'X-Inertia-Version' => (new HandleInertiaRequests)->version(Request::create('/'))];
        $this->actingAs((new UserLogin)->setRelation('member', null));
        $this->isian = [
            'nik' => '0123456789012345', 'nama' => 'Nama Contoh', 'tempat_lahir' => 'Surabaya', 'tanggal_lahir' => '1994-07-11',
            'jenis_kelamin' => 'wanita', 'verified' => true, 'email' => 'contoh@example.test', 'no_hp' => '081234567890', 'no_wa' => '',
            'nama_emergency' => 'Ibu Contoh', 'no_hp_emergency' => '081111111111', 'no_wa_emergency' => '+62822222222', 'bergabung_sejak' => '2024-08-12',
            'status_member_id' => StatusMember::create(['nama_status' => 'Aktif'])->getKey(),
            'username' => 'pegawai1', 'password' => 'Sandi-Uji-012', 'is_aktif' => true,
        ];
    }

    public function test_tambah_lalu_ubah_tanpa_menghapus_foto_dan_password(): void
    {
        $this->get(self::URL.'/create', $this->inertia)->assertOk()->assertJsonPath('component', 'Pegawai/Form')
            ->assertJsonPath('props.values.bergabung_sejak', now()->format('Y-m-d'));
        $this->post(self::URL, $this->isian)->assertSessionHasNoErrors();
        $member = Member::sole();
        $this->assertSame('Ibu Contoh', $member->nama_emergency);
        $this->assertSame(['081111111111', '+62822222222', null, 'default.png'], [$member->no_hp_emergency, $member->no_wa_emergency, $member->no_wa, $member->avatar]);
        $this->assertTrue(Hash::check('Sandi-Uji-012', $member->user_login->password));

        $member->update(['avatar' => 'foto.png']);
        $url = self::URL.'/'.$member->getKey();
        $this->get($url.'/edit', $this->inertia)->assertOk()->assertJsonPath('props.values.no_hp_emergency', '081111111111')->assertJsonPath('props.values.nama_emergency', 'Ibu Contoh')
            ->assertJsonPath('props.values.password', '')->assertJsonPath('props.values.is_aktif', true);
        $this->put($url, ['nama' => 'Nama Baru', 'no_hp' => '', 'nama_emergency' => '', 'no_hp_emergency' => '', 'password' => '', 'is_aktif' => false] + $this->isian)
            ->assertRedirect($url)->assertSessionHasNoErrors();
        $member = Member::sole();
        $this->assertNull($member->nama_emergency);
        $this->assertSame(['foto.png', null, null, 'Nama Baru', 'wanita'], [$member->avatar, $member->no_hp, $member->no_hp_emergency, $member->ktp->nama, $member->ktp->jenis_kelamin]);
        $this->assertTrue(Hash::check('Sandi-Uji-012', $member->user_login->password));
        $this->assertFalse((bool) $member->user_login->is_aktif);

        $this->put($url, ['password' => 'Sandi-Baru-345'] + $this->isian)->assertSessionHasNoErrors();
        $this->assertTrue(Hash::check('Sandi-Baru-345', UserLogin::sole()->password));
        $this->get($url, $this->inertia)->assertOk()->assertJsonFragment(['label' => 'Nomor HP Darurat', 'value' => '081111111111'])->assertJsonFragment(['label' => 'Nama Kontak Darurat', 'value' => 'Ibu Contoh']);
    }

    public function test_isian_salah_ditolak_saat_tambah_dan_ubah(): void
    {
        $this->post(self::URL, $this->isian)->assertSessionHasNoErrors();
        $this->postJson(self::URL, $this->isian)->assertJsonValidationErrors(['email', 'username']);
        $this->postJson(self::URL, [])->assertJsonValidationErrors(['nik', 'nama', 'jenis_kelamin', 'status_member_id', 'password', 'bergabung_sejak']);
        $lain = ['nik' => '9876543210987654', 'email' => 'dua@example.test', 'username' => 'pegawai2'] + $this->isian;
        $this->post(self::URL, $lain)->assertSessionHasNoErrors();
        $dua = Member::where('email', 'dua@example.test')->sole();
        $this->putJson(self::URL.'/'.$dua->getKey(), ['email' => 'contoh@example.test', 'nik' => '123', 'nama_emergency' => str_repeat('a', 256), 'no_wa_emergency' => '08-12', 'bergabung_sejak' => '1990-01-01'] + $lain)
            ->assertJsonValidationErrors(['email', 'nik', 'nama_emergency', 'no_wa_emergency', 'bergabung_sejak']);
        $this->assertSame('dua@example.test', $dua->fresh()->email);
    }

    public function test_nik_lama_yang_tidak_16_digit_tidak_menghalangi_ubah(): void
    {
        $this->post(self::URL, $this->isian);
        $member = Member::sole();
        $member->ktp->update(['nik' => '012345678901234']);
        $this->put(self::URL.'/'.$member->getKey(), ['nik' => '012345678901234', 'nama' => 'Tetap Bisa'] + $this->isian)->assertSessionHasNoErrors();
        $this->assertSame('Tetap Bisa', $member->ktp->fresh()->nama);
    }

    public function test_tanggal_bergabung_punya_nilai_bawaan_di_database(): void
    {
        $this->post(self::URL, $this->isian);
        $baris = collect((array) DB::table('member')->first())->except('bergabung_sejak')->all();
        DB::table('member')->insert(['member_id' => 'x', 'email' => 'x@example.test'] + $baris);
        $this->assertSame(now('UTC')->format('Y-m-d'), DB::table('member')->where('member_id', 'x')->value('bergabung_sejak'));
    }
}
