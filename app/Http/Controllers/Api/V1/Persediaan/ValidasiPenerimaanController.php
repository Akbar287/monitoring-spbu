<?php

namespace App\Http\Controllers\Api\V1\Persediaan;

use App\Http\Controllers\Controller;
use App\Models\FileLo;
use App\Models\ValidasiPenerimaan;
use App\Models\ValidasiPenerimaanComponents as Komponen;
use App\Support\ApiResponse;
use App\Support\Procurement\BuktiPenerimaan;
use App\Support\Upload;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;

class ValidasiPenerimaanController extends Controller
{
    public function index(Request $request)
    {
        $request->validate(['cari' => 'nullable|string|max:100', 'pengiriman' => 'nullable|uuid', 'per_page' => 'nullable|integer|between:1,100']);
        $wajib = Komponen::wajibAktif()->pluck('validasi_penerimaan_components_id');
        $list = FileLo::menungguPenerimaan()->with(['pengiriman', 'produk', 'validasi_penerimaan'])
            ->when($request->filled('pengiriman'), fn ($q) => $q->where('pengiriman_id', $request->pengiriman))
            ->when($request->filled('cari'), fn ($q) => $q->whereRaw('LOWER(no_lo) LIKE ?', ['%'.mb_strtolower($request->cari).'%']))
            ->orderByDesc('tanggal_upload')->orderBy('no_lo')->orderBy('file_lo_id')->paginate($request->integer('per_page', 25));

        return ApiResponse::paginated($list, function ($lo) use ($wajib) {
            $terisi = $wajib->intersect($lo->validasi_penerimaan->filter(fn ($f) => $f->tersedia())->pluck('validasi_penerimaan_components_id'))->count();

            return $this->info($lo) + ['terisi' => $terisi, 'wajib' => $wajib->count(), 'lengkap' => $terisi === $wajib->count()];
        });
    }

    private function info(FileLo $lo): array
    {
        return ['id' => $lo->getKey(), 'judul' => 'LO '.$lo->no_lo,
            'subjudul' => $lo->produk?->nama_produk.' · '.round($lo->jumlah, 6).' L · '.$lo->pengiriman->no_pol,
            'faktur' => $lo->no_faktur, 'tanggal' => $lo->pengiriman->tanggal];
    }

    public function show(FileLo $fileLo)
    {
        $arsip = $fileLo->penerimaan()->exists();
        abort_unless($arsip || FileLo::menungguPenerimaan()->whereKey($fileLo)->exists(), 409, 'Pengiriman belum selesai.');
        $foto = $fileLo->validasi_penerimaan->keyBy('validasi_penerimaan_components_id');
        $items = Komponen::when($arsip, fn ($q) => $q->whereKey($foto->keys()->all()), fn ($q) => $q->where('aktif', true))
            ->orderBy('urutan')->orderBy('nama_validasi')->get()->map(function ($c) use ($foto) {
                $f = $foto->get($c->getKey());

                return ['id' => $c->getKey(), 'nama' => $c->nama_validasi, 'petunjuk' => $c->catatan, 'wajib' => $c->wajib,
                    'catatan' => $f?->catatan, 'foto' => $f?->tersedia() ? $f->getKey() : null, 'versi' => $f?->nama_file];
            });

        return ApiResponse::ok($this->info($fileLo) + ['arsip' => $arsip, 'komponen' => $items, 'max_kb' => Upload::maxKb(),
            'lengkap' => ! $arsip && $items->every(fn ($c) => ! $c['wajib'] || $c['foto'])]);
    }

    public function store(Request $request, FileLo $fileLo, Komponen $komponen)
    {
        BuktiPenerimaan::simpan($request, $fileLo, $komponen);

        return $this->show($fileLo->fresh());
    }

    public function foto(FileLo $fileLo, ValidasiPenerimaan $foto)
    {
        abort_unless($foto->file_lo_id === $fileLo->getKey() && $foto->tersedia(), 404);

        return Storage::disk('local')->response($foto->path(), null, [
            'Cache-Control' => 'private, no-store', 'X-Content-Type-Options' => 'nosniff',
        ]);
    }
}
