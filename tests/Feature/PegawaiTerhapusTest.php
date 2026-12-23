<?php

namespace Tests\Feature;

use App\Models\DokumenStok;
use App\Models\Jurnal;
use App\Models\Ktp;
use App\Models\Member;
use App\Models\Ms2;
use App\Models\Pembayaran;
use App\Models\Penarikan;
use App\Models\Pengiriman;
use App\Models\Penjadwalan;
use App\Models\Penjualan;
use App\Models\PjOperasionalSetoran;
use App\Models\Post;
use App\Models\RencanaPembelian;
use App\Models\UserLogin;
use App\Support\SetoranShow;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class PegawaiTerhapusTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config(['database.default' => 'sqlite', 'database.connections.sqlite.database' => ':memory:',
            'database.connections.sqlite.url' => null, 'database.connections.sqlite.foreign_key_constraints' => false]);
        DB::purge('sqlite');
        foreach (['ktp', 'member', 'jabatan', 'pj_operasional_setoran'] as $table) {
            (require glob(database_path('migrations/*_create_'.$table.'_table.php'))[0])->up();
        }
        foreach (['m1' => 'Budi', 'm2' => 'Ani', 'm3' => 'Cici'] as $id => $nama) {
            DB::table('ktp')->insert(['ktp_id' => 'k'.$id, 'nik' => $id, 'nama' => $nama, 'tempat_lahir' => 'X', 'tanggal_lahir' => '1990-01-01', 'jenis_kelamin' => 'pria', 'verified' => true]);
            DB::table('member')->insert(['member_id' => $id, 'ktp_id' => 'k'.$id, 'status_member_id' => 'a', 'bergabung_sejak' => '2024-01-01', 'email' => $id.'@example.test', 'avatar' => 'default.png']);
        }
        // Sama seperti MemberController::destroy.
        foreach (['m1', 'm3'] as $id) {
            $member = Member::find($id);
            $member->ktp()->delete();
            $member->delete();
        }
    }

    public function test_history_keeps_deleted_employee_names_but_login_and_articles_do_not(): void
    {
        $this->assertNull(Ktp::find('km1'));
        $this->assertDatabaseHas('ktp', ['ktp_id' => 'km1']);
        foreach ([Pembayaran::class, Pengiriman::class, Ms2::class, RencanaPembelian::class, DokumenStok::class, Penarikan::class, PjOperasionalSetoran::class, Penjadwalan::class] as $model) {
            $this->assertSame('Budi', (new $model)->forceFill(['member_id' => 'm1'])->member()->first()?->ktp()->first()?->nama, $model);
        }
        $this->assertSame('Budi', (new Jurnal)->forceFill(['posted_by' => 'm1'])->member?->ktp?->nama);
        $this->assertNull((new UserLogin)->forceFill(['member_id' => 'm1'])->member);
        $this->assertNull((new Post)->forceFill(['member_id' => 'm1'])->member);
    }

    public function test_edit_choices_include_only_active_employees_and_current_owner(): void
    {
        $this->assertSame(['m1', 'm2'], Member::aktifAtau('m1')->orderBy('member_id')->pluck('member_id')->all());
        $this->assertSame(['m2'], Member::aktifAtau(null)->pluck('member_id')->all());
        $this->assertSame(['m2'], Member::pluck('member_id')->all());
    }

    public function test_setoran_staff_are_grouped_by_position(): void
    {
        foreach (['j1' => 'Operator', 'j2' => 'Administrasi'] as $id => $nama) {
            DB::table('jabatan')->insert(['jabatan_id' => $id, 'level_id' => 'l', 'nama_jabatan' => $nama, 'is_aktif' => true, 'deleted_at' => $id === 'j2' ? now() : null]);
        }
        foreach ([['j1', 'm1'], ['j1', 'm2'], ['j2', 'm3']] as $i => [$jabatan, $member]) {
            DB::table('pj_operasional_setoran')->insert(['pj_operasional_setoran_id' => 'p'.$i, 'penjualan_id' => 'x', 'jabatan_id' => $jabatan, 'member_id' => $member]);
        }
        $this->assertSame([
            ['jabatan' => 'Administrasi', 'namas' => ['Cici']],
            ['jabatan' => 'Operator', 'namas' => ['Ani', 'Budi']],
        ], SetoranShow::pj((new Penjualan)->forceFill(['penjualan_id' => 'x'])));
    }
}
