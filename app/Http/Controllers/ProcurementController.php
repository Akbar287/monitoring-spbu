<?php

namespace App\Http\Controllers;

use App\Support\Charts;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;

class ProcurementController extends Controller
{
    /**
     * Handle the incoming request.
     */
    public function __invoke(Request $request)
    {
        $allMenu = [
            [
                "nama" => "Kitir",
                "icon" => "clipboard-list",
                "url" => route('kitir.index'),
                "color" => "primary"
            ],
            [
                "nama" => "Perencanaan",
                "icon" => "th",
                "url" => route('perencanaan.index'),
                "color" => "primary"
            ],
            [
                "nama" => "MS2",
                "icon" => "percent",
                "url" => route('ms2.produk.index'),
                "color" => "warning"
            ],
            [
                "nama" => "Pembayaran",
                "icon" => "upload",
                "url" => route('pembayaran.index'),
                "color" => "danger"
            ],
            [
                "nama" => "Pengiriman",
                "icon" => "file",
                "url" => route('pengiriman.index'),
                "color" => "info"
            ],
            [
                "nama" => "Validasi Penerimaan",
                "icon" => "camera",
                "url" => route('validasi-penerimaan.index'),
                "color" => "success"
            ]
        ];

        // Rencana pembelian per status purchase
        $status = DB::table('rencana_pembelian')
            ->join('status_purchase', 'status_purchase.status_purchase_id', 'rencana_pembelian.status_purchase_id')
            ->select('status_purchase.nama_status', DB::raw('COUNT(*) as total'))
            ->groupBy('status_purchase.nama_status')
            ->orderBy('status_purchase.nama_status')
            ->get();

        // Status pengiriman
        $pengirimanSelesai = DB::table('pengiriman')->where('is_done', 1)->count();
        $pengirimanProses = DB::table('pengiriman')->where('is_done', 0)->count();

        $charts = [
            [
                'id' => 'nilai',
                'title' => 'Nilai Pengadaan per Bulan',
                'icon' => 'chart-line',
                'color' => 'primary',
                'badge' => 'Rupiah',
                'col' => 'col-lg-6 col-12',
                'type' => 'line',
                'data' => Charts::monthly('rencana_pembelian', 'tanggal_pembelian', 'SUM(grand_total)'),
                'opts' => ['money' => true, 'label' => 'Nilai Pengadaan'],
            ],
            [
                'id' => 'status',
                'title' => 'Rencana Pembelian per Status',
                'icon' => 'tasks',
                'color' => 'warning',
                'col' => 'col-lg-3 col-md-6 col-12',
                'type' => 'doughnut',
                'data' => ['labels' => $status->pluck('nama_status'), 'data' => $status->pluck('total')],
            ],
            [
                'id' => 'pengiriman',
                'title' => 'Status Pengiriman',
                'icon' => 'truck',
                'color' => 'info',
                'col' => 'col-lg-3 col-md-6 col-12',
                'type' => 'doughnut',
                'data' => ['labels' => ['Selesai', 'Dalam Proses'], 'data' => [$pengirimanSelesai, $pengirimanProses]],
            ],
        ];

        return Inertia::render('Menu/Index', [
            'title' => 'Procurement',
            'description' => 'Status pembelian, pengiriman, dan tren nilai pengadaan BBM.',
            'menus' => app(\App\Support\MenuAccess::class)->filter($allMenu),
            'charts' => $charts,
        ]);
    }
}
