<?php

namespace Tests\Feature;

use App\Http\Middleware\PastikanSetupSelesai;
use App\Models\DetailRencanaPembelian;
use App\Models\Jabatan;
use App\Models\KitirProduk;
use App\Models\Level;
use App\Models\Member;
use App\Models\Ms2;
use App\Models\PajakPembelian;
use App\Models\Pembayaran;
use App\Models\Pengiriman;
use App\Models\Produk;
use App\Models\RencanaPembelian;
use App\Models\StatusPurchase;
use App\Models\UserLogin;
use App\Support\MenuAccess;
use App\Support\Peran;
use App\Support\Procurement\ProsesPengiriman;
use Illuminate\Routing\Middleware\ThrottleRequests;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Tests\TestCase;

class PilihanProdukTest extends TestCase
{
    private string $id;

    private RencanaPembelian $rencana;

    private array $detail = [];

    protected function setUp(): void
    {
        parent::setUp();
        config(['database.default' => 'sqlite', 'database.connections.sqlite.database' => ':memory:', 'database.connections.sqlite.url' => null]);
        DB::purge('sqlite');
        Schema::disableForeignKeyConstraints();
        foreach (['spbu', 'ktp', 'member', 'jam_kerja', 'produk', 'stok_inventory', 'kitir', 'kitir_produk', 'status_purchase', 'rencana_pembelian',
            'detail_rencana_pembelian', 'pajak_pembelian_lib', 'pajak_pembelian', 'ms2', 'detail_rencana_pembelian_ms2',
            'pembayaran', 'file_pembayaran', 'pengiriman', 'supir', 'detail_rencana_pembelian_file_lo', 'file_lo'] as $nama) {
            (require glob(database_path('migrations/*_create_'.$nama.'_table.php'))[0])->up();
        }
        (require glob(database_path('migrations/*_add_metode_posting_pajak_*.php'))[0])->up();
        (require glob(database_path('migrations/*_add_is_lanjut_bayar_*.php'))[0])->up();
        Event::fake(['eloquent.created: '.PajakPembelian::class, 'eloquent.updated: '.PajakPembelian::class, 'eloquent.updated: '.Pembayaran::class]);
        $this->withoutMiddleware(PastikanSetupSelesai::class);

        $this->id = (string) Str::uuid();
        DB::table('spbu')->insert(['spbu_id' => $this->id, 'nama_spbu' => 'SPBU 123', 'nomor_spbu' => '123', 'tanggal_pendirian' => '2020-01-01',
            'luas_lahan' => 100, 'satuan_luas' => 'm', 'alamat' => 'Test']);
        DB::table('pajak_pembelian_lib')->insert(['pajak_pembelian_lib_id' => $this->id, 'ppn' => 11, 'pph' => 0.25, 'ppbkb' => 5, 'is_aktif' => true]);
        foreach (['Rencana', 'MS2', 'Pembayaran', 'Pengiriman'] as $nama) {
            StatusPurchase::create(['nama_status' => $nama, 'is_aktif' => true, 'deskripsi' => $nama]);
        }
        $this->rencana = RencanaPembelian::create(['status_purchase_id' => $this->statusId('Pembayaran'), 'kode_pembelian' => 'A-01', 'spbu_id' => $this->id,
            'member_id' => $this->id, 'is_confirmation' => true, 'is_denied' => false, 'grand_total' => 200000000, 'tanggal_pembelian' => '2026-12-24']);
        DB::table('member')->insert(['member_id' => $this->id, 'ktp_id' => (string) Str::uuid(), 'status_member_id' => (string) Str::uuid(),
            'email' => 'uji@example.test', 'avatar' => 'default.png']);
        DB::table('kitir')->insert(['kitir_id' => $this->id, 'member_id' => $this->id, 'tanggal' => '2026-12-24', 'total' => 8000]);
        foreach (['Pertalite' => [8000, 10000, true], 'Pertamax' => [8000, 15000, false]] as $nama => [$jumlah, $harga, $subsidi]) {
            $produk = Produk::create(['spbu_id' => $this->id, 'nama_produk' => $nama, 'singkatan' => 'P', 'is_subsidi' => $subsidi]);
            if ($subsidi) {
                DB::table('kitir_produk')->insert(['kitir_produk_id' => $this->id, 'kitir_id' => $this->id, 'produk_id' => $produk->getKey(),
                    'stok_lo' => 8000, 'stok_rencana' => 8000, 'stok_sisa' => 0]);
            }
            $this->detail[$nama] = $this->rencana->detail_rencana_pembelian()->create(['produk_id' => $produk->getKey(), 'kitir_produk_id' => $subsidi ? $this->id : null,
                'jumlah' => $jumlah, 'satuan_jumlah' => 'liter', 'rit' => 1, 'harga' => $harga, 'total_harga' => $jumlah * $harga, 'is_confirmation' => false, 'delivery' => false]);
        }
        $this->rencana->pajak_pembelian()->create(['pajak_pembelian_lib_id' => $this->id, 'net_price' => 200000000, 'ppn' => 22000000, 'ppbkb' => 10000000,
            'pph' => 500000, 'total_amount' => 232500000, 'metode_posting_pajak' => 'terpisah']);
        $ms2 = new Ms2(['member_id' => $this->id, 'tanggal' => '2026-12-24', 'is_done' => true]);
        $ms2->rencana_pembelian_id = $this->rencana->getKey();
        $ms2->save();
        $this->login('Administrasi');
    }

    private function statusId(string $nama): string
    {
        return StatusPurchase::where('nama_status', $nama)->value('status_purchase_id');
    }

    private function login(string $level): void
    {
        $jabatan = new Jabatan(['is_aktif' => true, 'nama_jabatan' => $level]);
        $jabatan->jabatan_id = (string) Str::uuid();
        $jabatan->setRelation('level', new Level(['nama_level' => $level, 'is_aktif' => true]));
        $user = new UserLogin(['member_id' => $this->id]);
        $user->user_login_id = (string) Str::uuid();
        $this->actingAs($user->setRelation('member', (new Member)->setRelation('ktp', null)->setRelation('jabatan', new Collection([$jabatan]))));
        $this->app->instance(MenuAccess::class, new MenuAccess);
    }

    private function centang(string $nama, bool $lanjut)
    {
        return $this->put(route('pembayaran.produk', [$this->rencana, $this->detail[$nama]]), ['lanjut' => $lanjut]);
    }

    private function halaman(): array
    {
        return $this->get(route('pembayaran.show', $this->rencana))->assertOk()->viewData('page')['props'];
    }

    private function bayar(array $isi = []): Pembayaran
    {
        return Ms2::first()->pembayaran()->create($isi + ['member_id' => $this->id, 'tanggal' => '2026-12-24', 'no_cek_bg' => 'A1', 'no_rekening' => '1',
            'nama_rekening' => 'Uji', 'total_setoran' => 100, 'is_confirmation_admin' => false, 'is_confirmation_top' => false]);
    }

    private function assertTagihan(float $net, float $ppn, float $ppbkb, float $pph, float $total): void
    {
        $this->assertEquals($net, $this->rencana->fresh()->grand_total);
        $pajak = $this->rencana->pajak_pembelian()->sole();
        $this->assertEqualsWithDelta([$net, $ppn, $ppbkb, $pph, $total],
            [$pajak->net_price, $pajak->ppn, $pajak->ppbkb, $pajak->pph, $pajak->total_amount], 0.001);
        $this->assertSame('terpisah', $pajak->metode_posting_pajak);
    }

    public function test_ubah_harga_detail_pembelian_tersimpan_tanpa_mengubah_rit(): void
    {
        StatusPurchase::create(['nama_status' => 'Pembelian', 'is_aktif' => true, 'deskripsi' => 'Pembelian']);
        $this->rencana->update(['status_purchase_id' => $this->statusId('Pembelian')]);
        $detail = $this->detail['Pertamax'];
        $url = route('pembelian.detail.update', [$this->rencana, $detail]);

        // Form web hanya mengirim harga.
        $this->put($url, ['harga' => '9876.54321'])->assertSessionHasNoErrors()
            ->assertRedirect(route('pembelian.detail.show', [$this->rencana, $detail]));
        $detail->refresh();
        $this->assertEqualsWithDelta([1, 9876.54321, 79012345.68], [$detail->rit, $detail->harga, $detail->total_harga], 0.000001);
        $this->assertTagihan(159012345.68, 17491358.0248, 7950617.284, 397530.8642, 184851851.853);

        $this->put($url, ['harga' => ''])->assertSessionHasErrors('harga');
        $this->assertEqualsWithDelta(9876.54321, $detail->fresh()->harga, 0.000001);
    }

    public function test_centang_menghitung_ulang_tagihan_dan_melepas_kitir(): void
    {
        $props = $this->halaman();
        $this->assertSame([true, true], array_column(array_column($props['tables'][0]['rows'], 0), 'checked'));
        $this->assertFalse($props['tables'][0]['rows'][0][0]['disabled']);

        $this->centang('Pertalite', false)->assertRedirect(route('pembayaran.show', $this->rencana))->assertSessionHasNoErrors();
        $this->assertTagihan(120000000, 13200000, 6000000, 300000, 139500000);
        $this->assertEquals([0, 8000], [KitirProduk::first()->stok_rencana, KitirProduk::first()->stok_sisa]);
        $props = $this->halaman();
        $this->assertContains(['label' => 'Total Amount (Gross Price)', 'value' => 'Rp 139,500,000.000000'], $props['fields']);
        $this->assertSame(['Dibatalkan', 'Lanjut'], collect($props['tables'][0]['rows'])->sortBy(1)->pluck(2)->values()->all());

        // Produk terakhir tidak boleh ikut dibatalkan.
        $this->centang('Pertamax', false)->assertSessionHasErrors('produk');
        $this->assertTrue($this->detail['Pertamax']->fresh()->is_lanjut_bayar);

        $this->centang('Pertalite', true)->assertSessionHasNoErrors();
        $this->assertTagihan(200000000, 22000000, 10000000, 500000, 232500000);
        $this->assertEquals([8000, 0], [KitirProduk::first()->stok_rencana, KitirProduk::first()->stok_sisa]);
    }

    public function test_kitir_yang_sudah_dipakai_rencana_lain_menolak_centang_ulang(): void
    {
        $this->centang('Pertalite', false)->assertSessionHasNoErrors();
        $this->detail['Pertalite']->replicate()->fill(['rencana_pembelian_id' => (string) Str::uuid(), 'jumlah' => 1000, 'is_lanjut_bayar' => true])->save();
        $this->centang('Pertalite', true)->assertSessionHasErrors('produk');
        $this->assertFalse($this->detail['Pertalite']->fresh()->is_lanjut_bayar);
        $this->assertEquals(120000000, $this->rencana->fresh()->grand_total);
    }

    public function test_pilihan_terkunci_setelah_konfirmasi_atau_di_luar_tahap_pembayaran(): void
    {
        foreach (['is_confirmation_admin', 'is_confirmation_top'] as $kolom) {
            $bayar = $this->bayar([$kolom => true]);
            $this->centang('Pertalite', false)->assertSessionHasErrors('produk');
            $this->assertTrue($this->halaman()['tables'][0]['rows'][0][0]['disabled']);
            $bayar->delete();
        }
        foreach (['MS2', 'Pengiriman'] as $status) {
            $this->rencana->update(['status_purchase_id' => $this->statusId($status)]);
            $this->centang('Pertalite', false)->assertSessionHasErrors('produk');
        }
        $this->assertTrue($this->detail['Pertalite']->fresh()->is_lanjut_bayar);
    }

    public function test_hanya_pengelola_yang_bisa_mengubah(): void
    {
        foreach (['Super Admin', 'Komisaris', 'Direktur Utama', 'Direktur', Peran::MANAJER, 'Supervisor', 'Administrasi', 'Operator', 'Keamanan'] as $level) {
            $this->login($level);
            $boleh = in_array($level, Peran::PENGELOLA, true);
            $this->assertSame(! $boleh, $this->halaman()['tables'][0]['rows'][0][0]['disabled'], $level);
            $this->assertSame($boleh ? 302 : 403, $this->centang('Pertalite', false)->getStatusCode(), $level);
            $this->assertSame(! $boleh, $this->detail['Pertalite']->fresh()->is_lanjut_bayar, $level);
            DetailRencanaPembelian::query()->update(['is_lanjut_bayar' => true]);
        }

        // Produk dari pembelian lain tidak bisa diubah lewat dokumen ini.
        $this->login('Administrasi');
        $this->detail['Pertalite']->update(['rencana_pembelian_id' => (string) Str::uuid()]);
        $this->centang('Pertalite', false)->assertNotFound();
    }

    public function test_hanya_produk_lanjut_yang_masuk_pengiriman(): void
    {
        $this->centang('Pertalite', false);
        $bayar = $this->bayar(['is_confirmation_admin' => true, 'is_confirmation_top' => true, 'total_setoran' => 139500000]);
        $this->assertSame([$this->detail['Pertamax']->getKey()], ProsesPengiriman::unassigned($this->rencana)->pluck('detail_rencana_pembelian_id')->all());
        $rows = $this->get(route('pengiriman.antrian'))->assertOk()->viewData('page')['props']['tables'][0]['rows'];
        $this->assertSame(1, $rows[0][3]);

        // Muatan yang dibatalkan ditolak walaupun dikirim langsung.
        $isi = ['tanggal' => '2026-12-24', 'no_pol' => 'BE 1'];
        $this->post(route('pengiriman.store', $bayar), $isi + ['items' => [$this->detail['Pertalite']->getKey()]])->assertSessionHasErrors('items');
        $this->post(route('pengiriman.store', $bayar), $isi + ['items' => [$this->detail['Pertamax']->getKey()]])->assertSessionHasNoErrors();
        $this->assertDatabaseCount('file_lo', 1);
        // Sisa satu-satunya dibatalkan, jadi antrean kosong.
        $this->assertSame([], $this->get(route('pengiriman.antrian'))->viewData('page')['props']['tables'][0]['rows']);
    }

    public function test_peringatan_bila_pembayaran_melebihi_tagihan_baru(): void
    {
        $this->bayar(['total_setoran' => 232500000]);
        $this->assertNull($this->halaman()['notice']);
        $this->centang('Pertalite', false)->assertSessionHasNoErrors();
        $this->assertStringContainsString('melebihi tagihan', $this->halaman()['notice']['text']);
    }

    public function test_produk_batal_tetap_batal_saat_rencana_disetujui_ulang(): void
    {
        $this->centang('Pertalite', false);
        $this->put(route('pembayaran.ditolak', $this->rencana))->assertSessionHasNoErrors();
        $this->put(route('perencanaan.konfirmasi.update', $this->rencana), ['jenis' => 'true'])->assertSessionHasNoErrors();
        $this->assertSame('MS2', $this->rencana->fresh()->status_purchase->nama_status);
        $this->assertTagihan(120000000, 13200000, 6000000, 300000, 139500000);
        $fields = $this->get(route('ms2.kode', Ms2::first()))->assertOk()->viewData('page')['props']['fields'];
        $this->assertSame(['shift_'.$this->detail['Pertamax']->getKey()], array_column($fields, 'name'));
    }

    public function test_pengiriman_menyimpan_beberapa_supir(): void
    {
        $bayar = $this->bayar(['is_confirmation_admin' => true, 'is_confirmation_top' => true]);
        $fields = collect($this->get(route('pengiriman.create', $bayar))->assertOk()->viewData('page')['props']['fields'])->keyBy('name');
        $this->assertSame(['col-md-6', 'col-md-6', 'list'], [$fields['no_pol']['col'], $fields['supir']['col'], $fields['supir']['type']]);

        $isi = ['tanggal' => '2026-12-24', 'no_pol' => 'BE 1', 'items' => [$this->detail['Pertalite']->getKey()]];
        $this->post(route('pengiriman.store', $bayar), $isi + ['supir' => ['Budi', str_repeat('a', 256)]])->assertSessionHasErrors('supir.1');
        $this->assertDatabaseCount('pengiriman', 0);

        // Baris kosong dan nama ganda diabaikan.
        $this->post(route('pengiriman.store', $bayar), $isi + ['supir' => [' Budi ', '', 'Andi', 'budi']])->assertSessionHasNoErrors();
        $kirim = Pengiriman::sole();
        $this->assertEqualsCanonicalizing(['Budi', 'Andi'], $kirim->supir()->pluck('nama_supir')->all());
        $detail = collect($this->get(route('pengiriman.show', $kirim))->assertOk()->viewData('page')['props']['fields'])->pluck('value', 'label');
        $this->assertStringContainsString('Budi', $detail['Nama Supir']);
        $this->assertStringContainsString('Andi', $detail['Nama Supir']);

        // Tanpa supir tetap bisa disimpan (aplikasi mobile versi lama).
        $this->post(route('pengiriman.store', $bayar), ['items' => [$this->detail['Pertamax']->getKey()], 'supir' => ['']] + $isi)->assertSessionHasNoErrors();
        $this->assertDatabaseCount('pengiriman', 2);
        $this->assertDatabaseCount('supir', 2);
    }

    public function test_shift_ms2_bawaan_shift_3_dan_bisa_diubah(): void
    {
        $jam = [];
        foreach ([1, 2, 3] as $urutan) {
            DB::table('jam_kerja')->insert(['jam_kerja_id' => $jam[$urutan] = (string) Str::uuid(), 'spbu_id' => $this->id, 'nama_jam_kerja' => 'Shift '.$urutan, 'urutan' => $urutan,
                'batas_awal_in' => '06:00', 'batas_akhir_in' => '07:00', 'jam_datang_in' => '06:30', 'jam_pulang_out' => '14:00',
                'akhir_out' => '14:30', 'jam_istirahat' => '12:00', 'masuk_istirahat' => '13:00', 'batas_telat' => '06:45']);
        }
        foreach ($this->detail as $detail) {
            $detail->produk->stok_inventory()->create(['stok' => 1200]);
        }
        $ms2 = Ms2::first();
        $ms2->update(['is_done' => false]);
        $this->rencana->update(['status_purchase_id' => $this->statusId('MS2')]);
        $key = fn (string $nama) => 'shift_'.$this->detail[$nama]->getKey();
        $nilai = fn () => collect($this->get(route('ms2.kode', $ms2))->assertOk()->viewData('page')['props']['fields'])->pluck('value', 'name')->all();

        $this->assertEquals([$key('Pertalite') => $jam[3], $key('Pertamax') => $jam[3]], $nilai());
        $this->put(route('ms2.kode.update', $ms2), [$key('Pertalite') => $jam[1], $key('Pertamax') => $jam[3]])->assertSessionHasNoErrors();
        $this->assertStringContainsString('-0-1:8', $ms2->fresh()->kode_sms);
        $this->assertStringContainsString('-0-3:8', $ms2->fresh()->kode_sms);
        // Pilihan pengguna yang tersimpan tidak kembali ke bawaan.
        $this->assertEquals([$key('Pertalite') => $jam[1], $key('Pertamax') => $jam[3]], $nilai());

        // SPBU tanpa shift 3: pengguna memilih sendiri.
        $ms2->detail_rencana_pembelian_ms2()->delete();
        DB::table('jam_kerja')->where('urutan', 3)->delete();
        $this->assertSame([null, null], array_values($nilai()));
    }

    public function test_posting_pajak_tersimpan_di_tahap_pembelian(): void
    {
        StatusPurchase::create(['nama_status' => 'Pembelian', 'is_aktif' => true, 'deskripsi' => 'Pembelian']);
        $this->rencana->update(['status_purchase_id' => $this->statusId('Pembelian')]);
        $isi = ['net_price' => '200,000,000', 'ppn' => '21,000,000.500000', 'ppbkb' => '10,000,000', 'pph' => '500,000', 'total_amount' => '1'];
        $url = route('pembelian.detail.update_pajak', $this->rencana);
        $form = fn () => $this->get(route('pembelian.detail.edit_pajak', $this->rencana))->assertOk()->viewData('page')['props']['values']['metode_posting_pajak'];
        $this->assertSame('terpisah', $form());
        foreach (['hpp', 'terpisah'] as $metode) {
            $this->put($url, $isi + ['metode_posting_pajak' => $metode])->assertSessionHasNoErrors();
            $pajak = $this->rencana->pajak_pembelian()->sole();
            $this->assertSame([$metode, $metode], [$pajak->metode_posting_pajak, $form()]);
            $this->assertEqualsWithDelta(231500000.5, $pajak->total_amount, 0.001);
        }
        $this->put($url, $isi + ['metode_posting_pajak' => 'lain'])->assertSessionHasErrors('metode_posting_pajak');
    }

    private function ubahPajak(array $isi)
    {
        return $this->put(route('pembayaran.pajak_update', $this->rencana), $isi + ['net_price' => '200,000,000.000000', 'ppn' => '22,000,000.000000',
            'ppbkb' => '10,000,000.000000', 'pph' => '500,000.000000', 'total_amount' => '1', 'metode_posting_pajak' => 'terpisah']);
    }

    public function test_tombol_pajak_menyimpan_total_setelah_pajak(): void
    {
        $this->ubahPajak(['ppn' => '21,999,000.500000'])->assertSessionHasNoErrors();
        $this->assertTagihan(200000000, 21999000.5, 10000000, 500000, 232499000.5);
        $this->ubahPajak(['ppn' => 'abc'])->assertSessionHasErrors('ppn');

        // Belum punya baris pajak: dibuat dengan tarif aktif.
        $this->rencana->pajak_pembelian()->delete();
        $this->ubahPajak([])->assertSessionHasNoErrors();
        $this->assertTagihan(200000000, 22000000, 10000000, 500000, 232500000);
        $this->assertSame($this->id, $this->rencana->pajak_pembelian()->sole()->pajak_pembelian_lib_id);
    }

    public function test_koreksi_pajak_manual_disesuaikan_sebanding(): void
    {
        $this->ubahPajak(['ppn' => '21,000,000'])->assertSessionHasNoErrors();
        $this->centang('Pertalite', false)->assertSessionHasNoErrors();
        // PPN manual 21 juta x 120/200; komponen lain tetap dari tarif.
        $this->assertTagihan(120000000, 12600000, 6000000, 300000, 138900000);
        $this->centang('Pertalite', true)->assertSessionHasNoErrors();
        $this->assertTagihan(200000000, 21000000, 10000000, 500000, 231500000);

        // Net faktur yang berbeda dari jumlah harga produk juga dipertahankan sebanding.
        $this->rencana->pajak_pembelian()->sole()->update(['net_price' => 198000000, 'ppn' => 21780000, 'ppbkb' => 9900000, 'pph' => 495000, 'total_amount' => 230175000]);
        $this->centang('Pertalite', false)->assertSessionHasNoErrors();
        $pajak = $this->rencana->pajak_pembelian()->sole();
        $this->assertEqualsWithDelta([118800000, 13068000, 138105000], [$pajak->net_price, $pajak->ppn, $pajak->total_amount], 0.001);
    }

    private function siapkanSms(array $produk = ['Pertalite', 'Pertamax']): void
    {
        DB::table('jam_kerja')->insert(['jam_kerja_id' => $this->id, 'spbu_id' => $this->id, 'nama_jam_kerja' => 'Pagi', 'urutan' => 1,
            'batas_awal_in' => '06:00', 'batas_akhir_in' => '07:00', 'jam_datang_in' => '06:30', 'jam_pulang_out' => '14:00',
            'akhir_out' => '14:30', 'jam_istirahat' => '12:00', 'masuk_istirahat' => '13:00', 'batas_telat' => '06:45']);
        foreach ($this->detail as $nama => $detail) {
            $detail->produk->update(['singkatan' => $nama === 'Pertalite' ? 'PL' : 'PX']);
            $detail->produk->stok_inventory()->create(['stok' => 1200]);
            if (in_array($nama, $produk, true)) {
                Ms2::first()->detail_rencana_pembelian_ms2()->create(['detail_rencana_pembelian_id' => $detail->getKey(), 'jam_kerja_id' => $this->id, 'is_delivery' => false]);
            }
        }
        Ms2::first()->update(['kode_sms' => 'LAMA']);
    }

    public function test_kode_sms_ms2_mengikuti_produk_yang_lanjut(): void
    {
        $this->siapkanSms();
        $this->centang('Pertalite', false)->assertSessionHasNoErrors();
        $this->assertSame('Stok 123 PX1200-8-0-1:8', Ms2::first()->kode_sms);
        $this->assertContains(['label' => 'Kode SMS MS2', 'value' => 'Stok 123 PX1200-8-0-1:8'], $this->halaman()['fields']);
        $this->centang('Pertalite', true)->assertSessionHasNoErrors();
        $this->assertEqualsCanonicalizing(['PL1200-8-0-1:8', 'PX1200-8-0-1:8'], array_filter(explode(' ', Ms2::first()->kode_sms), fn ($b) => str_contains($b, '-')));

        // Kode tidak bisa disusun: seluruh perubahan dibatalkan dan alasannya tampil di halaman ini.
        $this->detail['Pertamax']->produk->update(['singkatan' => '']);
        $this->centang('Pertalite', false)->assertSessionHasErrors('produk');
        $this->assertTrue($this->detail['Pertalite']->fresh()->is_lanjut_bayar);
        $this->assertTagihan(200000000, 22000000, 10000000, 500000, 232500000);
    }

    public function test_produk_tanpa_shift_ms2_bisa_dibatalkan_tapi_tidak_dipilih_lagi(): void
    {
        $this->siapkanSms(['Pertamax']);
        $this->centang('Pertalite', false)->assertSessionHasNoErrors();
        $this->assertSame('Stok 123 PX1200-8-0-1:8', Ms2::first()->kode_sms);
        $this->centang('Pertalite', true)->assertSessionHasErrors('produk');
        $this->assertFalse($this->detail['Pertalite']->fresh()->is_lanjut_bayar);

        // Data impor tanpa shift sama sekali: kode lama dibiarkan, pembatalan tetap jalan.
        Ms2::first()->detail_rencana_pembelian_ms2()->delete();
        Ms2::first()->update(['kode_sms' => 'IMPOR']);
        DetailRencanaPembelian::query()->update(['is_lanjut_bayar' => true]);
        $this->centang('Pertalite', false)->assertSessionHasNoErrors();
        $this->assertSame('IMPOR', Ms2::first()->kode_sms);
    }

    public function test_api_mobile_memilih_produk(): void
    {
        $this->withoutMiddleware(ThrottleRequests::class);
        $this->siapkanSms();
        $izin = function (string $level, string $akses = 'Kelola') {
            $this->login($level);
            $jabatan = auth()->user()->member->jabatan->first()->getKey();
            $this->app->instance(MenuAccess::class, new MenuAccess([$jabatan => ['Mobile' => ['procurement/pembayaran' => $akses]]]));
        };
        $url = route('mobile.procurement.pembayaran.show', $this->rencana);
        $produk = fn (string $nama) => route('mobile.procurement.pembayaran.produk', [$this->rencana, $this->detail[$nama]]);

        foreach (['Operator', 'Komisaris'] as $level) {
            $izin($level);
            $this->getJson($url)->assertOk()->assertJsonPath('data.pilihan_produk.boleh', in_array($level, Peran::PENGELOLA, true));
        }
        $izin('Operator');
        $this->putJson($produk('Pertalite'), ['lanjut' => false])->assertForbidden();
        $izin('Administrasi', 'Lihat');
        $this->putJson($produk('Pertalite'), ['lanjut' => false])->assertForbidden();
        $this->assertTrue($this->detail['Pertalite']->fresh()->is_lanjut_bayar);

        $izin('Administrasi');
        $this->putJson($produk('Pertalite'), [])->assertUnprocessable();
        $data = $this->putJson($produk('Pertalite'), ['lanjut' => false])->assertOk()
            ->assertJsonPath('data.pajak.total_amount', '139500000.000000')
            ->assertJsonPath('data.rekap_pembayaran.tagihan', '139500000.000000')
            ->assertJsonPath('data.kode_sms', 'Stok 123 PX1200-8-0-1:8')
            ->assertJsonPath('data.pilihan_produk', ['boleh' => true, 'alasan' => null])->json('data');
        $this->assertSame([$this->detail['Pertalite']->getKey() => false, $this->detail['Pertamax']->getKey() => true],
            collect($data['detail'])->sortBy('produk')->pluck('is_lanjut_bayar', 'id')->all());
        $pesan = $this->putJson($produk('Pertamax'), ['lanjut' => false])->assertUnprocessable()->json('message');
        $this->assertStringContainsString('Minimal satu produk', $pesan);

        $this->bayar(['is_confirmation_admin' => true]);
        $this->assertStringContainsString('sudah dikonfirmasi', $this->getJson($url)->json('data.pilihan_produk.alasan'));
        $this->putJson($produk('Pertalite'), ['lanjut' => true])->assertUnprocessable();
    }
}
