<?php

namespace App\Http\Controllers;

use App\Support\AtgTankReadings;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class VolumeDombakController extends Controller
{
    public function index(): Response
    {
        return Inertia::render('VolumeDombak/Index', [
            'tanks' => config('atg.tanks'),
            'inventoryMenuUrl' => route('menu.stok'),
            'dataUrls' => collect(['inventory', 'history', 'status', 'deliveries', 'alarms', 'syslog'])
                ->mapWithKeys(fn (string $source) => [$source => route('volume-dombak.data', $source)]),
        ]);
    }

    public function data(Request $request, string $source, AtgTankReadings $atg): JsonResponse
    {
        if ($source === 'history') {
            $query = $request->validate([
                'tank' => ['required', 'integer', Rule::in(array_keys(config('atg.tanks')))],
            ]);

            return $this->json($atg->history((int) $query['tank']));
        }

        if ($source === 'inventory') {
            $status = $atg->sync();
            $saved = $atg->latest();

            if ($saved === [] && $status !== 200) {
                return $this->failure($status);
            }

            return $this->json($saved)->header('X-ATG-Sync', $status === 200 ? 'synced' : 'incomplete');
        }

        try {
            $response = $atg->request()->get($source, $source === 'status' ? [] : ['limit' => 5000]);
        } catch (ConnectionException) {
            return $this->failure(503);
        }

        $data = $response->object();
        $valid = $source === 'status'
            ? is_object($data) && property_exists($data, 'last_heartbeat')
            : is_array($data);

        if (! $response->successful() || ! $valid) {
            return $this->failure(502);
        }

        return $this->json($data);
    }

    private function json(array|object $data): JsonResponse
    {
        return response()->json($data)->header('Cache-Control', 'no-store, private');
    }

    private function failure(int $status): JsonResponse
    {
        $message = $status === 503 ? 'ATG tidak dapat dihubungi.' : 'ATG tidak mengirim respons yang valid.';

        return response()->json(['message' => $message], $status);
    }
}
