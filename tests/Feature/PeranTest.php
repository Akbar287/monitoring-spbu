<?php

namespace Tests\Feature;

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\Divisi;
use App\Models\Jabatan;
use App\Models\Level;
use App\Models\Member;
use App\Models\UserLogin;
use App\Support\Akses;
use App\Support\KualitasMinyakAkses;
use App\Support\Navigation;
use App\Support\Peran;
use Illuminate\Http\Request;
use Tests\TestCase;

class PeranTest extends TestCase
{
    private function pengguna(?string $nama): UserLogin
    {
        $member = (new Member)->setRelation('ktp', null);
        $jabatan = collect();
        if ($nama !== null) {
            $divisi = new Divisi(['nama_divisi' => in_array($nama, ['Direktur', 'Direktur Utama'], true)
                ? 'Top Manajemen' : 'Pelaksana Operasional']);
            $level = (new Level(['nama_level' => $nama]))->setRelation('divisi', $divisi);
            $jabatan->push((new Jabatan(['nama_jabatan' => $nama]))->setRelation('level', $level));
        }

        return (new UserLogin)->setRelation('member', $member->setRelation('jabatan', $jabatan));
    }

    public function test_menu_blade_dan_inertia_mengikuti_level(): void
    {
        foreach ([...Peran::MANAJEMEN, 'Operator', 'Keamanan', 'Kebersihan', 'Teknisi', null] as $nama) {
            $user = $this->pengguna($nama);
            $this->actingAs($user);
            $request = Request::create('/home');
            $request->setUserResolver(fn () => $user);
            $props = (new HandleInertiaRequests)->share($request);
            $html = view('layouts.app')->render();
            $this->assertSame($nama ?? 'Tanpa jabatan', $props['auth']['level']);
            $this->assertStringContainsString($props['auth']['level'], $html);
            foreach ($props['navigation'] as $item) {
                $this->assertStringContainsString('<span>'.e($item['label']).'</span>', $html);
            }
            $this->assertSame(Peran::pengelola(), str_contains($html, 'Master Data'));
            $this->assertSame(Peran::manajemen(), str_contains($html, 'Monitoring Stok'));
            $this->assertSame(Peran::manajemen() || $nama === 'Operator', str_contains($html, 'Volume Dombak'));
            $this->assertSame(Peran::manajemen() || $nama === 'Operator', str_contains($html, 'Validasi Penerimaan'));
        }
    }

    public function test_menu_operasional_dan_level_tanpa_penugasan(): void
    {
        foreach (['Super Admin', 'Administrasi', 'Supervisor', 'Manajer / Penanggung Jawab Operasional SPBU/ Pengawas'] as $level) {
            $this->assertContains('Master Data', array_column(Navigation::for($level), 'label'));
        }
        foreach (['Keamanan', 'Kebersihan', 'Teknisi'] as $level) {
            $this->assertSame(['Dashboard', 'Kehadiran'], array_column(Navigation::for($level), 'label'));
        }
        foreach ([null, 'Staff IT', 'Penanggung Jawab'] as $level) {
            $this->assertSame(['Dashboard'], array_column(Navigation::for($level), 'label'));
        }
        $operator = array_column(Navigation::for('Operator'), 'label');
        $this->assertContains('Kehadiran', $operator);
        $this->assertContains('Manajemen Persediaan', $operator);
        $this->assertNotContains('Financial', $operator);
        $this->assertNotContains('Konfigurasi', $operator);
    }

    public function test_persetujuan_khusus_tetap_terpisah_dari_akses_menu(): void
    {
        foreach (['Super Admin', 'Administrasi', Peran::MANAJER, 'Supervisor', 'Direktur', 'Operator', null] as $nama) {
            $user = $this->pengguna($nama);
            $this->actingAs($user);
            $this->assertSame($nama === 'Administrasi', Peran::administrasi());
            $this->assertSame(in_array($nama, ['Administrasi', Peran::MANAJER], true), KualitasMinyakAkses::menyetujui($user));
            $this->assertSame(in_array($nama, ['Super Admin', 'Administrasi', Peran::MANAJER, 'Direktur'], true), Akses::penuh($user->member));
        }
    }

    public function test_kewenangan_konfirmasi_admin_dan_top(): void
    {
        $admin = ['Administrasi', 'Direktur', 'Manajer / Penanggung Jawab Operasional SPBU/ Pengawas', 'Supervisor', 'Super Admin'];
        $top = ['Komisaris', 'Super Admin', 'Direktur Utama'];
        foreach ([...Peran::MANAJEMEN, 'Operator', 'Keamanan', 'Kebersihan', 'Teknisi', null] as $nama) {
            $this->actingAs($this->pengguna($nama));
            $this->assertSame(in_array($nama, $admin, true), Peran::konfirmasiAdmin(), "Admin: $nama");
            $this->assertSame(in_array($nama, $top, true), Peran::konfirmasiTop(), "Top: $nama");
        }

        // Rangkap jabatan: urutan jabatan tidak memengaruhi kewenangan.
        $rangkap = $this->pengguna('Operator');
        $rangkap->member->jabatan->push($this->pengguna('Komisaris')->member->jabatan->first());
        $this->actingAs($rangkap);
        $this->assertTrue(Peran::konfirmasiTop());
        $this->assertFalse(Peran::konfirmasiAdmin());
    }
}
