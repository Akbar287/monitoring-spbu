<?php

namespace App\Http\Middleware;

use App\Support\Akses;
use App\Support\ApiResponse;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Batasi route ke jabatan yang berhak membuka seluruh menu
 * (lihat App\Support\Akses::JABATAN_PENUH).
 *
 * Berlaku sebelum matriks diaktifkan. Setelah aktivasi, middleware
 * PermissionMenu memeriksa hak per layanan untuk setiap permintaan.
 */
class EnsureAksesPenuh
{
    public function handle(Request $request, Closure $next): Response
    {
        // Saat matriks aktif, izin spesifik rute sudah diuji oleh PermissionMenu.
        if ($request->attributes->has('permission.menu')) {
            return $next($request);
        }

        $member = $request->user()?->member()?->first();

        if (! Akses::penuh($member)) {
            $jabatan = optional($member?->jabatan()->first())->nama_jabatan;

            return ApiResponse::fail(
                'Menu ini hanya tersedia untuk jabatan dengan akses penuh.',
                403,
                ['jabatan_anda' => $jabatan]
            );
        }

        return $next($request);
    }
}
