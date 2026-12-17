<?php

namespace App\Http\Controllers;

use App\Models\FileLo;
use App\Models\Pengiriman;
use App\Models\Pembayaran;
use App\Models\StatusPurchase;
use Illuminate\Validation\ValidationException;
use App\Models\RencanaPembelian;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Yajra\DataTables\DataTables;

class PengirimanController extends Controller
{

    public function antrian()
    {
        $payments = Pembayaran::with('ms2')->where('is_confirmation_admin', true)
            ->where('is_confirmation_top', true)->whereHas('ms2', fn ($q) => $q->where('is_done', true))
            ->orderByDesc('tanggal')->get();
        $rows = [];
        foreach ($payments as $payment) {
            $rencana = RencanaPembelian::find($payment->ms2->rencana_pembelian_id);
            if (! $rencana || ! in_array($rencana->status_purchase?->nama_status, ['Pembayaran', 'Pengiriman'], true)) {
                continue;
            }
            $count = $this->unassigned($rencana)->count();
            if ($count > 0) {
                $rows[] = [$rencana->kode_pembelian, $payment->tanggal, $payment->no_cek_bg, $count,
                    ['label' => 'Atur Muatan Truk', 'url' => route('pengiriman.create', $payment)]];
            }
        }

        return Inertia::render('Show/Index', [
            'title' => 'Antrian Produk Siap Dikirim',
            'backUrl' => route('pengiriman.index'),
            'tables' => [[
                'title' => 'Pembayaran Disetujui',
                'columns' => ['Kode Pembelian', 'Tanggal Bayar', 'No Cek/BG', 'Item Belum Dialokasikan', 'Aksi'],
                'rows' => $rows,
            ]],
        ]);
    }

    public function create(Pembayaran $pembayaran)
    {
        $rencana = $this->orderForPayment($pembayaran);
        $items = $this->unassigned($rencana)->with('produk')->get();
        if ($items->isEmpty()) {
            return redirect()->route('pengiriman.antrian');
        }

        return Inertia::render('Form/Index', [
            'title' => 'Atur Muatan Truk — ' . $rencana->kode_pembelian,
            'backUrl' => route('pengiriman.antrian'),
            'action' => route('pengiriman.store', $pembayaran),
            'fields' => [
                ['name' => 'tanggal', 'label' => 'Tanggal Kirim', 'type' => 'date', 'value' => today()->toDateString()],
                ['name' => 'no_pol', 'label' => 'Nomor Polisi', 'type' => 'text', 'value' => null],
                ['name' => 'no_do', 'label' => 'Nomor DO', 'type' => 'text', 'value' => null],
                ['name' => 'items', 'label' => 'Produk dalam Truk Ini', 'type' => 'multiselect', 'value' => [],
                    'options' => $items->map(fn ($item) => ['value' => $item->getKey(), 'label' => $item->produk?->nama_produk . ' — ' . $item->jumlah . ' liter'])],
                ['name' => 'catatan', 'label' => 'Catatan', 'type' => 'textarea', 'value' => null],
            ],
        ]);
    }

    public function store(Request $request, Pembayaran $pembayaran)
    {
        $data = $request->validate([
            'tanggal' => 'required|date_format:Y-m-d',
            'no_pol' => 'required|string|max:16',
            'no_do' => 'nullable|string|max:32',
            'catatan' => 'nullable|string',
            'items' => 'required|array|min:1',
            'items.*' => 'required|distinct|uuid',
        ]);
        $pengiriman = DB::transaction(function () use ($data, $pembayaran, $request) {
            $rencana = RencanaPembelian::lockForUpdate()->findOrFail($pembayaran->ms2?->rencana_pembelian_id);
            $pembayaran = Pembayaran::lockForUpdate()->findOrFail($pembayaran->getKey());
            $this->orderForPayment($pembayaran);
            $items = $this->unassigned($rencana)->whereKey($data['items'])->get();
            if ($items->count() !== count($data['items'])) {
                throw ValidationException::withMessages(['items' => 'Sebagian item tidak tersedia untuk truk ini. Kembali ke antrian, lalu pilih ulang.']);
            }

            $pengiriman = $pembayaran->pengiriman()->create([
                'member_id' => $request->user()->member_id, 'tanggal' => $data['tanggal'],
                'no_do' => $data['no_do'] ?? null, 'no_pol' => $data['no_pol'], 'catatan' => $data['catatan'] ?? null,
                'is_confirmation_admin' => false, 'is_confirmation_top' => false, 'is_done' => false,
            ]);

            // A File LO with an empty filename reserves a purchase item for this truck.
            foreach ($items as $item) {
                $draft = $pengiriman->file_lo()->create([
                    'produk_id' => $item->produk_id, 'jumlah' => $item->jumlah, 'satuan_jumlah' => $item->satuan_jumlah,
                    'no_lo' => '', 'no_faktur' => '', 'nama_file' => '', 'nama_dokumen' => '', 'tanggal_upload' => $data['tanggal'],
                ]);
                $draft->detail_rencana_pembelian()->attach($item->getKey());
                $item->update(['delivery' => true]);
            }
            $rencana->update(['status_purchase_id' => StatusPurchase::where('nama_status', 'Pengiriman')->firstOrFail()->getKey()]);
            return $pengiriman;
        });
        return redirect()->route('pengiriman.show', $pengiriman);
    }

    private function orderForPayment(Pembayaran $payment): RencanaPembelian
    {
        abort_unless($payment->is_confirmation_admin && $payment->is_confirmation_top && $payment->ms2?->is_done, 409);
        $rencana = RencanaPembelian::findOrFail($payment->ms2->rencana_pembelian_id);
        abort_unless(in_array($rencana->status_purchase?->nama_status, ['Pembayaran', 'Pengiriman'], true), 409);
        return $rencana;
    }

    private function unassigned(RencanaPembelian $rencana)
    {
        return $rencana->detail_rencana_pembelian()->where('delivery', false)->whereDoesntHave('file_lo');
    }

    private function pendingLo(Pengiriman $pengiriman)
    {
        return $pengiriman->file_lo()->where('nama_file', '');
    }

    public function index(Request $request)
    {
        $waktuMulai = $request->has('waktu_mulai') ? Carbon::createFromFormat('Y-m-d', $request->waktu_mulai) : Carbon::now()->firstOfMonth();
        $waktuSelesai = $request->has('waktu_selesai') ? Carbon::createFromFormat('Y-m-d', $request->waktu_selesai) : Carbon::now()->endOfMonth();
        if ($waktuMulai->gt($waktuSelesai)) {
            $temp = $waktuMulai;
            $waktuMulai = $waktuSelesai;
            $waktuSelesai = $temp;
        }
        $waktuMulai = $waktuMulai->format('Y-m-d');
        $waktuSelesai = $waktuSelesai->format('Y-m-d');

        if ($request->ajax() && ! $request->inertia()) {
            $data = Pengiriman::where('is_done', 0)->whereBetween('tanggal', [$waktuMulai, $waktuSelesai])->get();
            return DataTables::of($data)
                ->addIndexColumn()
                ->addColumn('tanggal', function ($row) {
                    $actionBtn = Carbon::createFromFormat('Y-m-d', $row->tanggal)->format('d F Y');
                    return $actionBtn;
                })
                ->addColumn('no_pol', function ($row) {
                    $actionBtn = $row->no_pol;
                    return $actionBtn;
                })
                ->addColumn('no_lo', function ($row) {
                    $actionBtn = $row->no_lo;
                    return $actionBtn;
                })
                ->addColumn('is_done', function ($row) {
                    return $row->is_done ? 'Selesai' : 'Belum Selesai';
                })
                ->addColumn('action', function ($row) {
                    $actionBtn = '<a href="' . route('pengiriman.show', $row->pengiriman_id) . '" class="edit btn btn-success btn-sm">Detail</a>';
                    return $actionBtn;
                })
                ->rawColumns(['action', 'is_confirmation', 'status_selesai'])
                ->make(true);
        }
        return Inertia::render('Table/Index', [
            'title' => 'Pengiriman',
            'breadcrumbs' => [['label' => 'Procurement', 'url' => route('menu.procurement')]],
            'headerActions' => [['label' => 'Antrian Pembayaran Disetujui', 'url' => route('pengiriman.antrian'), 'color' => 'primary', 'icon' => 'truck']],
            'dateFilter' => ['mulai' => $waktuMulai, 'selesai' => $waktuSelesai],
            'table' => [
                'url' => $request->fullUrl(),
                'columns' => [
                    ['label' => 'Tanggal', 'data' => 'tanggal'],
                    ['label' => 'No Pol', 'data' => 'no_pol'],
                    ['label' => 'No Do', 'data' => 'no_do'],
                    ['label' => 'Selesai', 'data' => 'is_done'],
                    ['label' => 'Aksi', 'data' => 'action', 'orderable' => false, 'searchable' => false, 'raw' => true],
                ],
            ],
        ]);
    }

    public function show(Request $request, Pengiriman $pengiriman)
    {
        $pending = $this->pendingLo($pengiriman)->with('produk')->get();

        if ($request->ajax() && ! $request->inertia()) {
            $data = $pengiriman->file_lo()->where('file_lo.nama_file', '<>', '')->select('file_lo.file_lo_id')->addSelect('file_lo.pengiriman_id')->addSelect('file_lo.jumlah')->addSelect('file_lo.satuan_jumlah')->addSelect('produk.nama_produk')->addSelect('file_lo.no_lo')->addSelect('file_lo.no_faktur')->join('produk', 'produk.produk_id', 'file_lo.produk_id')->get();
            return DataTables::of($data)
                ->addIndexColumn()
                ->addColumn('nama_produk', function ($row) {
                    $actionBtn = $row->nama_produk;
                    return $actionBtn;
                })
                ->addColumn('jumlah', function ($row) {
                    $actionBtn = number_format($row->jumlah, 6, ".", ",") . ' ' . $row->satuan_jumlah;
                    return $actionBtn;
                })
                ->addColumn('action', function ($row) {
                    $actionBtn = '<a href="' . route('pengiriman.file_lo.show', [$row->pengiriman_id, $row->file_lo_id]) . '" class="edit btn btn-success btn-sm">Detail</a>';
                    return $actionBtn;
                })
                ->rawColumns(['action', 'is_confirmation', 'status_selesai'])
                ->make(true);
        }
        $user = auth()->user()->member()->first();
        $isPJ = optional(optional(optional($user)->jabatan()->first())->level()->first())->nama_level === 'Penanggung Jawab';
        $isPenerima = $user?->getKey() === $pengiriman->member_id;

        $actions = [
            ['label' => 'Ubah Catatan', 'url' => route('pengiriman.ubah_catatan', $pengiriman->pengiriman_id), 'color' => 'info', 'icon' => 'pen'],
        ];
        $notice = null;
        if ($pending->isNotEmpty()) {
            $notice = ['text' => 'Masih ada produk yang belum memiliki File LO. Lengkapi dahulu sebelum konfirmasi.', 'color' => 'warning'];
            if ($isPJ || $isPenerima) {
                $actions[] = ['label' => 'Tambah File LO', 'url' => route('pengiriman.file_lo_create', $pengiriman->pengiriman_id), 'color' => 'success', 'icon' => 'plus'];
            }
        } else {
            if ($isPJ && ! $pengiriman->is_done) {
                $actions[] = $pengiriman->is_confirmation_admin
                    ? ['label' => 'Batalkan Konfirmasi Admin', 'method' => 'put', 'url' => route('pengiriman.admin_down', $pengiriman->pengiriman_id), 'color' => 'danger', 'icon' => 'times', 'confirm' => 'Konfirmasi akan dibatalkan?']
                    : ['label' => 'Konfirmasi Admin', 'method' => 'put', 'url' => route('pengiriman.admin_top', $pengiriman->pengiriman_id), 'color' => 'success', 'icon' => 'check', 'confirm' => 'Pengiriman akan dikonfirmasi?'];
            }
            if (! $pengiriman->is_done && $this->canConfirmTop()) {
                $actions[] = $pengiriman->is_confirmation_top
                    ? ['label' => 'Batalkan Konfirmasi Top', 'method' => 'put', 'url' => route('pengiriman.top_down', $pengiriman->pengiriman_id), 'color' => 'danger', 'icon' => 'times', 'confirm' => 'Konfirmasi akan dibatalkan ?']
                    : ['label' => 'Konfirmasi Top Manajemen', 'method' => 'put', 'url' => route('pengiriman.top_top', $pengiriman->pengiriman_id), 'color' => 'success', 'icon' => 'check', 'confirm' => 'Pengiriman akan dikonfirmasi ?'];
            }
            if ($pengiriman->is_confirmation_admin && $pengiriman->is_confirmation_top && ! $pengiriman->is_done) {
                $actions[] = ['label' => 'Tandai Selesai', 'method' => 'put', 'url' => route('pengiriman.done', $pengiriman->pengiriman_id), 'color' => 'info', 'icon' => 'flag-checkered', 'confirm' => "Pengiriman akan diselesaikan dan dilanjukan ke fase Penerimaan BBM!\n Lanjutkan?"];
            }
        }

        return Inertia::render('Show/Index', [
            'title' => 'Detail Pengiriman',
            'breadcrumbs' => [['label' => 'Procurement', 'url' => route('menu.procurement')], ['label' => 'Delivery', 'url' => route('pengiriman.index')]],
            'backUrl' => route('pengiriman.index'),
            'notice' => $notice,
            'fields' => [
                ['label' => 'Yang Menerima', 'value' => optional(optional($pengiriman->member()->first())->ktp()->first())->nama],
                ['label' => 'Tanggal', 'value' => $pengiriman->tanggal],
                ['label' => 'No DO', 'value' => $pengiriman->no_do],
                ['label' => 'No Pol', 'value' => $pengiriman->no_pol],
                ['label' => 'Catatan', 'value' => $pengiriman->catatan],
                ['label' => 'Konfirmasi Admin', 'value' => $pengiriman->is_confirmation_admin ? 'Terkonfirmasi' : 'Belum Terkonfirmasi'],
                ['label' => 'Konfirmasi Top Manajemen', 'value' => $pengiriman->is_confirmation_top ? 'Terkonfirmasi' : 'Belum Terkonfirmasi'],
                ['label' => 'Status', 'value' => $pengiriman->is_done ? 'Selesai' : 'Dalam Proses'],
            ],
            'tables' => $pending->isEmpty() ? [] : [[
                'title' => 'Muatan Menunggu File LO',
                'columns' => ['Produk', 'Jumlah (liter)'],
                'rows' => $pending->map(fn ($file) => [$file->produk?->nama_produk, $file->jumlah]),
            ]],
            'deleteUrl' => ($isPJ || $isPenerima) && ! $pengiriman->is_done && ! $pengiriman->is_confirmation_admin && ! $pengiriman->is_confirmation_top
                ? route('pengiriman.destroy', $pengiriman) : null,
            'table' => [
                'title' => 'File LO',
                'url' => $request->url(),
                'columns' => [
                    ['label' => 'No. Faktur', 'data' => 'no_faktur'],
                    ['label' => 'No. LO', 'data' => 'no_lo'],
                    ['label' => 'Nama Produk', 'data' => 'nama_produk'],
                    ['label' => 'Stok', 'data' => 'jumlah'],
                    ['label' => 'Aksi', 'data' => 'action', 'orderable' => false, 'searchable' => false, 'raw' => true],
                ],
            ],
            'actions' => $actions,
        ]);
    }

    public function done(Pengiriman $pengiriman)
    {
        DB::transaction(function () use ($pengiriman) {
            $pengiriman = Pengiriman::lockForUpdate()->findOrFail($pengiriman->getKey());
            abort_unless($pengiriman->is_confirmation_admin && $pengiriman->is_confirmation_top
                && $pengiriman->file_lo()->exists() && ! $this->pendingLo($pengiriman)->exists(), 409);
            $pengiriman->update(['is_done' => true]);
        });
        return redirect()->route('pengiriman.show', $pengiriman);
    }

    public function show_file_lo(Pengiriman $pengiriman, FileLo $file_lo)
    {
        abort_unless($file_lo->pengiriman_id === $pengiriman->getKey() && $file_lo->nama_file !== '', 404);
        $detail = $file_lo->detail_rencana_pembelian()->first();
        $rencana = $detail ? $detail->rencana_pembelian()->first() : null;

        return Inertia::render('Show/Index', [
            'title' => 'Detail File LO',
            'breadcrumbs' => [['label' => 'Procurement', 'url' => route('menu.procurement')], ['label' => 'Delivery', 'url' => route('pengiriman.index')], ['label' => 'Pengiriman', 'url' => route('pengiriman.show', $pengiriman->pengiriman_id)]],
            'backUrl' => route('pengiriman.show', $pengiriman->pengiriman_id),
            'fields' => [
                ['label' => 'No LO', 'value' => $file_lo->no_lo],
                ['label' => 'No Faktur', 'value' => $file_lo->no_faktur],
                ['label' => 'Nama Dokumen', 'value' => $file_lo->nama_dokumen],
                ['label' => 'Tanggal Upload', 'value' => $file_lo->tanggal_upload],
                ['label' => 'Produk', 'value' => optional($file_lo->produk()->first())->nama_produk],
                ['label' => 'Jumlah / Quantity', 'value' => number_format($file_lo->jumlah, 6, '.', ',') . ' ' . $file_lo->satuan_jumlah],
                ['label' => 'Harga', 'value' => $detail ? 'Rp ' . number_format($detail->harga, 6, '.', ',') : null],
                ['label' => 'Id Rencana Pembelian', 'value' => optional($rencana)->rencana_pembelian_id],
                ['label' => 'Grand Total', 'value' => $rencana ? 'Rp ' . number_format($rencana->grand_total, 6, '.', ',') : null],
            ],
            'image' => asset('storage/file_lo/' . $file_lo->nama_file),
            'table' => [
                'title' => 'Lampiran File LO',
                'url' => route('pengiriman.file_lo_show.lampiran.index', [$pengiriman->pengiriman_id, $file_lo->file_lo_id]),
                'columns' => [
                    ['label' => 'Nama File', 'data' => 'nama_file'],
                    ['label' => 'Nama Dokumen', 'data' => 'nama_dokumen'],
                    ['label' => 'Tanggal Upload', 'data' => 'tanggal_upload'],
                    ['label' => 'Aksi', 'data' => 'action', 'orderable' => false, 'searchable' => false, 'raw' => true],
                ],
            ],
            'actions' => [
                ['label' => 'Tambah Lampiran', 'url' => route('pengiriman.file_lo_show.lampiran.create', [$pengiriman->pengiriman_id, $file_lo->file_lo_id]), 'color' => 'primary', 'icon' => 'plus'],
            ],
            'deleteUrl' => (auth()->user()->member_id === $pengiriman->member_id || auth()->user()->member?->jabatan()->first()?->level?->nama_level === 'Penanggung Jawab')
                && ! $pengiriman->is_done && ! $pengiriman->is_confirmation_admin && ! $pengiriman->is_confirmation_top
                ? route('pengiriman.file_lo.delete', [$pengiriman, $file_lo]) : null,
        ]);
    }

    public function file_lo_create(Request $request, Pengiriman $pengiriman)
    {
        $this->requireLoEditor($pengiriman);
        $drafts = $this->pendingLo($pengiriman)->with('produk')->get();
        return Inertia::render('Form/Index', [
            'title' => 'Tambah File LO',
            'breadcrumbs' => [['label' => 'Procurement', 'url' => route('menu.procurement')], ['label' => 'Delivery', 'url' => route('pengiriman.index')], ['label' => 'Pengiriman', 'url' => route('pengiriman.show', $pengiriman->pengiriman_id)]],
            'backUrl' => route('pengiriman.show', $pengiriman->pengiriman_id),
            'method' => 'post',
            'action' => route('pengiriman.file_lo_store', $pengiriman->pengiriman_id),
            'fields' => [
                ['name' => 'file_lo_id', 'label' => 'Produk', 'type' => 'select', 'value' => null,
                    'options' => $drafts->map(fn ($file) => [
                        'value' => $file->getKey(), 'label' => $file->produk?->nama_produk . ' — ' . $file->jumlah . ' liter',
                    ])],
                ['name' => 'no_lo', 'label' => 'No LO', 'type' => 'text', 'value' => null, 'col' => 'col-md-6'],
                ['name' => 'no_faktur', 'label' => 'No Faktur', 'type' => 'text', 'value' => null, 'col' => 'col-md-6'],
                ['name' => 'gambar', 'label' => 'File LO', 'type' => 'file', 'value' => null, 'accept' => '.jpg,.jpeg,.png,.bmp', 'hint' => 'Gambar maks 5MB (jpg/png/bmp).'],
            ],
        ]);
    }

    public function file_lo_store(Request $request, Pengiriman $pengiriman)
    {
        $data = $request->validate([
            'file_lo_id' => 'required|uuid',
            'no_faktur' => 'required|string|max:16',
            'no_lo' => 'required|string|max:16',
            'gambar' => 'required|image|max:5120|mimes:jpg,png,jpeg,bmp',
        ]);

        $path = null;
        try {
            $file = DB::transaction(function () use ($pengiriman, $data, &$path) {
                $pengiriman = Pengiriman::lockForUpdate()->findOrFail($pengiriman->getKey());
                $this->requireLoEditor($pengiriman);
                $file = $this->pendingLo($pengiriman)->findOrFail($data['file_lo_id']);
                $path = $data['gambar']->store('public/file_lo');
                if (! $path) {
                    throw ValidationException::withMessages(['gambar' => 'File LO gagal disimpan.']);
                }
                $file->update([
                    'no_lo' => $data['no_lo'], 'no_faktur' => $data['no_faktur'],
                    'nama_dokumen' => mb_substr($data['gambar']->getClientOriginalName(), 0, 128),
                    'nama_file' => basename($path), 'tanggal_upload' => today()->toDateString(),
                ]);
                return $file;
            });
        } catch (\Throwable $exception) {
            if ($path) {
                Storage::delete($path);
            }
            throw $exception;
        }
        return redirect()->route('pengiriman.file_lo.show', [$pengiriman, $file]);
    }

    public function delete_file_lo(Pengiriman $pengiriman, FileLo $file_lo)
    {
        $name = DB::transaction(function () use ($pengiriman, $file_lo) {
            $pengiriman = Pengiriman::lockForUpdate()->findOrFail($pengiriman->getKey());
            $this->requireLoEditor($pengiriman);
            $file = $pengiriman->file_lo()->findOrFail($file_lo->getKey());
            if ($file->file_lampiran_lo()->exists()) {
                throw ValidationException::withMessages(['file_lo' => 'Hapus lampiran sebelum menghapus File LO.']);
            }
            $name = $file->nama_file;
            $file->update(['no_lo' => '', 'no_faktur' => '', 'nama_dokumen' => '', 'nama_file' => '']);
            return $name;
        });
        if ($name && $name !== 'default.png') {
            Storage::delete('public/file_lo/' . $name);
        }
        return redirect()->route('pengiriman.show', $pengiriman);
    }

    public function destroy(Pengiriman $pengiriman)
    {
        DB::transaction(function () use ($pengiriman) {
            $rencana = RencanaPembelian::lockForUpdate()->findOrFail($pengiriman->pembayaran?->ms2?->rencana_pembelian_id);
            $pengiriman = Pengiriman::lockForUpdate()->findOrFail($pengiriman->getKey());
            $this->requireLoEditor($pengiriman);
            if ($pengiriman->file_lo()->where('nama_file', '<>', '')->exists()) {
                throw ValidationException::withMessages(['pengiriman' => 'Hapus File LO sebelum membatalkan pengiriman.']);
            }
            $ids = DB::table('detail_rencana_file')->whereIn('file_lo_id', $pengiriman->file_lo()->select('file_lo_id'))->pluck('detail_rencana_pembelian_id');
            $pengiriman->delete();
            $rencana->detail_rencana_pembelian()->whereKey($ids->all())->update(['delivery' => false]);
        });
        return redirect()->route('pengiriman.antrian');
    }

    public function admin_top(Pengiriman $pengiriman)
    {
        return $this->confirm($pengiriman, 'is_confirmation_admin', true);
    }

    public function admin_down(Pengiriman $pengiriman)
    {
        return $this->confirm($pengiriman, 'is_confirmation_admin', false);
    }

    public function top_top(Pengiriman $pengiriman)
    {
        return $this->confirm($pengiriman, 'is_confirmation_top', true);
    }

    public function top_down(Pengiriman $pengiriman)
    {
        return $this->confirm($pengiriman, 'is_confirmation_top', false);
    }

    private function confirm(Pengiriman $pengiriman, string $field, bool $value)
    {
        $level = auth()->user()->member?->jabatan()->first()?->level;
        abort_unless($field === 'is_confirmation_admin'
            ? $level?->nama_level === 'Penanggung Jawab'
            : $this->canConfirmTop(), 403);
        DB::transaction(function () use ($pengiriman, $field, $value) {
            $pengiriman = Pengiriman::lockForUpdate()->findOrFail($pengiriman->getKey());
            abort_if($pengiriman->is_done, 409);
            abort_if($value && (! $pengiriman->file_lo()->exists() || $this->pendingLo($pengiriman)->exists()), 409);
            $pengiriman->update([$field => $value]);
        });
        return redirect()->route('pengiriman.show', $pengiriman);
    }

    private function canConfirmTop(): bool
    {
        $level = auth()->user()->member?->jabatan()->first()?->level;
        return $level?->nama_level === 'Direktur' || $level?->divisi?->nama_divisi === 'Top Manajemen';
    }

    private function requireLoEditor(Pengiriman $pengiriman): void
    {
        abort_unless(auth()->user()->member_id === $pengiriman->member_id
            || auth()->user()->member?->jabatan()->first()?->level?->nama_level === 'Penanggung Jawab', 403);
        abort_if($pengiriman->is_done || $pengiriman->is_confirmation_admin || $pengiriman->is_confirmation_top, 409);
    }

    public function ubah_catatan(Pengiriman $pengiriman)
    {
        return Inertia::render('Form/Index', [
            'title' => 'Ubah Catatan Pengiriman',
            'breadcrumbs' => [['label' => 'Procurement', 'url' => route('menu.procurement')], ['label' => 'Delivery', 'url' => route('pengiriman.index')]],
            'backUrl' => route('pengiriman.show', $pengiriman->pengiriman_id),
            'method' => 'put',
            'action' => route('pengiriman.update_catatan', $pengiriman->pengiriman_id),
            'fields' => [
                ['name' => 'catatan', 'label' => 'Catatan', 'type' => 'textarea', 'rows' => 5, 'value' => $pengiriman->catatan],
            ],
        ]);
    }

    public function update_catatan(Request $request, Pengiriman $pengiriman)
    {
        $request->validate([
            'catatan' => ['required']
        ]);

        $pengiriman->update([
            'catatan' => trim($request->catatan)
        ]);

        return redirect('/procurement/delivery/' . $pengiriman->pengiriman_id)->with('msg', '<div class="alert alert-success alert-dismissible fade show" role="alert"><strong>Sukses!</strong> Catatan Pengiriman sudah diubah.<button type="button" class="close" data-dismiss="alert" aria-label="Close"><span aria-hidden="true">&times;</span></button></div>');
    }
}
