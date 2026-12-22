<?php

namespace App\Support;

use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Pool;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use InvalidArgumentException;

class AtgTankReadings
{
    private const TIMEZONE = 'Asia/Jakarta';

    private const METRICS = ['level_mm', 'temp_c', 'volume_l', 'tc_volume_l', 'water'];

    public function request(?PendingRequest $request = null): PendingRequest
    {
        if (! config('atg.base_url')) {
            throw new ConnectionException('ATG_URL belum dikonfigurasi.');
        }

        return ($request ?? Http::acceptJson())
            ->acceptJson()
            ->baseUrl(rtrim(config('atg.base_url'), '/'))
            ->withoutRedirecting()
            ->connectTimeout(3)
            ->timeout(8);
    }

    public function sync(bool $full = false): int
    {
        try {
            $payload = $this->payload($this->request()->get('inventory'));
        } catch (ConnectionException) {
            return 503;
        }

        if ($payload === null) {
            return 502;
        }

        $latest = collect($payload)->map(fn ($row) => $this->normalize($row))->filter();
        if ($payload !== [] && $latest->isEmpty()) {
            return 502;
        }

        $pending = $latest->reject(fn (array $row) => ! $full && $this->readings()
            ->where($this->identity($row))->where('history_synced', true)->exists())->groupBy('tank');

        if ($pending->isEmpty()) {
            return 200;
        }

        try {
            $responses = Http::pool(function (Pool $pool) use ($pending) {
                foreach ($pending->keys() as $tank) {
                    $this->request($pool->as((string) $tank))->get('inventory/history', ['tank' => $tank, 'limit' => 5000]);
                }
            });
        } catch (ConnectionException) {
            $responses = [];
        }

        $complete = true;
        foreach ($pending as $tank => $snapshots) {
            $sites = $snapshots->pluck('site')->all();
            $history = collect($this->payload($responses[$tank] ?? null) ?? [])
                ->map(fn ($row) => $this->normalize($row))
                ->filter(fn ($row) => $row !== null && $row['tank'] === $tank && in_array($row['site'], $sites, true));
            $observed = $history->groupBy('site')->map(fn ($rows) => $rows->pluck('measured_at')->flip());

            // Simpan pembacaan terbaru meski riwayat belum lengkap. Tandai sinkron hanya
            // bila riwayat mencakup pembacaan itu, supaya sinkronisasi berikutnya mencoba lagi.
            $synced = DB::transaction(function () use ($snapshots, $history, $observed) {
                foreach ($snapshots->concat($history)->chunk(500) as $batch) {
                    $this->readings()->insertOrIgnore($batch->all());
                }

                $synced = 0;
                foreach ($snapshots as $row) {
                    if ($observed->get($row['site'])?->has($row['measured_at'])) {
                        $this->readings()->where($this->identity($row))->update(['history_synced' => true]);
                        $synced++;
                    }
                }

                return $synced === $snapshots->count();
            }, 3);
            $complete = $complete && $synced;
        }

        return $complete ? 200 : 502;
    }

    public function latest(): array
    {
        $ranked = $this->readings()
            ->whereIn('tank', array_keys(config('atg.tanks')))
            ->select('*')
            ->selectRaw('row_number() over (partition by tank order by measured_at desc, id desc) as reading_rank');

        return DB::query()->fromSub($ranked, 'ranked_readings')->where('reading_rank', 1)->orderBy('tank')
            ->get()->map($this->serialize(...))->all();
    }

    public function history(int $tank, ?int $limit = null): array
    {
        $site = $this->readings()->select('site')->where('tank', $tank)->latest('measured_at')->latest('id')->limit(1);

        $query = $this->readings()->where('tank', $tank)->where('site', $site);
        $rows = $limit === null
            ? $query->orderBy('measured_at')->get()
            : $query->orderByDesc('measured_at')->limit($limit)->get()->reverse()->values();

        return $rows->map($this->serialize(...))->all();
    }

    private function readings(): Builder
    {
        return DB::table('atg_tank_readings');
    }

    private function payload(mixed $response): ?array
    {
        if (! $response instanceof Response || ! $response->successful()) {
            return null;
        }

        $data = $response->object();

        return is_array($data) ? $data : null;
    }

    private function identity(array $row): array
    {
        return Arr::only($row, ['site', 'tank', 'measured_at']);
    }

    private function normalize(mixed $row): ?array
    {
        $site = $row->site ?? null;
        $tank = filter_var($row->tank ?? null, FILTER_VALIDATE_INT);
        $time = $row->ts ?? null;

        if (! is_string($site) || trim($site) === '' || strlen($site) > 80 || ! isset(config('atg.tanks')[$tank])
            || ! is_string($time) || ! preg_match('/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:?\d{2})?$/D', $time)) {
            return null;
        }

        try {
            $wib = CarbonImmutable::parse($time, self::TIMEZONE)->setTimezone(self::TIMEZONE);
        } catch (InvalidArgumentException) {
            return null;
        }

        $reading = [
            'site' => trim($site),
            'tank' => $tank,
            'source_id' => filter_var($row->id ?? null, FILTER_VALIDATE_INT, FILTER_NULL_ON_FAILURE),
            'product' => filter_var($row->product ?? null, FILTER_VALIDATE_INT, FILTER_NULL_ON_FAILURE),
            'measured_at' => $wib->format('Y-m-d H:i:s.u'),
        ];

        foreach (self::METRICS as $metric) {
            $value = $row->{$metric} ?? null;
            $reading[$metric] = is_numeric($value) && abs((float) $value) <= 999999999999 ? $value : null;
        }

        return $reading;
    }

    private function serialize(object $row): array
    {
        $reading = [
            'id' => $row->source_id ?? $row->id,
            'site' => $row->site,
            'tank' => (int) $row->tank,
            'product' => $row->product === null ? null : (int) $row->product,
            'ts' => CarbonImmutable::parse($row->measured_at, self::TIMEZONE)->format('Y-m-d\TH:i:s.uP'),
        ];

        foreach (self::METRICS as $metric) {
            $reading[$metric] = $row->{$metric} === null ? null : (float) $row->{$metric};
        }

        return $reading;
    }
}
