<?php

namespace Tests\Feature;

use App\Http\Middleware\PastikanSetupSelesai;
use App\Models\Divisi;
use App\Models\FileLo;
use App\Models\Jabatan;
use App\Models\Level;
use App\Models\Member;
use App\Models\PajakPembelian;
use App\Models\Pembayaran;
use App\Models\Produk;
use App\Models\RencanaPembelian;
use App\Models\StatusPurchase;
use App\Models\UserLogin;
use App\Models\ValidasiPenerimaanComponents as Komponen;
use App\Support\MenuAccess;
use App\Support\Peran;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Http\UploadedFile;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Tests\TestCase;

class ProcurementMobileTest extends TestCase
{
    private string $memberId;

    protected function setUp(): void
    {
        parent::setUp();
        config(['database.default' => 'sqlite', 'database.connections.sqlite.database' => ':memory:', 'database.connections.sqlite.url' => null]);
        DB::purge('sqlite');
        Storage::fake('local');
        Schema::disableForeignKeyConstraints();
        foreach (['spbu', 'dombak', 'ktp', 'member', 'jam_kerja', 'produk', 'stok_inventory', 'kitir', 'kitir_produk', 'status_purchase', 'rencana_pembelian',
            'detail_rencana_pembelian', 'pajak_pembelian_lib', 'pajak_pembelian', 'ms2', 'detail_rencana_pembelian_ms2',
            'pembayaran', 'file_pembayaran', 'pengiriman', 'detail_rencana_pembelian_file_lo', 'file_lo', 'penerimaan',
            'validasi_penerimaan_components', 'validasi_penerimaan', 'supir', 'segel'] as $name) {
            (require glob(database_path('migrations/*_create_'.$name.'_table.php'))[0])->up();
        }
        (require glob(database_path('migrations/*_add_is_lanjut_bayar_*.php'))[0])->up();
        // Isolasi jurnal akuntansi. Event creating untuk UUID tetap berjalan.
        Event::fake(['eloquent.created: '.PajakPembelian::class, 'eloquent.updated: '.Pembayaran::class]);
        $this->memberId = (string) Str::uuid();
        DB::table('member')->insert(['member_id' => $this->memberId, 'ktp_id' => (string) Str::uuid(),
            'status_member_id' => (string) Str::uuid(), 'email' => 'uji@example.test', 'avatar' => 'default.png']);
        $this->login();
    }

    private function login(string $level = Peran::ADMINISTRASI, ?array $permissions = null): void
    {
        $role = new Jabatan(['is_aktif' => true, 'nama_jabatan' => $level]);
        $role->jabatan_id = (string) Str::uuid();
        $role->setRelation('level', (new Level(['nama_level' => $level, 'is_aktif' => true]))
            ->setRelation('divisi', new Divisi(['nama_divisi' => in_array($level, ['Direktur', 'Direktur Utama'], true) ? 'Top Manajemen' : 'Administrasi'])));
        $user = new UserLogin(['member_id' => $this->memberId]);
        $user->user_login_id = (string) Str::uuid();
        $this->actingAs($user->setRelation('member', (new Member)->setRelation('jabatan', new Collection([$role]))));
        $keys = ['procurement/kitir', 'procurement/perencanaan', 'procurement/ms2', 'procurement/pembayaran',
            'procurement/delivery', 'persediaan/validasi-penerimaan', 'persediaan/penerimaan'];
        $this->app->instance(MenuAccess::class, new MenuAccess([$role->getKey() => ['Mobile' => $permissions ?? array_fill_keys($keys, 'Kelola')]]));
    }

    /** Setiap level mencoba kedua konfirmasi lewat API dan web; tombol harus sama dengan keputusan server. */
    private function periksaKewenangan(string $api, string $detail, array $flag, string $halaman, string $tabel, string $id, array $web): void
    {
        $boleh = [
            'Super Admin' => ['admin', 'top'], 'Komisaris' => ['top'], 'Direktur Utama' => ['top'], 'Direktur' => ['admin'],
            Peran::MANAJER => ['admin'], 'Supervisor' => ['admin'], 'Administrasi' => ['admin'],
            'Operator' => [], 'Keamanan' => [], 'Kebersihan' => [], 'Teknisi' => [],
        ];
        $this->withoutMiddleware([PastikanSetupSelesai::class, ThrottleRequests::class]);
        $tombol = ['admin' => 'Konfirmasi Admin', 'top' => 'Konfirmasi Top Manajemen'];
        foreach ($boleh as $level => $izin) {
            foreach (['admin', 'top'] as $peran) {
                $ya = in_array($peran, $izin, true);
                $kolom = 'is_confirmation_'.$peran;
                $nilai = fn () => (bool) DB::table($tabel)->where($tabel.'_id', $id)->value($kolom);
                $this->login($level);
                $this->getJson($detail)->assertOk()->assertJsonPath($flag[$peran], $ya);

                // Tombol dan rute web memakai aturan lama, sebelum matriks menu diterapkan.
                $this->app->instance(MenuAccess::class, new MenuAccess);
                $aksi = $this->get($halaman)->assertOk()->viewData('page')['props']['actions'];
                $this->assertSame($ya, in_array($tombol[$peran], array_column($aksi, 'label'), true), "$level tombol $peran");
                foreach ([0 => true, 1 => false] as $urutan => $setuju) {
                    DB::table($tabel)->where($tabel.'_id', $id)->update([$kolom => ! $setuju]);
                    $this->assertSame($ya ? 302 : 403, $this->put($web[$peran][$urutan])->getStatusCode(), "$level web $peran");
                    $this->assertSame($ya ? $setuju : ! $setuju, $nilai());
                }

                $this->login($level);
                foreach ([true, false] as $setuju) {
                    DB::table($tabel)->where($tabel.'_id', $id)->update([$kolom => ! $setuju]);
                    $respons = $this->putJson($api, ['peran' => $peran, 'setuju' => $setuju]);
                    $this->assertSame($ya ? 200 : 403, $respons->getStatusCode(), "$level api $peran");
                    if (! $ya) {
                        $this->assertStringContainsString('tidak berwenang', $respons->json('message'));
                    }
                    $this->assertSame($ya ? $setuju : ! $setuju, $nilai());
                }
                DB::table($tabel)->where($tabel.'_id', $id)->update([$kolom => false]);
            }
        }
    }

    public function test_alur_kitir_sampai_lo_siap_diterima_dan_izin_per_tahap(): void
    {
        $id = (string) Str::uuid();
        DB::table('spbu')->insert(['spbu_id' => $id, 'nama_spbu' => 'SPBU 123', 'nomor_spbu' => '123', 'tanggal_pendirian' => '2020-01-01',
            'luas_lahan' => 100, 'satuan_luas' => 'm', 'alamat' => 'Test']);
        DB::table('jam_kerja')->insert(['jam_kerja_id' => $id, 'spbu_id' => $id, 'nama_jam_kerja' => 'Pagi', 'urutan' => 1,
            'batas_awal_in' => '06:00', 'batas_akhir_in' => '07:00', 'jam_datang_in' => '06:30', 'jam_pulang_out' => '14:00',
            'akhir_out' => '14:30', 'jam_istirahat' => '12:00', 'masuk_istirahat' => '13:00', 'batas_telat' => '06:45']);
        DB::table('pajak_pembelian_lib')->insert(['pajak_pembelian_lib_id' => $id, 'ppn' => 11, 'pph' => 0, 'ppbkb' => 0, 'is_aktif' => true]);
        foreach (['Rencana', 'MS2', 'Pembayaran', 'Pengiriman'] as $name) {
            $status[$name] = StatusPurchase::create(['nama_status' => $name, 'is_aktif' => true, 'deskripsi' => $name])->getKey();
        }
        $plan = RencanaPembelian::create(['status_purchase_id' => $status['Rencana'], 'kode_pembelian' => 'A-01', 'spbu_id' => $id,
            'member_id' => $this->memberId, 'is_confirmation' => false, 'is_denied' => false, 'grand_total' => 0]);
        $produk = Produk::create(['spbu_id' => $id, 'nama_produk' => 'Pertalite', 'singkatan' => 'PL', 'is_subsidi' => true]);
        $produk->stok_inventory()->create(['stok' => 1200]);
        $api = '/api/v1/procurement';
        $date = '2026-12-22';
        $kitir = $this->postJson("$api/kitir", ['tanggal' => $date])->assertCreated()->json('data.id');
        $this->postJson("$api/kitir/$kitir/produk", ['produk_id' => $produk->getKey(), 'stok_lo' => 8000])->assertOk();
        $r = $plan->getKey();
        $url = "$api/perencanaan/$r";
        $k = $this->getJson("$url/opsi")->assertOk()->json('data.kitir.0.value');
        $baris = ['jenis' => 'subsidi', 'kitir_produk_id' => $k, 'tanggal_kitir' => $date, 'harga' => 10000];
        $this->postJson("$url/produk", $baris + ['jumlah' => 9000])->assertUnprocessable();
        $item = $this->postJson("$url/produk", $baris + ['jumlah' => 8000])->assertCreated()->json('data.id');
        $this->assertDatabaseHas('kitir_produk', ['kitir_produk_id' => $k, 'stok_sisa' => 0]);
        $this->deleteJson("$api/kitir/$kitir")->assertUnprocessable();
        $this->postJson("$url/konfirmasi", ['setuju' => false])->assertUnprocessable();
        $ms2 = $this->postJson("$url/konfirmasi", ['setuju' => true])->assertOk()->json('data.ms2_id');
        $this->postJson("$url/konfirmasi", ['setuju' => true])->assertOk()->assertJsonPath('data.ms2_id', $ms2);
        $this->assertDatabaseCount('ms2', 1);
        $this->assertSame('MS2', $plan->fresh()->status_purchase->nama_status);
        $this->putJson("$api/ms2/$ms2/pembayaran")->assertConflict();
        $this->getJson("$api/ms2/$ms2")->assertOk()->assertJsonPath('data.shifts.0.value', $id);
        $this->putJson("$api/ms2/$ms2/kode", ["shift_$item" => $id])->assertOk()->assertJsonPath('data.kode_sms', 'Stok 123 PL1200-8-0-1:8');
        $this->putJson("$api/ms2/$ms2/pembayaran")->assertOk();
        $bayar = "$api/pembayaran/$r";
        $p = $this->postJson($bayar, ['tanggal' => $date, 'no_cek_bg' => 'A1', 'no_rekening' => '123', 'nama_rekening' => 'Test', 'total_setoran' => 88800000])
            ->assertCreated()->json('data.id');
        $this->getJson($bayar)->assertOk()->assertJsonCount(1, 'data.pembayaran');
        $this->assertDatabaseHas('pembayaran', ['pembayaran_id' => $p, 'ms2_id' => $ms2]);
        $this->getJson("$api/delivery/antrian")->assertOk()->assertJsonCount(0, 'data.items');
        $admin = ['peran' => 'admin', 'setuju' => true];
        $top = ['peran' => 'top', 'setuju' => true];
        $this->periksaKewenangan("$bayar/$p/konfirmasi", $bayar, ['admin' => 'data.admin', 'top' => 'data.top'],
            route('pembayaran.detail', [$r, $p]), 'pembayaran', $p, [
                'admin' => [route('pembayaran.update.confirmation_admin_ok', [$r, $p]), route('pembayaran.update.confirmation_admin_no', [$r, $p])],
                'top' => [route('pembayaran.update.confirmation_top_ok', [$r, $p]), route('pembayaran.update.confirmation_top_no', [$r, $p])],
            ]);
        $this->login();
        $this->putJson("$bayar/$p/konfirmasi", $top)->assertForbidden();
        $this->putJson("$bayar/$p/konfirmasi", $admin)->assertOk();
        $this->login('Direktur Utama');
        $this->putJson("$bayar/$p/konfirmasi", $top)->assertOk();
        $this->login();
        $this->getJson("$api/delivery/antrian")->assertOk()->assertJsonPath('data.items.0.id', $p);
        $truk = ['tanggal' => $date, 'no_pol' => 'BE 1234', 'supir' => ['Budi', 'Andi'], 'items' => [$item]];
        $kirim = $this->postJson("$api/delivery/antrian/$p", $truk)->assertCreated()->json('data.id');
        $this->postJson("$api/delivery/antrian/$p", $truk)->assertUnprocessable();
        $d = "$api/delivery/$kirim";
        $lo = $this->getJson($d)->assertOk()->assertJsonCount(2, 'data.supir')->assertJsonPath('data.items.0.diunggah', false)->json('data.items.0.id');
        $this->putJson("$d/konfirmasi", $admin)->assertConflict();
        $this->postJson("$d/lo", ['file_lo_id' => $lo, 'no_faktur' => 'F01', 'no_lo' => 'LO01', 'gambar' => UploadedFile::fake()->image('lo.jpg')])->assertCreated();
        $this->periksaKewenangan("$d/konfirmasi", $d, ['admin' => 'data.boleh_admin', 'top' => 'data.boleh_top'],
            route('pengiriman.show', $kirim), 'pengiriman', $kirim, [
                'admin' => [route('pengiriman.admin_top', $kirim), route('pengiriman.admin_down', $kirim)],
                'top' => [route('pengiriman.top_top', $kirim), route('pengiriman.top_down', $kirim)],
            ]);
        $this->login();
        $this->putJson("$d/konfirmasi", $admin)->assertOk();
        $this->putJson("$d/selesai")->assertConflict();
        $this->login('Komisaris');
        $this->putJson("$d/konfirmasi", $top)->assertOk();
        $this->putJson("$d/selesai")->assertOk();
        $this->assertDatabaseCount('file_lo', 1);

        $wajib = Komponen::create(['nama_validasi' => 'Segel', 'urutan' => 1, 'wajib' => true])->getKey();
        $v = '/api/v1/persediaan/validasi-penerimaan';
        $terima = '/api/v1/persediaan/penerimaan/lo';
        $this->getJson("$terima/$lo")->assertUnprocessable();
        $this->login(Peran::OPERATOR, ['persediaan/validasi-penerimaan' => 'Lihat']);
        $this->getJson("$v?pengiriman=$kirim")->assertOk()->assertJsonPath('data.items.0.lengkap', false);
        $this->postJson("$v/$lo/$wajib")->assertForbidden();
        $this->login(Peran::OPERATOR, ['persediaan/validasi-penerimaan' => 'Kelola']);
        $this->postJson("$v/$lo/$wajib", ['catatan' => 'Utuh'])->assertUnprocessable();
        $foto = $this->postJson("$v/$lo/$wajib", ['catatan' => 'Utuh', 'foto' => UploadedFile::fake()->image('segel.jpg')])
            ->assertOk()->assertJsonPath('data.lengkap', true)->json('data.komponen.0.foto');
        $this->getJson("$v/$lo/foto/$foto")->assertOk();
        $this->postJson("$v/$lo/$wajib", ['catatan' => 'Kondisi baik'])->assertOk()
            ->assertJsonPath('data.komponen.0.catatan', 'Kondisi baik')
            ->assertJsonPath('data.komponen.0.foto', $foto);
        $lain = FileLo::findOrFail($lo)->replicate();
        $lain->no_lo = 'LO02';
        $lain->save();
        $this->getJson("$v/{$lain->getKey()}/foto/$foto")->assertNotFound();
        $this->getJson("$v/{$lain->getKey()}")->assertJsonPath('data.lengkap', false);
        $this->getJson("$terima/$lo")->assertForbidden();
        $this->login(Peran::OPERATOR, ['persediaan/penerimaan' => 'Kelola']);
        $this->getJson("$v/$lo/foto/$foto")->assertForbidden();
        $this->getJson("$terima/$lo")->assertOk();
        DB::table('dombak')->insert(['dombak_id' => $id, 'spbu_id' => $id, 'nama_dombak' => 'Tangki 1', 'is_aktif' => true]);
        $this->postJson("$terima/$lo", ['tanggal' => $date, 'jam_kerja_id' => $id,
            'alokasi' => [['dombak_id' => $id, 'jumlah' => 4000, 'tinggi_sebelum' => 10, 'tinggi_sesudah' => 20]]])
            ->assertUnprocessable()->assertJsonPath('message', 'Total alokasi liter harus sama dengan jumlah pada LO.');
        $this->getJson($terima)->assertOk()->assertJsonPath('data.meta.total', 1);
    }
}
