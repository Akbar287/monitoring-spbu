<?php

namespace Tests\Feature;

use App\Support\AlurStok;
use Illuminate\Support\Facades\DB;
use Tests\TestCase;

class AlurStokTest extends TestCase
{
    private int $nomor = 0;

    protected function setUp(): void
    {
        parent::setUp();
        config(['database.default' => 'sqlite', 'database.connections.sqlite.database' => ':memory:',
            'database.connections.sqlite.url' => null, 'database.connections.sqlite.foreign_key_constraints' => false]);
        DB::purge('sqlite');
        foreach (['ktp', 'member', 'produk', 'dombak', 'dispenser', 'nozzle', 'jam_kerja', 'stok_inventory', 'stok_inventory_dombak', 'type_dokumen_stok', 'dokumen_stok',
            'losses', 'stand_meter', 'stand_meter_dokumen_stok', 'dombak_transfer_dokumen_stok', 'pengiriman', 'file_lo', 'penerimaan'] as $tabel) {
            $kolom = [
                'ktp' => 'ktp_id,nama', 'member' => 'member_id,ktp_id', 'produk' => 'produk_id,nama_produk,is_aktif', 'dombak' => 'dombak_id,nama_dombak',
                'dispenser' => 'dispenser_id,nama_dispenser', 'nozzle' => 'nozzle_id,dispenser_id,nama_nozzle',
                'jam_kerja' => 'jam_kerja_id,nama_jam_kerja,urutan,jam_datang_in,jam_pulang_out', 'stok_inventory' => 'stok_inventory_id,produk_id,stok',
                'stok_inventory_dombak' => 'stok_inventory_dombak_id,stok_inventory_id,dombak_id,stok', 'type_dokumen_stok' => 'type_dokumen_stok_id,type_movement',
                'dokumen_stok' => 'dokumen_stok_id,member_id,dombak_id,jam_kerja_id,type_dokumen_stok_id,tanggal,waktu,stok_awal,stok_akhir,is_confirmation,created_at',
                'losses' => 'losses_id,dokumen_stok_id,simbol,jumlah', 'stand_meter' => 'stand_meter_id,nozzle_id,jam_kerja_id,dombak_id,tanggal,stand_meter_awal,stand_meter_akhir,is_confirmation',
                'stand_meter_dokumen_stok' => 'stand_meter_id,dokumen_stok_id', 'dombak_transfer_dokumen_stok' => 'dombak_transfer_id,dokumen_stok_id',
                'pengiriman' => 'pengiriman_id,no_do,no_pol', 'file_lo' => 'file_lo_id,pengiriman_id,no_lo,jumlah,satuan_jumlah', 'penerimaan' => 'penerimaan_id,file_lo_id,dokumen_stok_id',
            ][$tabel];
            DB::statement("CREATE TABLE $tabel ($kolom)");
        }
        DB::table('produk')->insert(['produk_id' => 'p', 'nama_produk' => 'Bio Solar', 'is_aktif' => 1]);
        DB::table('stok_inventory')->insert(['stok_inventory_id' => 'i', 'produk_id' => 'p', 'stok' => 0]);
        foreach (['A' => 10000, 'B' => 500] as $d => $stok) {
            DB::table('dombak')->insert(['dombak_id' => $d, 'nama_dombak' => 'DM-'.$d]);
            DB::table('stok_inventory_dombak')->insert(['stok_inventory_dombak_id' => $d, 'stok_inventory_id' => 'i', 'dombak_id' => $d, 'stok' => $stok]);
        }
        DB::table('dispenser')->insert(['dispenser_id' => 'x', 'nama_dispenser' => 'Disp-1']);
        foreach (['n1', 'n2'] as $n) {
            DB::table('nozzle')->insert(['nozzle_id' => $n, 'dispenser_id' => 'x', 'nama_nozzle' => strtoupper($n)]);
        }
        foreach ([[1, '06:00:00', '14:00:00'], [2, '14:00:00', '22:00:00'], [3, '22:00:00', '06:00:00']] as [$i, $a, $b]) {
            DB::table('jam_kerja')->insert(['jam_kerja_id' => $i, 'nama_jam_kerja' => 'Shift '.$i, 'urutan' => $i, 'jam_datang_in' => $a, 'jam_pulang_out' => $b]);
        }
        $this->dokumen('Stok Taking', 'A', 3, 5000, 5000, '2026-12-20', '06:00:00');
    }

    private function dokumen(string $tipe, string $dombak, int $shift, float $awal, float $akhir, string $tanggal = '2026-12-24', string $waktu = '10:00:00', bool $sah = true): string
    {
        DB::table('type_dokumen_stok')->updateOrInsert(['type_dokumen_stok_id' => $tipe], ['type_movement' => $tipe]);
        $id = 'd'.++$this->nomor;
        DB::table('dokumen_stok')->insert(['dokumen_stok_id' => $id, 'dombak_id' => $dombak, 'jam_kerja_id' => $shift, 'type_dokumen_stok_id' => $tipe, 'tanggal' => $tanggal,
            'waktu' => $waktu, 'stok_awal' => $awal, 'stok_akhir' => $akhir, 'is_confirmation' => $sah, 'created_at' => $tanggal.' 23:00:00']);

        return $id;
    }

    private function meter(string $nozzle, int $shift, float $awal, float $akhir): void
    {
        DB::table('stand_meter')->insert(['stand_meter_id' => 'm'.++$this->nomor, 'nozzle_id' => $nozzle, 'jam_kerja_id' => $shift, 'dombak_id' => 'A', 'tanggal' => '2026-12-24',
            'stand_meter_awal' => $awal, 'stand_meter_akhir' => $akhir, 'is_confirmation' => true]);
    }

    public function test_every_litre_flows_from_opening_to_closing_with_source_and_destination(): void
    {
        // Sengaja disimpan tidak berurutan: rantai saldo yang menentukan urutan.
        $terima = $this->dokumen('Good Receive Penerimaan', 'A', 2, 3900, 11900, waktu: '15:00:00');
        $this->dokumen('Stok Taking Good Receive Penerimaan', 'A', 2, 3900, 3900);
        $this->dokumen('Good Issue Sales', 'A', 1, 5000, 4300);
        $this->dokumen('Good Issue Sales', 'A', 1, 4300, 3900);
        $this->dokumen('Good Issue Tera', 'A', 1, 3900, 3880);
        $this->dokumen('Good Return Tera', 'A', 1, 3880, 3900);
        $this->dokumen('Good Transfer Send', 'A', 3, 11900, 11400, waktu: '23:00:00');
        $this->dokumen('Good Transfer Receive', 'B', 3, 0, 500, waktu: '23:00:00');
        $this->dokumen('Stok Taking', 'A', 3, 11400, 11390.5, waktu: '06:00:00');
        $this->meter('n1', 1, 100, 800);
        $this->meter('n2', 1, 50, 470);
        DB::table('pengiriman')->insert(['pengiriman_id' => 'g', 'no_do' => '77', 'no_pol' => 'B 1 X']);
        DB::table('file_lo')->insert(['file_lo_id' => 'f', 'pengiriman_id' => 'g', 'no_lo' => 'LO-9', 'jumlah' => 8000, 'satuan_jumlah' => 'L']);
        DB::table('penerimaan')->insert(['penerimaan_id' => 'r', 'file_lo_id' => 'f', 'dokumen_stok_id' => $terima]);

        $hasil = AlurStok::tanggal('2026-12-24');
        [$a, $b] = $hasil['produk'][0]['dombak'];
        $this->assertSame(['5000.000000', '11390.500000', '2026-12-20'], [$a['awal'], $a['akhir'], $a['asal_awal']]);
        $this->assertSame(['jual', 'jual', 'tera', 'tera', 'terima', 'transfer_keluar', 'ukur'], array_column($a['baris'], 'kelompok'));
        $this->assertSame('0.000000', $a['total']['celah']);
        $this->assertSame(['N1 · Disp-1', 'N2 · Disp-1'], [$a['baris'][0]['ke'], $a['baris'][1]['ke']]);
        $this->assertStringContainsString('20,00 L karena tera', $a['baris'][1]['rincian']);
        $this->assertSame('Lewat nozzle N2 20,00 L', $a['baris'][2]['rincian']);
        $this->assertSame('Mobil tangki B 1 X', $a['baris'][4]['dari']);
        $this->assertStringContainsString('LO LO-9 · DO 77', $a['baris'][4]['rincian']);
        $this->assertSame(['DM-B', 'DM-A'], [$a['baris'][5]['ke'], $b['baris'][0]['dari']]);
        $this->assertSame(['2026-12-25 06:00', '9.500000'], [$a['baris'][6]['waktu'], $a['baris'][6]['keluar']]);
        $this->assertSame('11890.500000', $hasil['produk'][0]['akhir']);
        $this->assertSame(['sistem'], array_column($hasil['catatan'], 'jenis'));
    }

    public function test_missing_litres_unconfirmed_documents_and_unposted_meters_are_reported(): void
    {
        $this->dokumen('Good Issue Sales', 'A', 1, 4800, 4700);
        $this->dokumen('Good Receive Penerimaan', 'A', 2, 4700, 5700, sah: false);
        $this->meter('n1', 2, 0, 60);
        $hasil = AlurStok::tanggal('2026-12-24');
        $a = $hasil['produk'][0]['dombak'][0];
        $this->assertSame(['celah', 'jual'], array_column($a['baris'], 'kelompok'));
        $this->assertSame(['200.000000', '4700.000000'], [$a['baris'][0]['keluar'], $a['akhir']]);
        $this->assertEqualsCanonicalizing(['celah', 'sistem', 'sistem', 'totalisator', 'menunggu'], [...array_column($hasil['catatan'], 'jenis'), ...($hasil['produk'][0]['dombak'][1]['stok_sistem'] ? [] : ['sistem'])]);
    }

    public function test_day_without_movement_carries_the_last_balance(): void
    {
        $a = AlurStok::tanggal('2026-12-24')['produk'][0]['dombak'][0];
        $this->assertSame(['5000.000000', '5000.000000', []], [$a['awal'], $a['akhir'], $a['baris']]);
    }

    public function test_page_opens_for_a_valid_date_and_rejects_an_invalid_one(): void
    {
        $this->withoutMiddleware();
        $this->withHeader('X-Inertia', 'true')->get('/stok/stok-summary/2026-12-24')->assertOk()
            ->assertJsonPath('component', 'StokSummary/Show')->assertJsonPath('props.alur.produk.0.akhir', '5000.000000');
        $this->get('/stok/stok-summary/2026-02-31')->assertNotFound();
        $this->get('/stok/stok-summary/create')->assertNotFound();
    }
}
