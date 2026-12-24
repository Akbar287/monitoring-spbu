<?php

namespace App\Http\Controllers;

use App\Support\Procurement\ProsesPengiriman;

use App\Support\Peran;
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
            $count = ProsesPengiriman::unassigned($rencana)->count();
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
        $rencana = ProsesPengiriman::orderForPayment($pembayaran);
        $items = ProsesPengiriman::unassigned($rencana)->with('produk')->get();
        if ($items->isEmpty()) {
            return redirect()->route('pengiriman.antrian');
        }

        return Inertia::render('Form/Index', [
            'title' => 'Atur Muatan Truk — ' . $rencana->kode_pembelian,
            'backUrl' => route('pengiriman.antrian'),
            'action' => route('pengiriman.store', $pembayaran),
            'fields' => [
                ['name' => 'tanggal', 'label' => 'Tanggal Kirim', 'type' => 'date', 'value' => today()->toDateString()],
                ['name' => 'no_pol', 'label' => 'Nomor Polisi', 'type' => 'text', 'value' => null, 'col' => 'col-md-6'],
                ['name' => 'supir', 'label' => 'Nama Supir', 'type' => 'list', 'value' => [''], 'addLabel' => 'Tambah supir', 'max' => 10, 'col' => 'col-md-6'],
                ['name' => 'no_do', 'label' => 'Nomor DO', 'type' => 'text', 'value' => null],
                ['name' => 'items', 'label' => 'Produk dalam Truk Ini', 'type' => 'multiselect', 'value' => [],
                    'options' => $items->map(fn ($item) => ['value' => $item->getKey(), 'label' => $item->produk?->nama_produk . ' — ' . $item->jumlah . ' liter'])],
                ['name' => 'catatan', 'label' => 'Catatan', 'type' => 'textarea', 'value' => null],
            ],
        ]);
    }

    public function store(Request $request, Pembayaran $pembayaran)
    {
        $pengiriman = ProsesPengiriman::buat($request, $pembayaran);
        return redirect()->route('pengiriman.show', $pengiriman);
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
            'headerActions' => [['label' => 'Antrian Pembayaran Disetujui', 'url' => route('pengiriman.antrian'), 'color' => 'primary', 'icon' => 'truck'],
                ['label' => 'Validasi Penerimaan', 'url' => route('validasi-penerimaan.index'), 'color' => 'success', 'icon' => 'camera']],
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
        $pending = ProsesPengiriman::pendingLo($pengiriman)->with('produk')->get();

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
        $isPJ = Peran::pengelola();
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
            if (! $pengiriman->is_done && Peran::konfirmasiAdmin()) {
                $actions[] = $pengiriman->is_confirmation_admin
                    ? ['label' => 'Batalkan Konfirmasi Admin', 'method' => 'put', 'url' => route('pengiriman.admin_down', $pengiriman->pengiriman_id), 'color' => 'danger', 'icon' => 'times', 'confirm' => 'Konfirmasi akan dibatalkan?']
                    : ['label' => 'Konfirmasi Admin', 'method' => 'put', 'url' => route('pengiriman.admin_top', $pengiriman->pengiriman_id), 'color' => 'success', 'icon' => 'check', 'confirm' => 'Pengiriman akan dikonfirmasi?'];
            }
            if (! $pengiriman->is_done && Peran::konfirmasiTop()) {
                $actions[] = $pengiriman->is_confirmation_top
                    ? ['label' => 'Batalkan Konfirmasi Top', 'method' => 'put', 'url' => route('pengiriman.top_down', $pengiriman->pengiriman_id), 'color' => 'danger', 'icon' => 'times', 'confirm' => 'Konfirmasi akan dibatalkan ?']
                    : ['label' => 'Konfirmasi Top Manajemen', 'method' => 'put', 'url' => route('pengiriman.top_top', $pengiriman->pengiriman_id), 'color' => 'success', 'icon' => 'check', 'confirm' => 'Pengiriman akan dikonfirmasi ?'];
            }
            if ($pengiriman->is_confirmation_admin && $pengiriman->is_confirmation_top && ! $pengiriman->is_done) {
                $actions[] = ['label' => 'Tandai Selesai', 'method' => 'put', 'url' => route('pengiriman.done', $pengiriman->pengiriman_id), 'color' => 'info', 'icon' => 'flag-checkered', 'confirm' => "Pengiriman akan diselesaikan dan dilanjutkan ke Validasi Penerimaan.\n Lanjutkan?"];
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
                ['label' => 'Nama Supir', 'value' => $pengiriman->supir()->pluck('nama_supir')->implode(', ') ?: null],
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
        ProsesPengiriman::selesai($pengiriman);
        return redirect()->route('validasi-penerimaan.index', ['pengiriman' => $pengiriman->getKey()]);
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
            'deleteUrl' => (auth()->user()->member_id === $pengiriman->member_id || Peran::pengelola())
                && ! $pengiriman->is_done && ! $pengiriman->is_confirmation_admin && ! $pengiriman->is_confirmation_top
                ? route('pengiriman.file_lo.delete', [$pengiriman, $file_lo]) : null,
        ]);
    }

    public function file_lo_create(Request $request, Pengiriman $pengiriman)
    {
        ProsesPengiriman::requireLoEditor($pengiriman);
        $drafts = ProsesPengiriman::pendingLo($pengiriman)->with('produk')->get();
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
        $file = ProsesPengiriman::unggah($request, $pengiriman);
        return redirect()->route('pengiriman.file_lo.show', [$pengiriman, $file]);
    }

    public function delete_file_lo(Pengiriman $pengiriman, FileLo $file_lo)
    {
        ProsesPengiriman::hapusLo($pengiriman, $file_lo);
        return redirect()->route('pengiriman.show', $pengiriman);
    }

    public function destroy(Pengiriman $pengiriman)
    {
        ProsesPengiriman::hapus($pengiriman);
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
        ProsesPengiriman::konfirmasi($pengiriman, $field, $value);
        return redirect()->route('pengiriman.show', $pengiriman);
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
