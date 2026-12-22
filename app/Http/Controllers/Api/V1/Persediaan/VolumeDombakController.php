<?php

namespace App\Http\Controllers\Api\V1\Persediaan;

use App\Http\Controllers\Controller;
use App\Support\Akses;
use App\Support\ApiResponse;
use App\Support\AtgTankReadings;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class VolumeDombakController extends Controller
{
    public function __invoke(Request $request, AtgTankReadings $atg): JsonResponse
    {
        if (! $request->attributes->has('permission.menu') && ! Akses::volumeDombak($request->user()->member)) {
            return ApiResponse::fail('Anda tidak memiliki akses ke Volume Dombak.', 403);
        }

        $status = $atg->sync();
        $latest = collect($atg->latest())->keyBy('tank');
        if ($latest->isEmpty() && $status !== 200) {
            return ApiResponse::fail('ATG belum bisa disinkronkan dan belum ada data tersimpan.', $status);
        }

        $tanks = [];
        foreach (config('atg.tanks') as $tank => $config) {
            $tanks[] = [
                'tank' => $tank,
                'name' => $config['name'],
                'product' => $config['product'],
                'latest' => $latest->get($tank),
                'history' => $latest->has($tank) ? $atg->history($tank, 24) : [],
            ];
        }

        return ApiResponse::ok(['synced' => $status === 200, 'tanks' => $tanks])
            ->header('Cache-Control', 'no-store, private');
    }
}
