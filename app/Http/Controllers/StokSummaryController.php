<?php

namespace App\Http\Controllers;

use App\Models\DokumenStok;
use App\Support\AlurStok;
use Inertia\Inertia;
use Carbon\Carbon;
use Illuminate\Http\Request;

class StokSummaryController extends Controller
{
    public function index()
    {
        return Inertia::render('StokSummary/Index', [
            'title' => 'Stok Summary',
            'breadcrumbs' => [['label' => 'Manajemen Persediaan', 'url' => route('menu.stok')]],
            'showBase' => url('/stok/stok-summary'),
        ]);
    }

    /** Alur liter satu tanggal, dari saldo awal sampai saldo akhir tiap dombak. */
    public function show(string $date)
    {
        abort_unless(Carbon::hasFormat($date, 'Y-m-d') && Carbon::createFromFormat('!Y-m-d', $date)->format('Y-m-d') === $date, 404);
        $hari = Carbon::createFromFormat('!Y-m-d', $date);

        return Inertia::render('StokSummary/Show', [
            'title' => 'Stok Summary',
            'date' => $date,
            'previousUrl' => route('stok-summary.show', $hari->copy()->subDay()->format('Y-m-d')),
            'nextUrl' => route('stok-summary.show', $hari->copy()->addDay()->format('Y-m-d')),
            'isFuture' => $date > Carbon::now('Asia/Jakarta')->format('Y-m-d'),
            'lastDate' => DokumenStok::where('is_confirmation', true)->max('tanggal'),
            'showBase' => url('/stok/stok-summary'),
            'breadcrumbs' => [
                ['label' => 'Dashboard', 'url' => route('home')],
                ['label' => 'Manajemen Persediaan', 'url' => route('menu.stok')],
                ['label' => 'Stok Summary', 'url' => route('stok-summary.index')],
            ],
            'alur' => AlurStok::tanggal($date),
            'backUrl' => route('stok-summary.index'),
        ]);
    }

    public function api_call(Request $request) {}
}
