<?php

namespace Tests\Feature;

use App\Http\Middleware\PastikanSetupSelesai;
use App\Models\Jabatan;
use App\Models\Level;
use App\Models\Member;
use App\Models\StatusMember;
use App\Models\UserLogin;
use App\Support\MenuAccess;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Reader\Xlsx;
use PhpOffice\PhpSpreadsheet\Shared\Date;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx as Writer;
use Tests\TestCase;

class MemberImportTest extends TestCase
{
    private const EXAMPLE = [
        '0123456789012345', 'Nama Contoh', 'Surabaya', '1994-07-11', 'Wanita', 'Tidak Terverifikasi',
        '2024-08-12', 'contoh@example.test', '081234567890', '', 'Ibu Contoh', '081300000002', '', 'Aktif', 'pegawai1', 'Sandi-Uji-012', 'Aktif',
    ];

    protected function setUp(): void
    {
        parent::setUp();
        config(['database.default' => 'sqlite', 'database.connections.sqlite.database' => ':memory:', 'database.connections.sqlite.url' => null]);
        DB::purge('sqlite');
        foreach (['status_member', 'ktp', 'member', 'userlogin'] as $table) {
            (require glob(database_path('migrations/*_create_'.$table.'_table.php'))[0])->up();
        }
        StatusMember::create(['nama_status' => 'Aktif']);
        $this->withoutMiddleware(PastikanSetupSelesai::class);
        $this->withoutVite();
        $role = new Jabatan(['nama_jabatan' => 'Operator', 'is_aktif' => true]);
        $role->jabatan_id = 'r1';
        $role->setRelation('level', new Level(['nama_level' => 'Operator', 'is_aktif' => true]));
        $member = (new Member)->setRelation('ktp', null)->setRelation('jabatan', collect([$role]));
        $this->actingAs((new UserLogin)->setRelation('member', $member));
        $this->access('Kelola');
    }

    private function access(string $permission): void
    {
        $this->app->instance(MenuAccess::class, new MenuAccess(['r1' => ['Web' => ['master/member' => $permission]]]));
    }

    private function upload(array $rows, int $kolomLama = 0)
    {
        $book = (new Xlsx)->load(resource_path('templates/Template-Pegawai.xlsx'));
        $sheet = $book->getSheetByName('Pegawai');
        if ($kolomLama) {
            $sheet->removeColumn('K', $kolomLama);
        }
        foreach ($rows as $line => $cells) {
            foreach ($cells as $i => $value) {
                $sheet->setCellValueExplicit([$i + 1, $line], $value, is_string($value) ? DataType::TYPE_STRING : DataType::TYPE_NUMERIC);
            }
        }
        $file = UploadedFile::fake()->create('pegawai.xlsx');
        (new Writer($book))->save($file->getPathname());
        $book->disconnectWorksheets();

        return $this->postJson('/master/member/import', ['file_excel' => $file]);
    }

    public function test_template_is_downloadable_and_imports_linked_records_with_correct_login_state(): void
    {
        $this->get('/master/member/import/template')->assertOk()->assertDownload('Template-Pegawai.xlsx');
        $other = array_replace(self::EXAMPLE, [
            0 => '9876543210987654', 3 => Date::stringToExcel('1990-05-24'), 4 => 'Pria', 5 => 'Terverifikasi',
            7 => 'kedua@example.test', 14 => 'pegawai2', 16 => 'Tidak Aktif',
        ]);
        $this->upload([2 => self::EXAMPLE, 4 => $other])->assertOk()->assertJsonPath('count', 2)->assertDontSee(self::EXAMPLE[15]);
        $this->assertDatabaseCount('member', 2);
        $member = Member::where('email', self::EXAMPLE[7])->firstOrFail();
        $this->assertSame(self::EXAMPLE[0], $member->ktp->nik);
        $this->assertSame(self::EXAMPLE[8], $member->no_hp);
        $this->assertNull($member->no_wa);
        $this->assertSame(['Ibu Contoh', '081300000002', null], [$member->nama_emergency, $member->no_hp_emergency, $member->no_wa_emergency]);
        $this->assertFalse((bool) $member->ktp->verified);
        $this->assertTrue(Hash::check(self::EXAMPLE[15], $member->user_login->password));
        $this->assertTrue((bool) $member->user_login->is_aktif);
        $this->assertDatabaseHas('ktp', ['nik' => $other[0], 'tanggal_lahir' => '1990-05-24', 'verified' => 1]);
        $this->assertDatabaseHas('userlogin', ['username' => 'pegawai2', 'is_aktif' => 0]);
        $this->upload([2 => self::EXAMPLE])->assertUnprocessable()->assertJsonValidationErrors('row_2');
        $this->assertDatabaseCount('userlogin', 2);
        auth()->forgetUser();
        $this->post('/login', ['username' => 'pegawai2', 'password' => self::EXAMPLE[15]])->assertSessionHasErrors('username');
        $this->assertGuest();
        $this->post('/login', ['username' => 'pegawai1', 'password' => self::EXAMPLE[15]]);
        $this->assertAuthenticatedAs($member->user_login);
    }

    public function test_import_rejects_duplicate_and_invalid_rows_without_saving_other_rows(): void
    {
        $other = array_replace(self::EXAMPLE, [3 => '1994-02-31', 7 => 'CONTOH@example.test', 13 => 'Tidak dikenal', 15 => 'abc']);
        $this->upload([2 => self::EXAMPLE, 5 => $other])->assertUnprocessable()
            ->assertJsonValidationErrors('row_5')->assertSee('NIK sama dengan baris 2')
            ->assertSee('Email sama dengan baris 2')->assertSee('Tanggal lahir')->assertSee('Kata sandi awal')
            ->assertDontSee(self::EXAMPLE[0])->assertDontSee(self::EXAMPLE[15]);
        foreach (['member', 'ktp', 'userlogin'] as $table) {
            $this->assertDatabaseCount($table, 0);
        }
    }

    public function test_import_rejects_empty_wrong_and_numeric_nik_files(): void
    {
        $this->upload([])->assertUnprocessable()->assertJsonValidationErrors('file_excel');
        $this->upload([1 => ['Kolom salah']])->assertUnprocessable()->assertSee('urutan kolom');
        $this->upload([2 => array_replace(self::EXAMPLE, [0 => 1234567890123456])])->assertUnprocessable()->assertSee('format Teks');
        $this->postJson('/master/member/import', ['file_excel' => UploadedFile::fake()->createWithContent('test.xlsx', 'not an xlsx')])
            ->assertUnprocessable()->assertJsonValidationErrors('file_excel');
        $this->assertDatabaseCount('member', 0);
    }

    public function test_template_lama_tanpa_kontak_darurat_tetap_diterima(): void
    {
        $lama = self::EXAMPLE;
        array_splice($lama, 10, 3);
        $this->upload([2 => $lama], 3)->assertOk()->assertJsonPath('count', 1);
        $member = Member::sole();
        $this->assertSame(['081234567890', null], [$member->no_hp, $member->no_hp_emergency]);
        $this->assertSame('pegawai1', $member->user_login->username);
    }

    public function test_template_lama_tanpa_nama_darurat_tetap_diterima(): void
    {
        $lama = self::EXAMPLE;
        array_splice($lama, 10, 1);
        $this->upload([2 => $lama], 1)->assertOk()->assertJsonPath('count', 1);
        $member = Member::sole();
        $this->assertSame([null, '081300000002', 'pegawai1'], [$member->nama_emergency, $member->no_hp_emergency, $member->user_login->username]);
    }

    public function test_nomor_darurat_salah_ditolak(): void
    {
        $this->upload([2 => array_replace(self::EXAMPLE, [11 => '0813-22', 12 => '12345678901234567'])])->assertUnprocessable()
            ->assertSee('Nomor HP darurat hanya boleh')->assertSee('Nomor WhatsApp darurat maksimal 16');
        $this->upload([2 => array_replace(self::EXAMPLE, [11 => 81300000002])])->assertUnprocessable()->assertSee('format Teks');
        $this->assertDatabaseCount('member', 0);
    }

    public function test_ekspor_memuat_kontak_darurat_tanpa_kata_sandi_dan_isinya_bisa_diimpor(): void
    {
        foreach (['jabatan', 'jabatan_member'] as $table) {
            (require glob(database_path('migrations/*_create_'.$table.'_table.php'))[0])->up();
        }
        $rumus = array_replace(self::EXAMPLE, [0 => '9876543210987654', 1 => '=1+1', 7 => 'dua@example.test', 10 => '', 11 => '', 14 => 'pegawai2']);
        $this->upload([2 => self::EXAMPLE, 3 => $rumus])->assertOk();
        $respons = $this->get('/master/member/export')->assertOk()->assertDownload('Data-Pegawai-'.now()->format('Y-m-d').'.xlsx');
        $sheet = (new Xlsx)->load($respons->baseResponse->getFile()->getPathname())->getSheetByName('Pegawai');
        $isi = $sheet->toArray(null, false, false);

        $tanpaSandi = fn (array $baris) => array_values(array_diff_key($baris, [15 => 0]));
        $judul = $tanpaSandi((new Xlsx)->load(resource_path('templates/Template-Pegawai.xlsx'))->getSheetByName('Pegawai')->toArray()[0]);
        $this->assertSame([...$judul, 'Jabatan'], $isi[0]);
        // Urut nama; "=1+1" tetap teks dan nol di depan tidak hilang.
        $this->assertSame([...$tanpaSandi($rumus), ''], array_map('strval', $isi[1]));
        $this->assertSame([...$tanpaSandi(self::EXAMPLE), ''], array_map('strval', $isi[2]));
        $this->assertSame([DataType::TYPE_STRING, DataType::TYPE_STRING], [$sheet->getCell('A3')->getDataType(), $sheet->getCell('B2')->getDataType()]);
        $this->assertStringNotContainsString('$2y$', json_encode($isi));
    }

    public function test_ekspor_sebelum_matriks_izin_hanya_untuk_manajemen(): void
    {
        $this->app->instance(MenuAccess::class, new MenuAccess);
        $this->get('/master/member/export')->assertForbidden();
        $this->assertSame([], $this->get('/master/member')->viewData('page')['props']['headerActions']);
    }

    public function test_read_only_users_cannot_download_or_upload(): void
    {
        $this->access('Lihat');
        $this->get('/master/member/export')->assertForbidden();
        $this->access('Lihat');
        $this->get('/master/member/import/template')->assertForbidden();
        $this->postJson('/master/member/import')->assertForbidden();
    }

    public function test_database_failure_rolls_back_all_three_records(): void
    {
        DB::statement("CREATE TRIGGER reject_account BEFORE INSERT ON userlogin BEGIN SELECT RAISE(ABORT, 'failed'); END");
        $this->upload([2 => self::EXAMPLE])->assertStatus(409)->assertDontSee(self::EXAMPLE[15]);
        foreach (['member', 'ktp', 'userlogin'] as $table) {
            $this->assertDatabaseCount($table, 0);
        }
    }

    public function test_editing_imported_account_preserves_false_options_and_changes_initial_password(): void
    {
        foreach (['jabatan', 'jabatan_member'] as $table) {
            (require glob(database_path('migrations/*_create_'.$table.'_table.php'))[0])->up();
        }
        $this->upload([2 => array_replace(self::EXAMPLE, [16 => 'Tidak Aktif'])])->assertOk();
        $member = Member::firstOrFail();
        $data = $member->only('email', 'bergabung_sejak', 'status_member_id')
            + $member->ktp->only('nik', 'nama', 'tempat_lahir', 'tanggal_lahir', 'jenis_kelamin')
            + ['username' => self::EXAMPLE[14], 'is_aktif' => 'false', 'verified' => 'false', 'password' => 'Sandi-Baru-123'];
        $this->put(route('member.update', $member), $data)->assertRedirect();
        $member->refresh();
        $this->assertFalse((bool) $member->user_login->is_aktif);
        $this->assertFalse((bool) $member->ktp->verified);
        $this->assertTrue(Hash::check($data['password'], $member->user_login->password));
    }
}
