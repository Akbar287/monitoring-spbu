<?php

namespace App\Http\Controllers;

use App\Support\Procurement\BuktiPenerimaan;

use App\Models\FileLo;
use App\Models\ValidasiPenerimaan;
use App\Models\ValidasiPenerimaanComponents as Komponen;
use App\Support\Peran;
use App\Support\Upload;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Throwable;

class ValidasiPenerimaanController extends Controller
{
    public function __construct()
    {
        $this->middleware(function ($request, $next) {
            abort_unless($request->attributes->get('permission.menu') === 'stok/validasi-penerimaan'
                || Peran::manajemen() || Peran::level($request->user()) === Peran::OPERATOR, 403);

            return $next($request);
        });
    }

    public function index(Request $request)
    {
        $request->validate(['cari' => 'nullable|string|max:100', 'pengiriman' => 'nullable|uuid']);
        $wajib = Komponen::wajibAktif()->pluck('validasi_penerimaan_components_id')->all();
        $daftar = FileLo::menungguPenerimaan()
            ->with(['pengiriman', 'produk', 'validasi_penerimaan'])
            ->when($request->filled('pengiriman'), fn ($q) => $q->where('pengiriman_id', $request->pengiriman))
            ->when($request->filled('cari'), fn ($q) => $q->whereRaw('LOWER(no_lo) LIKE ?', ['%'.mb_strtolower($request->cari).'%']))
            ->orderByDesc('tanggal_upload')->orderBy('no_lo')->orderBy('file_lo_id')
            ->paginate(12)->withQueryString()
            ->through(function (FileLo $lo) use ($wajib) {
                $ada = $lo->validasi_penerimaan->filter(fn ($foto) => $foto->tersedia())
                    ->pluck('validasi_penerimaan_components_id')->all();

                return $this->info($lo) + [
                    'terisi' => count(array_intersect($wajib, $ada)),
                    'url' => route('validasi-penerimaan.show', $lo),
                ];
            });

        return Inertia::render('Penerimaan/Validasi', [
            'daftar' => $daftar,
            'jumlahWajib' => count($wajib),
            'filter' => $request->only('cari', 'pengiriman'),
            'indexUrl' => route('validasi-penerimaan.index'),
            'pengirimanUrl' => route('pengiriman.index'),
            'penerimaanUrl' => route('penerimaan.index'),
        ]);
    }

    private function info(FileLo $lo): array
    {
        return [
            'nomor' => $lo->no_lo,
            'produk' => $lo->produk?->nama_produk,
            'jumlah' => (float) $lo->jumlah,
            'satuan' => $lo->satuan_jumlah,
            'tanggal' => $lo->pengiriman->tanggal,
            'plat' => $lo->pengiriman->no_pol,
            'faktur' => $lo->no_faktur,
        ];
    }

    public function show(FileLo $fileLo)
    {
        $arsip = $fileLo->penerimaan()->exists();
        $access = app(\App\Support\MenuAccess::class);
        $bisaUnggah = ! $arsip && $access->web('stok/validasi-penerimaan', true);
        abort_unless($arsip || FileLo::menungguPenerimaan()->whereKey($fileLo)->exists(), 404);
        $foto = $fileLo->validasi_penerimaan->keyBy('validasi_penerimaan_components_id');
        $komponen = Komponen::when($arsip, fn ($q) => $q->whereKey($foto->keys()->all()), fn ($q) => $q->where('aktif', true))
            ->orderBy('urutan')->orderBy('nama_validasi')->get()
            ->map(function (Komponen $item) use ($fileLo, $foto, $bisaUnggah) {
                $bukti = $foto->get($item->getKey());

                return [
                    'id' => $item->getKey(),
                    'nama' => $item->nama_validasi,
                    'petunjuk' => $item->catatan,
                    'wajib' => $item->wajib,
                    'catatan' => $bukti?->catatan,
                    'foto' => $bukti?->tersedia() ? route('validasi-penerimaan.foto', [$fileLo, $bukti, 'v' => $bukti->nama_file]) : null,
                    'simpan' => $bisaUnggah ? route('validasi-penerimaan.store', [$fileLo, $item]) : null,
                ];
            });

        $lengkap = $komponen->every(fn ($item) => ! $item['wajib'] || $item['foto']);

        return Inertia::render('Penerimaan/Validasi', [
            'lo' => $this->info($fileLo),
            'arsip' => $arsip,
            'komponen' => $komponen,
            'indexUrl' => route('validasi-penerimaan.index'),
            'penerimaanUrl' => ! $arsip && $lengkap && $access->web('stok/penerimaan', true)
                ? route('penerimaan.show', $fileLo) : null,
        ]);
    }

    public function store(Request $request, FileLo $fileLo, Komponen $komponen)
    {
        BuktiPenerimaan::simpan($request, $fileLo, $komponen);
        return redirect()->route('validasi-penerimaan.show', $fileLo);
    }

    public function foto(FileLo $fileLo, ValidasiPenerimaan $foto)
    {
        abort_unless($foto->file_lo_id === $fileLo->getKey() && $foto->tersedia(), 404);

        return Storage::disk('local')->response($foto->path(), null, [
            'Cache-Control' => 'private, no-store',
            'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
