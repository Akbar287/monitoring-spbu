<?php

namespace App\Http\Controllers;

use App\Http\Requests\ValidasiPenerimaanKomponenRequest;
use App\Models\ValidasiPenerimaanComponents as Komponen;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Yajra\DataTables\DataTables;

/** Daftar foto yang diminta di menu Validasi Penerimaan sebelum BBM diterima. */
class ValidasiPenerimaanKomponenController extends Controller
{
    public function index(Request $request)
    {
        if ($request->ajax() && ! $request->inertia()) {
            return DataTables::of(Komponen::query())
                ->editColumn('wajib', fn ($row) => self::sifat($row))
                ->editColumn('aktif', fn ($row) => self::status($row))
                ->addColumn('action', fn ($row) => '<a href="'.route('validasi-penerimaan-komponen.show', $row).'" class="edit btn btn-success btn-sm">Detail</a>')
                // Nama dan petunjuk ditampilkan React sebagai teks biasa; jangan di-escape dua kali.
                ->rawColumns(['action', 'nama_validasi', 'catatan'])
                ->make(true);
        }

        return Inertia::render('Table/Index', [
            'title' => 'Validasi Penerimaan',
            'breadcrumbs' => [['label' => 'Konfigurasi', 'url' => route('menu.konfigurasi')]],
            'createUrl' => route('validasi-penerimaan-komponen.create'),
            'table' => [
                'url' => $request->url(),
                'columns' => [
                    ['label' => 'Urutan', 'data' => 'urutan'],
                    ['label' => 'Nama Validasi', 'data' => 'nama_validasi'],
                    ['label' => 'Petunjuk', 'data' => 'catatan'],
                    ['label' => 'Sifat', 'data' => 'wajib', 'searchable' => false],
                    ['label' => 'Status', 'data' => 'aktif', 'searchable' => false],
                    ['label' => 'Aksi', 'data' => 'action', 'orderable' => false, 'searchable' => false, 'raw' => true],
                ],
            ],
        ]);
    }

    public function create()
    {
        return $this->form('Tambah Validasi Penerimaan', 'post', route('validasi-penerimaan-komponen.store'),
            new Komponen(['urutan' => min(999, (int) Komponen::max('urutan') + 1), 'wajib' => true, 'aktif' => true]));
    }

    public function store(ValidasiPenerimaanKomponenRequest $request)
    {
        Komponen::create($request->validated());

        return $this->kembali('ditambah');
    }

    public function show(Komponen $komponen)
    {
        $dipakai = $komponen->validasi_penerimaan()->count();

        return Inertia::render('Show/Index', [
            'title' => 'Detail Validasi Penerimaan',
            'breadcrumbs' => $this->breadcrumbs(),
            'backUrl' => route('validasi-penerimaan-komponen.index'),
            'fields' => [
                ['label' => 'Nama Validasi', 'value' => $komponen->nama_validasi],
                ['label' => 'Petunjuk', 'value' => $komponen->catatan],
                ['label' => 'Urutan', 'value' => $komponen->urutan],
                ['label' => 'Sifat', 'value' => self::sifat($komponen)],
                ['label' => 'Status', 'value' => self::status($komponen)],
                ['label' => 'Foto tersimpan', 'value' => $dipakai],
            ],
            'notice' => $dipakai ? ['color' => 'info', 'text' => 'Validasi ini sudah punya foto penerimaan, jadi tidak bisa dihapus. Ubah statusnya menjadi Nonaktif jika tidak dipakai lagi.'] : null,
            'actions' => [['label' => 'Ubah', 'url' => route('validasi-penerimaan-komponen.edit', $komponen), 'color' => 'primary', 'icon' => 'pen']],
            'deleteUrl' => $dipakai ? null : route('validasi-penerimaan-komponen.destroy', $komponen),
        ]);
    }

    public function edit(Komponen $komponen)
    {
        return $this->form('Ubah Validasi Penerimaan', 'put', route('validasi-penerimaan-komponen.update', $komponen), $komponen);
    }

    public function update(ValidasiPenerimaanKomponenRequest $request, Komponen $komponen)
    {
        $komponen->update($request->validated());

        return $this->kembali('diubah');
    }

    public function destroy(Komponen $komponen)
    {
        // Menghapus komponen ikut menghapus bukti fotonya (cascade), jadi hanya yang belum dipakai boleh dihapus.
        $terhapus = DB::transaction(function () use ($komponen) {
            $terkunci = Komponen::lockForUpdate()->findOrFail($komponen->getKey());

            return ! $terkunci->validasi_penerimaan()->exists() && $terkunci->delete();
        });

        return $terhapus ? $this->kembali('dihapus') : redirect()->route('validasi-penerimaan-komponen.show', $komponen)
            ->withErrors(['hapus' => 'Validasi ini sudah punya foto penerimaan. Nonaktifkan saja agar buktinya tetap tersimpan.']);
    }

    private function form(string $title, string $method, string $action, Komponen $komponen)
    {
        return Inertia::render('Form/Index', [
            'title' => $title,
            'breadcrumbs' => $this->breadcrumbs(),
            'backUrl' => route('validasi-penerimaan-komponen.index'),
            'method' => $method,
            'action' => $action,
            'fields' => [
                ['name' => 'nama_validasi', 'label' => 'Nama Validasi', 'type' => 'text', 'value' => $komponen->nama_validasi, 'placeholder' => 'Contoh: Foto Segel Atas'],
                ['name' => 'catatan', 'label' => 'Petunjuk', 'type' => 'textarea', 'value' => $komponen->catatan, 'hint' => 'Tampil di bawah nama saat petugas mengunggah foto.'],
                ['name' => 'urutan', 'label' => 'Urutan', 'type' => 'angka', 'desimal' => 0, 'value' => $komponen->urutan, 'col' => 'col-md-4'],
                ['name' => 'wajib', 'label' => 'Sifat', 'type' => 'select', 'value' => $komponen->wajib ? '1' : '0', 'col' => 'col-md-4',
                    'options' => [['value' => '1', 'label' => 'Wajib'], ['value' => '0', 'label' => 'Opsional']],
                    'hint' => 'Foto wajib harus ada sebelum LO bisa diterima, termasuk LO yang sedang menunggu.'],
                ['name' => 'aktif', 'label' => 'Status', 'type' => 'select', 'value' => $komponen->aktif ? '1' : '0', 'col' => 'col-md-4',
                    'options' => [['value' => '1', 'label' => 'Aktif'], ['value' => '0', 'label' => 'Nonaktif']],
                    'hint' => 'Yang nonaktif tidak diminta lagi. Foto lama tetap tersimpan.'],
            ],
        ]);
    }

    private function breadcrumbs(): array
    {
        return [['label' => 'Konfigurasi', 'url' => route('menu.konfigurasi')],
            ['label' => 'Validasi Penerimaan', 'url' => route('validasi-penerimaan-komponen.index')]];
    }

    private function kembali(string $aksi)
    {
        return redirect()->route('validasi-penerimaan-komponen.index')->with('msg', '<div class="alert alert-success alert-dismissible fade show" role="alert"><strong>Sukses!</strong> Data Validasi Penerimaan sudah '.$aksi.'.<button type="button" class="close" data-dismiss="alert" aria-label="Close"><span aria-hidden="true">&times;</span></button></div>');
    }

    private static function sifat(Komponen $komponen): string
    {
        return $komponen->wajib ? 'Wajib' : 'Opsional';
    }

    private static function status(Komponen $komponen): string
    {
        return $komponen->aktif ? 'Aktif' : 'Nonaktif';
    }
}
