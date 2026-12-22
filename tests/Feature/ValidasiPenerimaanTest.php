<?php

namespace Tests\Feature;

use App\Http\Middleware\EnsureAksesPenuh;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\PastikanSetupSelesai;
use App\Models\FileLo;
use App\Models\Jabatan;
use App\Models\Level;
use App\Models\Member;
use App\Models\Pengiriman;
use App\Models\Produk;
use App\Models\UserLogin;
use App\Models\ValidasiPenerimaan;
use App\Models\ValidasiPenerimaanComponents as Komponen;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class ValidasiPenerimaanTest extends TestCase
{
    private FileLo $lo;
    private Komponen $wajib;
    private array $inertia;
    private string $detail;
    private string $simpan;
    private string $terima;

    protected function setUp(): void
    {
        parent::setUp();
        config(['database.default' => 'sqlite', 'database.connections.sqlite.database' => ':memory:', 'database.connections.sqlite.url' => null]);
        DB::purge('sqlite');
        Storage::fake('local');
        $this->withoutMiddleware([PastikanSetupSelesai::class, EnsureAksesPenuh::class]);
        $this->inertia = ['X-Inertia' => 'true', 'X-Inertia-Version' => (new HandleInertiaRequests)->version(Request::create('/'))];

        // Hanya migrasi yang diperlukan untuk alur dari pengiriman ke formulir penerimaan.
        Schema::disableForeignKeyConstraints();
        foreach (['produk', 'pengiriman', 'file_lo', 'penerimaan', 'validasi_penerimaan_components', 'validasi_penerimaan',
            'stok_inventory', 'stok_inventory_dombak', 'dombak', 'jam_kerja', 'detail_rencana_pembelian', 'detail_rencana_pembelian_file_lo'] as $table) {
            (require glob(database_path('migrations/*_create_'.$table.'_table.php'))[0])->up();
        }
        $jabatan = (new Jabatan)->setRelation('level', new Level(['nama_level' => 'Operator']));
        $member = (new Member)->setRelation('ktp', null)->setRelation('jabatan', collect([$jabatan]));
        $this->actingAs((new UserLogin)->setRelation('member', $member));

        $produk = Produk::create(['nama_produk' => 'Pertalite', 'spbu_id' => Str::uuid()]);
        $produk->stok_inventory()->create(['stok' => 1000]);
        $kirim = Pengiriman::create([
            'member_id' => Str::uuid(), 'pembayaran_id' => Str::uuid(), 'tanggal' => '2026-12-22',
            'no_pol' => 'BE 1234', 'is_confirmation_top' => true, 'is_confirmation_admin' => true, 'is_done' => true,
        ]);
        $this->lo = $kirim->file_lo()->create([
            'produk_id' => $produk->getKey(), 'jumlah' => 8000, 'satuan_jumlah' => 'L', 'no_faktur' => '123', 'no_lo' => 'LO01',
            'nama_dokumen' => 'LO', 'nama_file' => 'lo.pdf', 'tanggal_upload' => '2026-12-22',
        ]);
        $this->wajib = Komponen::create(['nama_validasi' => 'Foto Segel', 'urutan' => 2, 'wajib' => true]);
        $this->detail = route('validasi-penerimaan.show', $this->lo);
        $this->simpan = route('validasi-penerimaan.store', [$this->lo, $this->wajib]);
        $this->terima = route('penerimaan.show', $this->lo);
    }

    public function test_wajib_per_lo_dan_akses_langsung_ke_penerimaan(): void
    {
        $lain = $this->lo->replicate();
        $lain->no_lo = 'LO02';
        $lain->save();
        Komponen::create(['nama_validasi' => 'Opsional', 'urutan' => 1]);
        $nonaktif = Komponen::create(['nama_validasi' => 'Nonaktif', 'urutan' => 3, 'wajib' => true, 'aktif' => false]);
        $this->get(route('validasi-penerimaan.index', ['cari' => 'lo01']), $this->inertia)
            ->assertOk()->assertJsonPath('props.daftar.total', 1)->assertJsonPath('props.jumlahWajib', 1);
        $this->get($this->detail, $this->inertia)->assertOk()->assertJsonCount(2, 'props.komponen')
            ->assertJsonPath('props.komponen.0.nama', 'Opsional')->assertJsonPath('props.penerimaanUrl', null);
        $this->post(route('validasi-penerimaan.store', [$this->lo, $nonaktif]), [])->assertNotFound();
        $this->get($this->terima)->assertRedirect($this->detail);
        $this->post($this->terima)->assertRedirect($this->detail);
        $this->getJson(route('mobile.persediaan.penerimaan.lo.show', $this->lo))->assertUnprocessable();
        $this->assertSame(0, FileLo::siapDiterima()->count());

        $this->post($this->simpan, ['foto' => UploadedFile::fake()->image('segel.jpg'), 'catatan' => 'Utuh'])->assertRedirect($this->detail);
        $this->get($this->detail, $this->inertia)->assertJsonPath('props.penerimaanUrl', $this->terima);
        $this->get($this->terima, $this->inertia)->assertOk()->assertJsonPath('component', 'Penerimaan/Process');
        $this->get(route('penerimaan.index'), ['X-Requested-With' => 'XMLHttpRequest'])
            ->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.no_lo', 'LO01');
        $this->getJson(route('mobile.persediaan.penerimaan.lo'))->assertOk()->assertJsonCount(1, 'data.items');
        $this->get(route('penerimaan.show', $lain))->assertRedirect(route('validasi-penerimaan.show', $lain));
        $foto = ValidasiPenerimaan::sole();
        $this->get(route('validasi-penerimaan.foto', [$lain, $foto]))->assertNotFound();
        $this->get(route('validasi-penerimaan.foto', [$this->lo, $foto]))->assertOk();
        Storage::disk('local')->delete($foto->path());
        $this->post($this->terima)->assertRedirect($this->detail);
    }

    public function test_api_mobile_menolak_alokasi_valid_jika_foto_belum_lengkap(): void
    {
        $id = (string) Str::uuid();
        DB::table('dombak')->insert(['dombak_id' => $id, 'spbu_id' => $id, 'nama_dombak' => 'Tangki 1', 'is_aktif' => true]);
        DB::table('jam_kerja')->insert([
            'jam_kerja_id' => $id, 'spbu_id' => $id, 'nama_jam_kerja' => 'Pagi', 'urutan' => 1,
            'batas_awal_in' => '06:00', 'batas_akhir_in' => '07:00', 'jam_datang_in' => '06:30',
            'jam_pulang_out' => '14:00', 'akhir_out' => '14:30', 'jam_istirahat' => '12:00',
            'masuk_istirahat' => '13:00', 'batas_telat' => '06:45',
        ]);

        $this->postJson(route('mobile.persediaan.penerimaan.store', $this->lo), [
            'tanggal' => '2026-12-22', 'jam_kerja_id' => $id,
            'alokasi' => [['dombak_id' => $id, 'tinggi_sebelum' => 1, 'tinggi_sesudah' => 2, 'jumlah' => 8000]],
        ])->assertUnprocessable()->assertJsonPath('message', 'Lengkapi foto wajib di menu Validasi Penerimaan untuk LO ini.');
        $this->assertDatabaseCount('penerimaan', 0);
    }

    public function test_ganti_foto_dan_catatan_tidak_menggandakan_bukti(): void
    {
        $this->postJson($this->simpan, ['catatan' => 'Tanpa foto'])->assertJsonValidationErrors('foto');
        $this->postJson($this->simpan, ['foto' => UploadedFile::fake()->create('tes.pdf', 12, 'application/pdf')])->assertJsonValidationErrors('foto');
        $this->post($this->simpan, ['foto' => UploadedFile::fake()->image('segel.png')])->assertRedirect($this->detail);
        $foto = ValidasiPenerimaan::sole();
        Storage::disk('local')->assertExists($foto->path());
        $this->post($this->simpan, ['catatan' => 'Segel aman'])->assertRedirect($this->detail);
        $this->assertSame('Segel aman', $foto->fresh()->catatan);
        $this->assertSame($foto->nama_file, $foto->fresh()->nama_file);
        $this->post($this->simpan, ['foto' => UploadedFile::fake()->image('baru.jpg')])->assertRedirect($this->detail);
        Storage::disk('local')->assertMissing($foto->path());
        $baru = ValidasiPenerimaan::sole();
        $this->assertSame('baru.jpg', $baru->nama_dokumen);
        Storage::disk('local')->assertExists($baru->path());
        Komponen::create(['nama_validasi' => 'Faktur', 'urutan' => 4, 'wajib' => true]);
        $this->post($this->terima)->assertRedirect($this->detail);
        $this->assertFalse(FileLo::siapDiterima()->exists());
    }

    public function test_pengiriman_harus_selesai_dan_arsip_tidak_bisa_diubah(): void
    {
        $kirim = $this->lo->pengiriman;
        $kirim->update(['is_done' => false]);
        $this->get($this->detail)->assertNotFound();
        $this->post($this->simpan)->assertStatus(409);
        $this->put(route('pengiriman.done', $kirim))->assertRedirect(route('validasi-penerimaan.index', ['pengiriman' => $kirim->getKey()]));
        $this->post($this->simpan, ['foto' => UploadedFile::fake()->image('segel.jpg')])->assertRedirect($this->detail);
        $this->lo->penerimaan()->create(['tanggal' => '2026-12-22', 'dokumen_stok_id' => Str::uuid()]);
        $this->wajib->update(['aktif' => false]);
        $this->get($this->detail, $this->inertia)->assertJsonPath('props.arsip', true)->assertJsonCount(1, 'props.komponen')
            ->assertJsonPath('props.komponen.0.simpan', null);
        $this->post($this->simpan)->assertStatus(409);
        $this->post($this->terima)->assertStatus(409);
        $this->assertFalse(FileLo::siapDiterima()->exists());
        $this->actingAs((new UserLogin)->setRelation('member', null));
        $this->get($this->detail)->assertForbidden();
    }
}
