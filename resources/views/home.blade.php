@extends('layouts.app')

@section('content')
    @if (Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Super Admin' ||
            Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Staff IT' ||
            Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'IT' ||
            Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Komisaris' ||
            Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur Utama' ||
            Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur')
        <div class="row">
            <div class="col-lg-3 col-md-6 col-sm-6 col-12">
                <div class="card card-statistic-1">
                    <div class="card-icon bg-primary">
                        <i class="far fa-user"></i>
                    </div>
                    <div class="card-wrap">
                        <div class="card-header">
                            <h4>Total Member</h4>
                        </div>
                        <div class="card-body">
                            {{ $data['member'] }}
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-lg-3 col-md-6 col-sm-6 col-12">
                <div class="card card-statistic-1">
                    <div class="card-icon bg-danger">
                        <i class="fas fa-tint"></i>
                    </div>
                    <div class="card-wrap">
                        <div class="card-header">
                            <h4>Produk</h4>
                        </div>
                        <div class="card-body">
                            {{ $data['produk'] }}
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-lg-3 col-md-6 col-sm-6 col-12">
                <div class="card card-statistic-1">
                    <div class="card-icon bg-warning">
                        <i class="fas fa-truck"></i>
                    </div>
                    <div class="card-wrap">
                        <div class="card-header">
                            <h4>Pengiriman</h4>
                        </div>
                        <div class="card-body">
                            {{ $data['pengiriman'] }}
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-lg-3 col-md-6 col-sm-6 col-12">
                <div class="card card-statistic-1">
                    <div class="card-icon bg-success">
                        <i class="fas fa-thermometer-half"></i>
                    </div>
                    <div class="card-wrap">
                        <div class="card-header">
                            <h4>Dombak</h4>
                        </div>
                        <div class="card-body">
                            {{ $data['dombak'] }}
                        </div>
                    </div>
                </div>
            </div>
        </div>
        <div class="row">
            <div class="col-12">
                <div class="section-title mb-0">{{ __('Dashboard Stok Hari Ini') }}</div>
                <p class="text-muted">Ringkasan persediaan BBM dan pergerakan stok per shift.</p>
            </div>
            <div class="col-lg-5 col-md-12 col-12">
                <div class="card">
                    <div class="card-header">
                        <h4><i class="fas fa-gas-pump text-primary mr-2"></i> Komposisi Stok BBM</h4>
                        <div class="card-header-action">
                            <span class="badge badge-primary">Liter</span>
                        </div>
                    </div>
                    <div class="card-body">
                        <div style="position: relative; height: 320px;">
                            <canvas id="chart-stok"></canvas>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-lg-7 col-md-12 col-12">
                <div class="card">
                    <div class="card-header">
                        <h4><i class="fas fa-layer-group text-warning mr-2"></i> Penjualan Stok per Shift</h4>
                        <div class="card-header-action">
                            <span class="badge badge-warning">Liter</span>
                        </div>
                    </div>
                    <div class="card-body">
                        <div style="position: relative; height: 320px;">
                            <canvas id="chart-stok-split"></canvas>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        <div class="row">
            <div class="col-12">
                <div class="section-title mb-0">{{ __('Dashboard Penjualan Hari Ini') }}</div>
                <p class="text-muted">Realisasi penjualan berdasarkan nozzle dan shift kerja.</p>
            </div>
            <div class="col-lg-7 col-md-12 col-12">
                <div class="card">
                    <div class="card-header">
                        <h4><i class="fas fa-coins text-success mr-2"></i> Penjualan per Nozzle</h4>
                        <div class="card-header-action">
                            <span class="badge badge-success">Rupiah</span>
                        </div>
                    </div>
                    <div class="card-body">
                        <div style="position: relative; height: 320px;">
                            <canvas id="chart-penjualan"></canvas>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-lg-5 col-md-12 col-12">
                <div class="card">
                    <div class="card-header">
                        <h4><i class="fas fa-receipt text-danger mr-2"></i> Penjualan per Shift</h4>
                        <div class="card-header-action">
                            <span class="badge badge-danger">Rupiah</span>
                        </div>
                    </div>
                    <div class="card-body">
                        <div style="position: relative; height: 320px;">
                            <canvas id="chart-penjualan-split"></canvas>
                        </div>
                    </div>
                </div>
            </div>
        </div>
        <div class="row">
            <div class="col-12">
                <div class="section-title">Menu</div>
            </div>
            @include('partials.menu-tiles')
        </div>
        <div class="row">
            <div class="col-md-8">
                <div class="card">
                    <div class="card-header">
                        <h4>Pembayaran</h4>
                        <div class="card-header-action">
                            <a href="{{ route('pembayaran.index') }}" class="btn btn-danger">Lihat lebih <i
                                    class="fas fa-chevron-right"></i></a>
                        </div>
                    </div>
                    <div class="card-body p-0">
                        <div class="table-responsive table-invoice">
                            <table class="table table-striped">
                                <thead>
                                    <tr>
                                        <th>ID Pembayaran</th>
                                        <th>Tanggal</th>
                                        <th>Nama Produk</th>
                                        <th>Nominal</th>
                                        <th>Status</th>
                                        <th>Action</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    @if ($pembayaran->count() > 0)
                                        @foreach ($pembayaran as $pe)
                                            <tr>
                                                <td><a
                                                        href="{{ route('pembayaran.show', $pe->rencana_pembelian_id) }}">INV-52354</a>
                                                </td>
                                                <td>{{ $pe->tanggal_pembelian }}</td>
                                                <td class="font-weight-600">
                                                    @php
                                                        $temp = [];
                                                        foreach (
                                                            $pe
                                                                ->detail_rencana_pembelian()
                                                                ->select('produk.nama_produk')
                                                                ->join(
                                                                    'produk',
                                                                    'produk.produk_id',
                                                                    'detail_rencana_pembelian.produk_id',
                                                                )
                                                                ->get()
                                                            as $p
                                                        ) {
                                                            $temp[] = $p['nama_produk'];
                                                        }
                                                        echo join(', ', $temp);
                                                    @endphp
                                                </td>
                                                <td>Rp. {{ number_format($pe->grand_total, 2, '.', ',') }}</td>
                                                <td>
                                                    <div class="badge badge-warning">Unpaid</div>
                                                </td>
                                                <td><a href="{{ route('pembayaran.show', $pe->rencana_pembelian_id) }}"
                                                        class="btn btn-primary">Detail</a></td>
                                            </tr>
                                        @endforeach
                                    @else
                                        <tr>
                                            <td colspan="6">
                                                <p class="text-center">Tidak ada yang perlu dibayarkan</p>
                                            </td>
                                        </tr>
                                    @endif
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-md-4">
                <div class="card card-hero">
                    <div class="card-header">
                        <div class="card-icon">
                            <i class="fas fa-truck"></i>
                        </div>
                        <h4>{{ $delivery->count() }}</h4>
                        <div class="card-description">Dalam Pengiriman</div>
                    </div>
                    <div class="card-body p-0">
                        <div class="tickets-list">
                            @if ($delivery->count() > 0)
                                @foreach ($delivery as $d)
                                    @foreach ($d->file_lo as $lo)
                                        <a href="{{ route('pengiriman.file_lo.show', [$lo->pengiriman()->first()->pengiriman_id, $lo->file_lo_id]) }}"
                                            class="ticket-item">
                                            <div class="ticket-title">
                                                <h4>{{ $lo->produk()->first()->nama_produk }}</h4>
                                            </div>
                                            <div class="ticket-info">
                                                <div>
                                                    {{ number_format($lo->jumlah, 0, '.', ',') . ' ' . $lo->satuan_jumlah }}
                                                </div>
                                                <div class="bullet"></div>
                                                <div>{{ $lo->tanggal_upload }}</div>
                                            </div>
                                        </a>
                                    @endforeach
                                @endforeach
                            @else
                                <p class="text-center my-5">Tidak ada Pengiriman</p>
                            @endif
                            <a href="{{ route('pengiriman.index') }}" class="ticket-item ticket-more">View All <i
                                    class="fas fa-chevron-right"></i></a>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    @endif
    @if (Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Operator' ||
            Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Staff IT' ||
            Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Keamanan' ||
            Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Kebersihan' ||
            Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level ==
                'Manajer / Penanggung Jawab')
        <div class="row">
            <div class="col-md-6 col-sm-6 col-12">
                <div class="card card-statistic-1">
                    <div class="card-icon bg-primary">
                        <i class="far fa-user"></i>
                    </div>
                    <div class="card-wrap">
                        <div class="card-header">
                            <h4>Selamat Datang</h4>
                        </div>
                        <div class="card-body">
                            {{ Auth::user()->member()->first()->ktp()->first()->nama }}
                        </div>
                    </div>
                </div>
            </div>
            <div class="col-md-6 col-sm-6 col-12">
                <div class="card card-statistic-1">
                    <div class="card-icon bg-danger">
                        <i class="fas fa-address-card"></i>
                    </div>
                    <div class="card-wrap">
                        <div class="card-header">
                            <h4>Jabatan</h4>
                        </div>
                        <div class="card-body">
                            {{ Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level }}
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <div class="row">
            <div class="col-12">
                <div class="section-title">Menu</div>
            </div>
            @include('partials.menu-tiles')
        </div>
    @endif
@endsection
