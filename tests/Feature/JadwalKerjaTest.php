<?php

namespace Tests\Feature;

use App\Http\Middleware\PastikanSetupSelesai;
use App\Models\Jabatan;
use App\Models\Level;
use App\Models\Member;
use App\Models\UserLogin;
use App\Support\MenuAccess;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use PhpOffice\PhpSpreadsheet\IOFactory;
use PhpOffice\PhpSpreadsheet\Shared\Date;
use Tests\TestCase;

class JadwalKerjaTest extends TestCase
{
    private const URL = '/jadwal_absensi/jadwal/upload';
    private const ROW = ['pegawai1', 'Operator', '2026-12-31', 'Shift 1', 'N-1A'];

    protected function setUp(): void
    {
        parent::setUp();
        config(['database.default' => 'sqlite', 'database.connections.sqlite.database' => ':memory:',
            'database.connections.sqlite.url' => null, 'database.connections.sqlite.foreign_key_constraints' => false]);
        DB::purge('sqlite');
        foreach (['ktp', 'member', 'userlogin', 'level', 'jabatan', 'jabatan_member', 'jam_kerja', 'nozzle', 'status_kehadirans',
            'penjadwalans', 'penjadwalan_nozzle', 'validate_barcode', 'random_string_barcode'] as $table) {
            (require glob(database_path('migrations/*_create_'.$table.'_table.php'))[0])->up();
        }

        DB::table('status_kehadiran')->insert([['status_kehadiran_id' => 's1', 'nama_kehadiran' => 'Dijadwalkan'], ['status_kehadiran_id' => 's2', 'nama_kehadiran' => 'Hadir']]);
        DB::table('validate_barcode')->insert(['validate_barcode_id' => 'v1', 'is_expired' => 15, 'is_active' => true]);
        DB::table('level')->insert(['level_id' => 'l1', 'divisi_id' => 'd1', 'nama_level' => 'Operator', 'is_aktif' => true]);
        DB::table('jabatan')->insert([
            ['jabatan_id' => 'j1', 'level_id' => 'l1', 'nama_jabatan' => 'Operator', 'is_aktif' => true],
            ['jabatan_id' => 'j2', 'level_id' => 'l1', 'nama_jabatan' => 'Keamanan', 'is_aktif' => true],
        ]);
        foreach (['m1' => 'pegawai1', 'm2' => 'pegawai2', 'm3' => 'tanpa_jabatan'] as $id => $username) {
            DB::table('ktp')->insert(['ktp_id' => 'k'.$id, 'nik' => $id, 'nama' => 'Nama '.$username, 'tempat_lahir' => 'X', 'tanggal_lahir' => '1990-01-01', 'jenis_kelamin' => 'pria', 'verified' => true]);
            DB::table('member')->insert(['member_id' => $id, 'ktp_id' => 'k'.$id, 'status_member_id' => 'a', 'bergabung_sejak' => '2024-01-01', 'email' => $id.'@example.test', 'avatar' => 'default.png']);
            DB::table('userlogin')->insert(['user_login_id' => 'u'.$id, 'member_id' => $id, 'username' => $username, 'password' => 'x', 'is_aktif' => true]);
        }
        DB::table('jabatan_member')->insert([['member_id' => 'm1', 'jabatan_id' => 'j1'], ['member_id' => 'm2', 'jabatan_id' => 'j2']]);
        foreach ([1, 2] as $i) {
            DB::table('jam_kerja')->insert(['jam_kerja_id' => 'jk'.$i, 'spbu_id' => 'x', 'nama_jam_kerja' => 'Shift '.$i, 'urutan' => $i]
                + array_fill_keys(['batas_awal_in', 'batas_akhir_in', 'jam_datang_in', 'jam_pulang_out', 'akhir_out', 'jam_istirahat', 'masuk_istirahat', 'batas_telat'], '08:00'));
        }
        foreach (['n1' => 'N-1A', 'n2' => 'N-1B', 'n3' => 'N-2A'] as $id => $name) {
            DB::table('nozzle')->insert(['nozzle_id' => $id, 'dispenser_id' => 'd', 'produk_id' => 'p', 'nama_nozzle' => $name, 'is_aktif' => true]);
        }

        $this->withoutMiddleware(PastikanSetupSelesai::class);
        $this->withoutVite();
        $role = new Jabatan(['nama_jabatan' => 'Admin', 'is_aktif' => true]);
        $role->jabatan_id = 'r1';
        $role->setRelation('level', new Level(['nama_level' => 'Operator', 'is_aktif' => true]));
        $this->actingAs((new UserLogin)->setRelation('member', (new Member)->setRelation('ktp', null)->setRelation('jabatan', collect([$role]))));
        $this->access('Kelola');
    }

    private function access(string $permission): void
    {
        $this->app->instance(MenuAccess::class, new MenuAccess(['r1' => ['Web' => ['jadwal_absensi/jadwal' => $permission, 'jadwal_absensi/absensi' => $permission, 'kehadiran' => $permission]]]));
    }

    /** Unduh template lewat aplikasi, isi, lalu unggah kembali. */
    private function upload(array $rows, string $format = 'Xlsx', ?array $headers = null)
    {
        $path = tempnam(sys_get_temp_dir(), 'uji');
        file_put_contents($path, file_get_contents($this->get('/jadwal_absensi/jadwal/template')->assertOk()
            ->assertDownload('Template-Jadwal-Kerja.xlsx')->baseResponse->getFile()->getPathname()));
        $book = IOFactory::load($path);
        $sheet = $book->getSheetByName('Jadwal');
        $sheet->fromArray($rows, null, 'A2', true);
        if ($headers) {
            $sheet->fromArray($headers);
        }
        IOFactory::createWriter($book, $format)->save($path);

        return $this->postJson(self::URL, ['file' => new UploadedFile($path, 'jadwal.'.strtolower($format), null, null, true)]);
    }

    public function test_template_lists_current_choices(): void
    {
        $file = $this->get('/jadwal_absensi/jadwal/template')->assertOk()->baseResponse->getFile();
        $book = IOFactory::load($file->getPathname());
        $this->assertSame(['Username', 'Jabatan', 'Tanggal', 'Jam Kerja', 'Nozzle'], $book->getSheetByName('Jadwal')->rangeToArray('A1:E1')[0]);
        $ref = $book->getSheetByName('Referensi');
        $this->assertSame(['pegawai1', 'Operator'], $ref->rangeToArray('A2:B2')[0]);
        $this->assertSame('all', $ref->getCell('E2')->getValue());
        $this->assertSame('Pilihan_F', $book->getSheetByName('Jadwal')->getCell('B2')->getDataValidation()->getFormula1());
    }

    public function test_upload_accepts_text_and_excel_dates_and_combines_nozzles(): void
    {
        $this->upload([
            self::ROW,
            ['PEGAWAI1 ', 'operator', Date::stringToExcel('2026-12-31'), 'shift 1', 'N-1B'],
            [null, null, null, null, null],
            ['pegawai2', 'Keamanan', '2027-01-01', 'Shift 2', 'ALL'],
        ])->assertRedirect(self::URL)->assertSessionHas('msg', fn ($msg) => str_contains($msg, '2 jadwal baru disimpan.'));

        $this->assertDatabaseCount('penjadwalan', 2);
        $this->assertDatabaseCount('random_string_barcode', 2);
        $first = DB::table('penjadwalan')->where('member_id', 'm1')->first();
        $this->assertSame(['2026-12-31', 'jk1', 'j1', 's1'], [$first->tanggal, $first->jam_kerja_id, $first->jabatan_id, $first->status_kehadiran_id]);
        $nozzles = fn ($member) => DB::table('penjadwalan_nozzle')->join('penjadwalan', 'penjadwalan.penjadwalan_id', 'penjadwalan_nozzle.penjadwalan_id')
            ->where('member_id', $member)->orderBy('nozzle_id')->pluck('nozzle_id')->all();
        $this->assertSame(['n1', 'n2'], $nozzles('m1'));
        $this->assertSame(['n1', 'n2', 'n3'], $nozzles('m2'));
    }

    public function test_existing_schedules_are_skipped_even_after_attendance(): void
    {
        $this->upload([self::ROW])->assertRedirect(self::URL);
        DB::table('penjadwalan')->update(['status_kehadiran_id' => 's2']);
        $this->upload([self::ROW, array_replace(self::ROW, [3 => 'Shift 2'])])
            ->assertSessionHas('msg', fn ($msg) => str_contains($msg, '1 jadwal baru') && str_contains($msg, '1 jadwal dilewati'));
        $this->assertDatabaseCount('penjadwalan', 2);
    }

    public function test_invalid_rows_are_reported_and_nothing_is_saved(): void
    {
        $this->upload([
            self::ROW,
            ['pegawai1', 'Keamanan', '2026-02-31', 'Shift 9', 'N-9Z'],
            ['tanpa_jabatan', 'Operator', '31/12/2026', 'Shift 1', null],
        ])->assertUnprocessable()->assertJsonValidationErrors(['row_3', 'row_4'])->assertJsonMissingValidationErrors('row_2')
            ->assertSee('bukan jabatan pegawai1')->assertSee('2026-02-31')->assertSee('Shift 9')->assertSee('N-9Z')
            ->assertSee('belum memiliki jabatan')->assertSee('Nozzle wajib diisi');
        $this->assertDatabaseCount('penjadwalan', 0);
    }

    public function test_old_xls_template_is_still_accepted(): void
    {
        $this->upload([self::ROW], 'Xls', ['member_id', 'jabatan_id', 'tanggal', 'jam_kerja', 'nozzle_id'])->assertRedirect(self::URL);
        $this->assertDatabaseCount('penjadwalan', 1);
    }

    public function test_empty_wrong_and_unreadable_files_are_rejected(): void
    {
        $this->upload([])->assertUnprocessable()->assertSee('masih kosong');
        $this->upload([self::ROW], 'Xlsx', ['Salah'])->assertUnprocessable()->assertSee('judul dan urutan kolom');
        $this->postJson(self::URL)->assertUnprocessable()->assertJsonValidationErrors('file');
        $this->postJson(self::URL, ['file' => UploadedFile::fake()->createWithContent('a.xlsx', 'bukan excel')])->assertUnprocessable()->assertSee('tidak dapat dibaca');
        $this->postJson(self::URL, ['file' => UploadedFile::fake()->create('a.pdf', 5)])->assertUnprocessable()->assertSee('.xlsx atau .xls');
    }

    public function test_read_only_users_cannot_download_or_upload(): void
    {
        $this->access('Lihat');
        $this->get('/jadwal_absensi/jadwal/template')->assertForbidden();
        $this->postJson(self::URL)->assertForbidden();
    }

    private function schedule(array $dates, array $shifts, array $nozzles, array $override = [])
    {
        return $this->postJson('/api/jadwal_absensi/jadwal', $override + [
            'member_id' => 'm1', 'jabatan' => 'Operator', 'tanggal' => $dates, 'jam_kerja' => $shifts, 'nozzle' => $nozzles,
        ]);
    }

    public function test_manual_schedule_supports_all_nozzles_without_barcode_setting(): void
    {
        DB::table('validate_barcode')->delete();
        $this->schedule(['2026-12-30', '2027-02-01', '2027-02-01'], ['jk1', 'jk2', 'jk2'], ['all', 'n1', 'n2'])->assertCreated()
            ->assertJsonPath('created', 2)->assertJsonCount(2, 'schedule')->assertJsonPath('schedule.1.start', '2027-02-01T08:00');
        $this->assertDatabaseCount('penjadwalan_nozzle', 5);
        $this->assertDatabaseCount('random_string_barcode', 2);
        $this->assertDatabaseHas('validate_barcode', ['is_expired' => 15, 'is_active' => 1]);
        $this->schedule(['2026-12-30'], ['jk1'], ['n1'])->assertCreated()->assertJsonPath('created', 0)->assertSee('sudah ada');
    }

    public function test_manual_schedule_rejects_invalid_choices(): void
    {
        $this->schedule(['31/12/2026'], ['jk9'], ['n9'])->assertUnprocessable()->assertJsonValidationErrors(['tanggal.0', 'jam_kerja.0', 'nozzle.0']);
        $this->schedule(['2026-12-31', '2026-12-31'], ['jk1'], ['n1'])->assertUnprocessable();
        $this->schedule(['2026-12-31'], ['jk1'], ['n1'], ['jabatan' => 'Keamanan'])->assertUnprocessable()->assertJsonValidationErrors('jabatan');
        $this->assertDatabaseCount('penjadwalan', 0);
    }

    public function test_calendar_event_can_be_deleted(): void
    {
        $id = $this->schedule(['2026-12-31', '2026-12-31'], ['jk1', 'jk2'], ['n1', 'n1'])->json('schedule.0.id');
        $this->postJson('/api/jadwalkerja/delete', ['member_id' => 'm2', 'penjadwalan_id' => $id])->assertOk();
        $this->assertDatabaseCount('penjadwalan', 2);
        $this->postJson('/api/jadwalkerja/delete', ['member_id' => 'm1', 'penjadwalan_id' => $id])->assertOk()->assertJsonCount(1, 'schedule');
        $this->assertDatabaseMissing('penjadwalan', ['penjadwalan_id' => $id]);
    }

    public function test_qr_page_renews_expired_codes_only_and_filters_by_employee(): void
    {
        $this->schedule(['2026-12-31', '2026-12-31'], ['jk1', 'jk2'], ['n1', 'n1']);
        $this->schedule(['2026-12-31'], ['jk1'], ['n1'], ['member_id' => 'm2', 'jabatan' => 'Keamanan']);
        $codes = DB::table('random_string_barcode')->pluck('barcode', 'penjadwalan_id');
        $expired = DB::table('penjadwalan')->where('member_id', 'm1')->value('penjadwalan_id');
        DB::table('random_string_barcode')->where('penjadwalan_id', $expired)->update(['finish' => '2020-01-01 00:00:00']);
        $items = fn ($query) => $this->get('/jadwal_absensi/jadwal/qr?tanggal=2026-12-31'.$query)->assertOk()->viewData('page')['props']['items'];
        $this->assertCount(3, $items(''));
        $this->assertCount(2, $items('&member=m1'));
        $this->assertCount(1, $items('&member=m2&status_kehadiran_id=s1'));
        $active = DB::table('random_string_barcode')->where('is_active', true)->pluck('barcode', 'penjadwalan_id');
        $this->assertNotSame($codes[$expired], $active[$expired]);
        $this->assertEquals($codes->except($expired)->sortKeys(), $active->except($expired)->sortKeys());
    }

    public function test_attendance_pages_handle_deleted_employees_and_many_nozzles(): void
    {
        $id = $this->schedule([now()->format('Y-m-d')], ['jk1'], ['all'])->json('schedule.0.id');
        DB::table('member')->where('member_id', 'm1')->update(['deleted_at' => now()]);
        DB::table('ktp')->where('ktp_id', 'km1')->update(['deleted_at' => now()]);
        $this->get('/jadwal_absensi/absensi/'.$id)->assertOk()->assertSee('Nama pegawai1');

        DB::table('member')->update(['deleted_at' => null]);
        $this->actingAs(UserLogin::find('um1'));
        $this->app->instance(MenuAccess::class, new MenuAccess(['j1' => ['Web' => ['kehadiran' => 'Kelola']]]));
        $this->get('/kehadiran', ['X-Requested-With' => 'XMLHttpRequest'])->assertOk()
            ->assertJsonCount(1, 'data')->assertJsonPath('data.0.nozzle', 'N-1A, N-1B, N-2A');
    }

    public function test_web_attendance_succeeds_when_location_service_is_down(): void
    {
        foreach (['location', 'devices'] as $table) {
            (require glob(database_path('migrations/*_create_'.$table.'_table.php'))[0])->up();
        }
        Http::fake(['*' => Http::response('', 500)]);
        $_SERVER['HTTP_USER_AGENT'] = 'Uji';
        $id = $this->schedule(['2026-12-31'], ['jk1'], ['n1'])->json('schedule.0.id');
        $this->putJson("/kehadiran/$id/api", ['abs' => DB::table('random_string_barcode')->value('barcode'), 'code' => 'x'])
            ->assertOk()->assertJsonPath('status', true);
        $this->assertDatabaseHas('penjadwalan', ['penjadwalan_id' => $id, 'is_attended' => 1]);
        $this->assertDatabaseCount('location', 0);
    }
}
