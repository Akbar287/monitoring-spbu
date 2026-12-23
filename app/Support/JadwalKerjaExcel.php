<?php

namespace App\Support;

use App\Models\JamKerja;
use App\Models\Nozzle;
use App\Models\UserLogin;
use Illuminate\Support\Collection;

final class JadwalKerjaExcel
{
    public const HEADERS = ['Username', 'Jabatan', 'Tanggal', 'Jam Kerja', 'Nozzle'];
    public const MAX_ROWS = 5000;

    public static function maxKb(): int
    {
        return min(2048, Upload::maxKb());
    }

    public static function assignments(): Collection
    {
        return UserLogin::join('member', 'member.member_id', 'userlogin.member_id')
            ->join('jabatan_member', 'jabatan_member.member_id', 'member.member_id')
            ->join('jabatan', 'jabatan.jabatan_id', 'jabatan_member.jabatan_id')
            ->whereNull('member.deleted_at')->whereNull('jabatan.deleted_at')
            ->orderBy('username')->orderBy('nama_jabatan')
            ->get(['username', 'member.member_id', 'jabatan.jabatan_id', 'nama_jabatan']);
    }

    /** Username aktif yang belum bisa dijadwalkan karena belum memiliki jabatan. */
    public static function withoutRole(): Collection
    {
        return UserLogin::where('is_aktif', true)
            ->whereHas('member', fn ($member) => $member->whereDoesntHave('jabatan'))
            ->orderBy('username')->pluck('username');
    }

    public static function shifts(): Collection
    {
        return JamKerja::orderBy('nama_jam_kerja')->pluck('nama_jam_kerja', 'jam_kerja_id');
    }

    public static function nozzles(): Collection
    {
        return Nozzle::orderBy('nama_nozzle')->pluck('nama_nozzle', 'nozzle_id');
    }
}
