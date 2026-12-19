<!doctype html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">

<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />

    <!-- CSRF Token -->
    <meta name="csrf-token" content="{{ csrf_token() }}" />

    <!-- General Info -->
    <meta name="nama" content="{{ Auth::user()->member()->first()->ktp()->first()->nama }}" />
    <meta name="route" content="{{ Route::currentRouteName() }}" />
    <meta name="id_user" content="{{ Auth::user()->member()->first()->id_member }}" />

    <title>{{ config('app.name', 'Monitoring SPBU') }}</title>

    @include('layouts.theme')

    <!-- Scripts -->
    <script src="{{ asset('js/app.js') }}" defer></script>
    <!-- Styles -->
    <link href="{{ asset('css/app.css') }}" rel="stylesheet">

    <!-- Icon -->
    <link rel="shortcut icon" href="{{ asset('favicon.ico') }}" type="image/x-icon">

    <!-- Fonts -->
    <link rel="preconnect" href="https://fonts.bunny.net">
    <link href="https://fonts.bunny.net/css?family=plus-jakarta-sans:400,500,600,700,800&display=swap"
        rel="stylesheet" />

    <!-- Google Chart -->
    <script type="text/javascript" src="https://www.gstatic.com/charts/loader.js"></script>

    <!-- Dashboard / menu-tile shared styles -->
    <link href="{{ asset('css/theme.css') }}?v={{ filemtime(public_path('css/theme.css')) }}" rel="stylesheet">
</head>

<body>
    <div id="app">
        <div class="main-wrapper">
            <div class="navbar-bg"></div>
            <nav class="navbar navbar-expand-lg main-navbar">
                <div class="div-inline mr-auto">
                    <ul class="navbar-nav mr-3">
                        <li><a href="#" data-toggle="sidebar" class="nav-link nav-link-lg"><i
                                    class="fas fa-bars"></i></a></li>
                    </ul>
                </div>
                <ul class="navbar-nav navbar-right">
                    <li class="dropdown d-flex">
                        <a href="#" class="nav-link nav-link-lg nav-link-user topbar-icon-btn theme-toggle-btn"
                            data-theme-toggle aria-label="Gunakan mode gelap" title="Gunakan mode gelap">
                            <i class="fas fa-moon"></i>
                        </a>
                        <a href="{{ url('/profil') }}" class="nav-link nav-link-lg nav-link-user">
                            <img alt="profile"
                                src="{{ asset('/storage/profile_img/' . Auth::user()->member()->first()->avatar) }}"
                                class="rounded-circle mr-1">
                        </a>
                        <a href="{{ url('/notifikasi') }}" class="nav-link nav-link-lg nav-link-user">
                            <i class="fas fa-bell"></i>
                        </a>
                        <a href="{{ route('logout') }}" class="nav-link nav-link-lg nav-link-user" id="logout-btn"
                            onclick="event.preventDefault();">
                            <i class="fas fa-sign-out-alt"></i>
                            <form id="logout-form" action="{{ route('logout') }}" method="POST" class="d-none">@csrf
                            </form>
                        </a>
                    </li>
                </ul>
            </nav>
            <div class="main-sidebar">
                <aside id="sidebar-wrapper">
                    <div class="sidebar-brand align-items-center">
                        <a href="{{ url('/') }}">
                            <img src="{{ asset('/images/logo.jpg') }}" alt="logo" class="img-responsive"
                                width="30">
                            SPBU</a>
                    </div>
                    <div class="sidebar-brand sidebar-brand-sm">
                        <a href="{{ url('/') }}">
                            <img src="{{ asset('/images/logo.jpg') }}" alt="logo" class="img-responsive"
                                width="30">
                        </a>
                    </div>
                    <ul class="sidebar-menu">
                        @auth
                            <li class="menu-header">
                                {{ Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level }}
                            </li>
                        @else
                            <li class="menu-header">Menu Utama</li>
                        @endauth
                        <li class="{{ Route::currentRouteName() == 'home' ? 'active' : '' }}"><a class="nav-link"
                                href="{{ url('/home') }}"><i class="fas fa-home"></i><span>Dashboard</span></a></li>

                        @auth
                            @if (Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Manajer / Penanggung Jawab' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Super Admin' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Staff IT' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Supervisor' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'IT')
                                <li
                                    class="dropdown {{ Route::currentRouteName() == 'aset.index' ||Route::currentRouteName() == 'aset.create' ||Route::currentRouteName() == 'aset.show' ||Route::currentRouteName() == 'aset.edit' ||Route::currentRouteName() == 'fasilitas.index' ||Route::currentRouteName() == 'fasilitas.create' ||Route::currentRouteName() == 'fasilitas.show' ||Route::currentRouteName() == 'fasilitas.edit' ||Route::currentRouteName() == 'produk.index' ||Route::currentRouteName() == 'produk.create' ||Route::currentRouteName() == 'produk.show' ||Route::currentRouteName() == 'produk.edit' ||Route::currentRouteName() == 'member.index' ||Route::currentRouteName() == 'member.create' ||Route::currentRouteName() == 'member.show' ||Route::currentRouteName() == 'member.edit' ||Route::currentRouteName() == 'dombak.index' ||Route::currentRouteName() == 'dombak.create' ||Route::currentRouteName() == 'dombak.show' ||Route::currentRouteName() == 'dombak.edit' ||Route::currentRouteName() == 'payung.index' ||Route::currentRouteName() == 'payung.create' ||Route::currentRouteName() == 'payung.show' ||Route::currentRouteName() == 'payung.edit' ||Route::currentRouteName() == 'dispenser.index' ||Route::currentRouteName() == 'dispenser.create' ||Route::currentRouteName() == 'dispenser.show' ||Route::currentRouteName() == 'dispenser.edit' ||Route::currentRouteName() == 'nozzle.index' ||Route::currentRouteName() == 'nozzle.create' ||Route::currentRouteName() == 'nozzle.show' ||Route::currentRouteName() == 'nozzle.edit' ||Route::currentRouteName() == 'fasilitas.file.index' ||Route::currentRouteName() == 'fasilitas.file.create' ||Route::currentRouteName() == 'fasilitas.file.show' ||Route::currentRouteName() == 'fasilitas.file.edit' ||Route::currentRouteName() == 'aset.file.index' ||Route::currentRouteName() == 'aset.file.create' ||Route::currentRouteName() == 'aset.file.show' ||Route::currentRouteName() == 'aset.file.edit' ||Route::currentRouteName() == 'payung.dombak' ||Route::currentRouteName() == 'payung.dombak.create' ||Route::currentRouteName() == 'konversi.index' ||Route::currentRouteName() == 'konversi.create' ||Route::currentRouteName() == 'konversi.show' ||Route::currentRouteName() == 'konversi.edit' ||Route::currentRouteName() == 'member.jabatan.index' ||Route::currentRouteName() == 'member.jabatan.create' ||Route::currentRouteName() == 'konversi.upload_show' ||Route::currentRouteName() == 'harga.index' ||Route::currentRouteName() == 'harga.create' ||Route::currentRouteName() == 'harga.show' ||Route::currentRouteName() == 'harga.edit' ||Route::currentRouteName() == 'harga.riwayat.index' ||Route::currentRouteName() == 'harga.riwayat.show' ||Route::currentRouteName() == 'menu.master'? 'active': '' }}">
                                    <a href="#" class="nav-link has-dropdown"><i class="fas fa-th"></i> <span>Master
                                            Data</span></a>
                                    <ul class="dropdown-menu">
                                        <li
                                            class="{{ Route::currentRouteName() == 'aset.index' || Route::currentRouteName() == 'aset.create' || Route::currentRouteName() == 'aset.show' || Route::currentRouteName() == 'aset.edit' || Route::currentRouteName() == 'aset.file.index' || Route::currentRouteName() == 'aset.file.create' || Route::currentRouteName() == 'aset.file.show' || Route::currentRouteName() == 'aset.file.edit' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ url('/master/aset') }}">Aset</a>
                                        </li>
                                        <li
                                            class="{{ Route::currentRouteName() == 'fasilitas.index' || Route::currentRouteName() == 'fasilitas.create' || Route::currentRouteName() == 'fasilitas.show' || Route::currentRouteName() == 'fasilitas.edit' || Route::currentRouteName() == 'fasilitas.file.index' || Route::currentRouteName() == 'fasilitas.file.create' || Route::currentRouteName() == 'fasilitas.file.show' || Route::currentRouteName() == 'fasilitas.file.edit' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ url('/master/fasilitas') }}">Fasilitas</a>
                                        </li>
                                        <li
                                            class="{{ Route::currentRouteName() == 'produk.index' || Route::currentRouteName() == 'produk.create' || Route::currentRouteName() == 'produk.show' || Route::currentRouteName() == 'produk.edit' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ url('/master/produk') }}">Produk</a>
                                        </li>
                                        <li
                                            class="{{ Route::currentRouteName() == 'member.index' || Route::currentRouteName() == 'member.create' || Route::currentRouteName() == 'member.show' || Route::currentRouteName() == 'member.edit' || Route::currentRouteName() == 'member.jabatan.index' || Route::currentRouteName() == 'member.jabatan.create' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ url('/master/member') }}">Pegawai</a>
                                        </li>
                                        <li
                                            class="{{ Route::currentRouteName() == 'harga.index' || Route::currentRouteName() == 'harga.create' || Route::currentRouteName() == 'harga.show' || Route::currentRouteName() == 'harga.edit' || Route::currentRouteName() == 'harga.riwayat.index' || Route::currentRouteName() == 'harga.riwayat.show' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ url('/master/harga') }}">Harga</a>
                                        </li>
                                        <li
                                            class="{{ Route::currentRouteName() == 'dombak.index' || Route::currentRouteName() == 'dombak.create' || Route::currentRouteName() == 'dombak.show' || Route::currentRouteName() == 'dombak.edit' || Route::currentRouteName() == 'konversi.index' || Route::currentRouteName() == 'konversi.create' || Route::currentRouteName() == 'konversi.show' || Route::currentRouteName() == 'konversi.edit' || Route::currentRouteName() == 'konversi.upload_show' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ url('/master/dombak') }}">Dombak</a>
                                        </li>
                                        <li
                                            class="{{ Route::currentRouteName() == 'payung.index' || Route::currentRouteName() == 'payung.create' || Route::currentRouteName() == 'payung.show' || Route::currentRouteName() == 'payung.edit' || Route::currentRouteName() == 'payung.dombak' || Route::currentRouteName() == 'payung.dombak.create' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ url('/master/payung') }}">Payung</a>
                                        </li>
                                        <li
                                            class="{{ Route::currentRouteName() == 'dispenser.index' || Route::currentRouteName() == 'dispenser.create' || Route::currentRouteName() == 'dispenser.show' || Route::currentRouteName() == 'dispenser.edit' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ url('/master/dispenser') }}">Dispenser</a>
                                        </li>
                                        <li
                                            class="{{ Route::currentRouteName() == 'nozzle.index' || Route::currentRouteName() == 'nozzle.create' || Route::currentRouteName() == 'nozzle.show' || Route::currentRouteName() == 'nozzle.edit' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ url('/master/nozzle') }}">Nozzle</a>
                                        </li>
                                    </ul>
                                </li>
                            @endif

                            @if (Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Manajer / Penanggung Jawab' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Supervisor' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Staff IT' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Super Admin' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Komisaris' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Operator' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur Utama' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'IT' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur')
                                <li
                                    class="dropdown {{ request()->routeIs('menu.procurement', 'kitir.*', 'perencanaan.*', 'pembelian.*', 'ms2.*', 'pembayaran.*', 'pengiriman.*') ? 'active' : '' }}">
                                    <a href="#" class="nav-link has-dropdown"><i class="fas fa-filter"></i>
                                        <span>Procurement</span></a>
                                    <ul class="dropdown-menu">
                                        @foreach ([
            'kitir.index' => ['Kitir', 'kitir.*'],
            'perencanaan.index' => ['Perencanaan', 'perencanaan.*'],
            'ms2.produk.index' => ['MS2', 'ms2.*'],
            'pembayaran.index' => ['Pembayaran', 'pembayaran.*'],
            'pengiriman.index' => ['Pengiriman', 'pengiriman.*'],
        ] as $route => [$label, $pattern])
                                            <li class="{{ request()->routeIs($pattern) ? 'active' : '' }}">
                                                <a class="nav-link" href="{{ route($route) }}">{{ $label }}</a>
                                            </li>
                                        @endforeach
                                    </ul>
                                </li>
                            @endif

                            @if (Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Manajer / Penanggung Jawab' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Super Admin' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Supervisor' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Staff IT' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'IT' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Operator' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Komisaris' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur Utama' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur')
                                <li
                                    class="dropdown {{ request()->routeIs('volume-dombak.index') ||Route::currentRouteName() == 'monitoring.index' ||Route::currentRouteName() == 'monitoring.create' ||Route::currentRouteName() == 'monitoring.show' ||Route::currentRouteName() == 'monitoring.edit' ||Route::currentRouteName() == 'monitoring.dombak.index' ||Route::currentRouteName() == 'monitoring.dombak.create' ||Route::currentRouteName() == 'stok-taking.index' ||Route::currentRouteName() == 'stok-taking.create' ||Route::currentRouteName() == 'stok-taking.edit' ||Route::currentRouteName() == 'stok-taking.show' ||Route::currentRouteName() == 'stok-taking.file.index' ||Route::currentRouteName() == 'stok-taking.file.create' ||Route::currentRouteName() == 'stok-taking.file.edit' ||Route::currentRouteName() == 'stok-taking.file.show' ||Route::currentRouteName() == 'penerimaan.index' ||Route::currentRouteName() == 'penerimaan.show' ||Route::currentRouteName() == 'penerimaan.show_penerimaan' ||Route::currentRouteName() == 'penerimaan.riwayat' ||Route::currentRouteName() == 'penerimaan.riwayat.show' ||Route::currentRouteName() == 'penerimaan.file.index' ||Route::currentRouteName() == 'penerimaan.file.show' ||Route::currentRouteName() == 'penerimaan.file.create' ||Route::currentRouteName() == 'penerimaan.file.edit' ||Route::currentRouteName() == 'menu.stok' ||Route::currentRouteName() == 'monitoring.show_riwayat' ||Route::currentRouteName() == 'monitoring.show_detail_riwayat' ||Route::currentRouteName() == 'penerimaan.verifikasi' ||Route::currentRouteName() == 'penerimaan.verifikasi.show' ||Route::currentRouteName() == 'penerimaan.file.riwayat.index' ||Route::currentRouteName() == 'penerimaan.file.riwayat.show' ||Route::currentRouteName() == 'stok-transfer.index' ||Route::currentRouteName() == 'stok-transfer.create' ||Route::currentRouteName() == 'stok-transfer.edit' ||Route::currentRouteName() == 'stok-transfer.show' ||Route::currentRouteName() == 'stok-transfer.file.index' ||Route::currentRouteName() == 'stok-transfer.file.create' ||Route::currentRouteName() == 'stok-transfer.file.edit' ||Route::currentRouteName() == 'stok-transfer.file.show' ||Route::currentRouteName() == 'stok-summary.index' ||Route::currentRouteName() == 'stok-summary.create' ||Route::currentRouteName() == 'stok-summary.edit' ||Route::currentRouteName() == 'stok-summary.show'? 'active': '' }}">
                                    <a href="#" class="nav-link has-dropdown"><i class="fas fa-tint"></i>
                                        <span>Manajemen Persediaan</span></a>
                                    <ul class="dropdown-menu">
                                        @if (Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Manajer / Penanggung Jawab' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'IT' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Staff IT' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Super Admin' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Supervisor' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Komisaris' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur Utama' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur')
                                            <li
                                                class="{{ Route::currentRouteName() == 'monitoring.index' || Route::currentRouteName() == 'monitoring.create' || Route::currentRouteName() == 'monitoring.show' || Route::currentRouteName() == 'monitoring.edit' || Route::currentRouteName() == 'monitoring.dombak.index' || Route::currentRouteName() == 'monitoring.dombak.create' || Route::currentRouteName() == 'monitoring.show_riwayat' || Route::currentRouteName() == 'monitoring.show_detail_riwayat' ? 'active' : '' }}">
                                                <a class="nav-link" href="{{ url('/stok/monitoring') }}">Monitoring
                                                    Stok</a>
                                            </li>
                                        @endif
                                        <li class="{{ request()->routeIs('volume-dombak.index') ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ route('volume-dombak.index') }}">Volume
                                                Dombak</a>
                                        </li>
                                        @if (Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Manajer / Penanggung Jawab' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Operator' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'IT' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Staff IT' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Supervisor' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Super Admin' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Komisaris' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur Utama' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur')
                                            <li
                                                class="{{ Route::currentRouteName() == 'penerimaan.index' || Route::currentRouteName() == 'penerimaan.show' || Route::currentRouteName() == 'penerimaan.show_penerimaan' || Route::currentRouteName() == 'penerimaan.riwayat' || Route::currentRouteName() == 'penerimaan.riwayat.show' || Route::currentRouteName() == 'penerimaan.file.index' || Route::currentRouteName() == 'penerimaan.file.show' || Route::currentRouteName() == 'penerimaan.file.create' || Route::currentRouteName() == 'penerimaan.file.edit' || Route::currentRouteName() == 'penerimaan.verifikasi' || Route::currentRouteName() == 'penerimaan.verifikasi.show' || Route::currentRouteName() == 'penerimaan.file.riwayat.index' || Route::currentRouteName() == 'penerimaan.file.riwayat.show' ? 'active' : '' }}">
                                                <a class="nav-link" href="{{ url('/stok/penerimaan') }}">Penerimaan
                                                    BBM</a>
                                            </li>
                                        @endif
                                        @if (Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Penanggung Jawab' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Operator' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'IT' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Staff IT' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Supervisor' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Operator' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Super Admin' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Komisaris' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur Utama' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur')
                                            <li
                                                class="{{ Route::currentRouteName() == 'stok-taking.index' || Route::currentRouteName() == 'stok-taking.create' || Route::currentRouteName() == 'stok-taking.edit' || Route::currentRouteName() == 'stok-taking.show' || Route::currentRouteName() == 'stok-taking.file.index' || Route::currentRouteName() == 'stok-taking.file.create' || Route::currentRouteName() == 'stok-taking.file.edit' || Route::currentRouteName() == 'stok-taking.file.show' ? 'active' : '' }}">
                                                <a class="nav-link" href="{{ url('/stok/stok-taking') }}">Stok Taking</a>
                                            </li>
                                        @endif
                                        @if (Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Manajer / Penanggung Jawab' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Operator' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'IT' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Staff IT' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Supervisor' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Super Admin' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Komisaris' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur Utama' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur')
                                            <li
                                                class="{{ Route::currentRouteName() == 'stok-transfer.index' || Route::currentRouteName() == 'stok-transfer.create' || Route::currentRouteName() == 'stok-transfer.edit' || Route::currentRouteName() == 'stok-transfer.show' || Route::currentRouteName() == 'stok-transfer.file.index' || Route::currentRouteName() == 'stok-transfer.file.create' || Route::currentRouteName() == 'stok-transfer.file.edit' || Route::currentRouteName() == 'stok-transfer.file.show' ? 'active' : '' }}">
                                                <a class="nav-link" href="{{ url('/stok/stok-transfer') }}">Stok
                                                    Transfer</a>
                                            </li>
                                        @endif
                                        @if (Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Manajer / Penanggung Jawab' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Super Admin' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'IT' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Staff IT' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Supervisor' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Operator' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Komisaris' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur Utama' ||
                                                Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur')
                                            <li
                                                class="{{ Route::currentRouteName() == 'stok-summary.index' || Route::currentRouteName() == 'stok-summary.create' || Route::currentRouteName() == 'stok-summary.edit' || Route::currentRouteName() == 'stok-summary.show' ? 'active' : '' }}">
                                                <a class="nav-link" href="{{ url('/stok/stok-summary') }}">Stok
                                                    Summary</a>
                                            </li>
                                        @endif
                                    </ul>
                                </li>
                            @endif

                            @if (Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Manajer / Penanggung Jawab' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'IT' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Staff IT' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Supervisor' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Operator' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Operator' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Operator' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Operator')
                                <li class="dropdown">
                                    <a href="#" class="nav-link has-dropdown"><i class="fas fa-upload"></i>
                                        <span>Tera</span></a>
                                    <ul class="dropdown-menu">
                                        <li class="{{ Route::currentRouteName() == 'stok-peminjaman' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ url('/tera/stok-peminjaman') }}">Stok Peminjaman
                                                Tera</a>
                                        </li>
                                        <li
                                            class="{{ Route::currentRouteName() == 'stok-pengembalian' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ url('/tera/stok-pengembalian') }}">Stok
                                                Pengembalian Tera</a>
                                        </li>
                                    </ul>
                                </li>
                            @endif

                            @if (Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Manajer / Penanggung Jawab' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Komisaris' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur Utama' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Operator' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Super Admin' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Supervisor' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur')
                                <li
                                    class="{{ Route::currentRouteName() == 'totalisator.index' || Route::currentRouteName() == 'totalisator.create' || Route::currentRouteName() == 'totalisator.edit' || Route::currentRouteName() == 'totalisator.show' || Route::currentRouteName() == 'totalisator.file.index' || Route::currentRouteName() == 'totalisator.file.create' || Route::currentRouteName() == 'totalisator.file.edit' || Route::currentRouteName() == 'totalisator.file.show' || Route::currentRouteName() == 'totalisator.file.riwayat.index' || Route::currentRouteName() == 'totalisator.file.riwayat.create' || Route::currentRouteName() == 'totalisator.file.riwayat.edit' || Route::currentRouteName() == 'totalisator.file.riwayat.show' || Route::currentRouteName() == 'totalisator.riwayat' || Route::currentRouteName() == 'totalisator.riwayat_show' ? 'active' : '' }}">
                                    <a class="nav-link" href="{{ url('/stok/totalisator') }}"><i
                                            class="fas fa-thermometer-full"></i><span>Totalisator</i></span></a>
                                </li>
                            @endif

                            @if (Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Manajer / Penanggung Jawab' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Super Admin' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Supervisor' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'IT' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Staff IT' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Komisaris' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur Utama' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Operator')
                                <li
                                    class="dropdown {{ Route::currentRouteName() == 'setoran.open' ||Route::currentRouteName() == 'setoran.open.create' ||Route::currentRouteName() == 'setoran.open.store' ||Route::currentRouteName() == 'setoran.open.show' ||Route::currentRouteName() == 'setoran.open.edit' ||Route::currentRouteName() == 'setoran.open.update' ||Route::currentRouteName() == 'setoran.open.update.status' ||Route::currentRouteName() == 'setoran.open.delete' ||Route::currentRouteName() == 'setoran.open.detail' ||Route::currentRouteName() == 'setoran.open.detail.create' ||Route::currentRouteName() == 'setoran.open.detail.create.api' ||Route::currentRouteName() == 'setoran.open.detail.store' ||Route::currentRouteName() == 'setoran.open.detail.show' ||Route::currentRouteName() == 'setoran.open.detail.edit' ||Route::currentRouteName() == 'setoran.open.detail.update' ||Route::currentRouteName() == 'setoran.open.detail.delete' ||Route::currentRouteName() == 'setoran.penitipan' ||Route::currentRouteName() == 'setoran.penitipan.show' ||Route::currentRouteName() == 'setoran.penitipan.update_closing' ||Route::currentRouteName() == 'setoran.penitipan.index_penitipan' ||Route::currentRouteName() == 'setoran.penitipan.create' ||Route::currentRouteName() == 'setoran.penitipan.store' ||Route::currentRouteName() == 'setoran.penitipan.show_penitipan' ||Route::currentRouteName() == 'setoran.penitipan.edit' ||Route::currentRouteName() == 'setoran.penitipan.update' ||Route::currentRouteName() == 'setoran.penitipan.update_confirmation' ||Route::currentRouteName() == 'setoran.penitipan.delete' ||Route::currentRouteName() == 'setoran.penitipan.file.index' ||Route::currentRouteName() == 'setoran.penitipan.file.create' ||Route::currentRouteName() == 'setoran.penitipan.file.store' ||Route::currentRouteName() == 'setoran.penitipan.file.delete' ||Route::currentRouteName() == 'setoran.penitipan.file.download' ||Route::currentRouteName() == 'setoran.closing' ||Route::currentRouteName() == 'setoran.closing.show' ||Route::currentRouteName() == 'setoran.closing.update' ||Route::currentRouteName() == 'setoran.closing.delete' ||Route::currentRouteName() == 'setoran.setoran_bank.index_setoran_bank_penjualan' ||Route::currentRouteName() == 'setoran.setoran_bank.show_setoran_bank_penjualan' ||Route::currentRouteName() == 'setoran.setoran_bank.bank.index' ||Route::currentRouteName() == 'setoran.setoran_bank.bank.create' ||Route::currentRouteName() == 'setoran.setoran_bank.bank.store' ||Route::currentRouteName() == 'setoran.setoran_bank.bank.show' ||Route::currentRouteName() == 'setoran.setoran_bank.bank.edit' ||Route::currentRouteName() == 'setoran.setoran_bank.bank.update_confirmation_0x002' ||Route::currentRouteName() == 'setoran.setoran_bank.bank.update_confirmation_0x003' ||Route::currentRouteName() == 'setoran.setoran_bank.bank.update' ||Route::currentRouteName() == 'setoran.setoran_bank.bank.destroy' ||Route::currentRouteName() == 'setoran.setoran_bank.file.index' ||Route::currentRouteName() == 'setoran.setoran_bank.file.create' ||Route::currentRouteName() == 'setoran.setoran_bank.file.store' ||Route::currentRouteName() == 'setoran.setoran_bank.file.delete' ||Route::currentRouteName() == 'setoran.setoran_bank.file.download'? 'active': '' }}">
                                    <a href="#" class="nav-link has-dropdown"><i class="fas fa-percent"></i>
                                        <span>Setoran</span></a>
                                    <ul class="dropdown-menu">
                                        <li
                                            class="{{ Route::currentRouteName() == 'setoran.open' || Route::currentRouteName() == 'setoran.open.create' || Route::currentRouteName() == 'setoran.open.store' || Route::currentRouteName() == 'setoran.open.show' || Route::currentRouteName() == 'setoran.open.edit' || Route::currentRouteName() == 'setoran.open.update' || Route::currentRouteName() == 'setoran.open.update.status' || Route::currentRouteName() == 'setoran.open.delete' || Route::currentRouteName() == 'setoran.open.detail' || Route::currentRouteName() == 'setoran.open.detail.create' || Route::currentRouteName() == 'setoran.open.detail.create.api' || Route::currentRouteName() == 'setoran.open.detail.store' || Route::currentRouteName() == 'setoran.open.detail.show' || Route::currentRouteName() == 'setoran.open.detail.edit' || Route::currentRouteName() == 'setoran.open.detail.update' || Route::currentRouteName() == 'setoran.open.detail.delete' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ url('/setoran/open-penjualan') }}"><span>Open
                                                    Penjualan</span></a>
                                        </li>
                                        <li
                                            class="{{ Route::currentRouteName() == 'setoran.penitipan' ||Route::currentRouteName() == 'setoran.penitipan.show' ||Route::currentRouteName() == 'setoran.penitipan.update_closing' ||Route::currentRouteName() == 'setoran.penitipan.index_penitipan' ||Route::currentRouteName() == 'setoran.penitipan.create' ||Route::currentRouteName() == 'setoran.penitipan.store' ||Route::currentRouteName() == 'setoran.penitipan.show_penitipan' ||Route::currentRouteName() == 'setoran.penitipan.edit' ||Route::currentRouteName() == 'setoran.penitipan.update' ||Route::currentRouteName() == 'setoran.penitipan.update_confirmation' ||Route::currentRouteName() == 'setoran.penitipan.delete' ||Route::currentRouteName() == 'setoran.penitipan.file.index' ||Route::currentRouteName() == 'setoran.penitipan.file.create' ||Route::currentRouteName() == 'setoran.penitipan.file.store' ||Route::currentRouteName() == 'setoran.penitipan.file.delete' ||Route::currentRouteName() == 'setoran.penitipan.file.download'? 'active': '' }}">
                                            <a class="nav-link"
                                                href="{{ url('/setoran/penitipan-setoran') }}"><span>Penitipan
                                                    Setoran</span></a>
                                        </li>
                                        <li
                                            class="{{ Route::currentRouteName() == 'setoran.closing' || Route::currentRouteName() == 'setoran.closing.show' || Route::currentRouteName() == 'setoran.closing.update' || Route::currentRouteName() == 'setoran.closing.delete' ? 'active' : '' }}">
                                            <a class="nav-link"
                                                href="{{ url('/setoran/closing-penjualan') }}"><span>Closing
                                                    Penjualan</span></a>
                                        </li>
                                        <li
                                            class="{{ Route::currentRouteName() == 'setoran.setoran_bank.index_setoran_bank_penjualan' ||Route::currentRouteName() == 'setoran.setoran_bank.show_setoran_bank_penjualan' ||Route::currentRouteName() == 'setoran.setoran_bank.bank.index' ||Route::currentRouteName() == 'setoran.setoran_bank.bank.create' ||Route::currentRouteName() == 'setoran.setoran_bank.bank.store' ||Route::currentRouteName() == 'setoran.setoran_bank.bank.show' ||Route::currentRouteName() == 'setoran.setoran_bank.bank.edit' ||Route::currentRouteName() == 'setoran.setoran_bank.bank.update_confirmation_0x002' ||Route::currentRouteName() == 'setoran.setoran_bank.bank.update_confirmation_0x003' ||Route::currentRouteName() == 'setoran.setoran_bank.bank.update' ||Route::currentRouteName() == 'setoran.setoran_bank.bank.destroy' ||Route::currentRouteName() == 'setoran.setoran_bank.file.index' ||Route::currentRouteName() == 'setoran.setoran_bank.file.create' ||Route::currentRouteName() == 'setoran.setoran_bank.file.store' ||Route::currentRouteName() == 'setoran.setoran_bank.file.delete' ||Route::currentRouteName() == 'setoran.setoran_bank.file.download'? 'active': '' }}">
                                            <a class="nav-link" href="{{ url('/setoran/setoran-bank') }}"><span>Setoran
                                                    Bank</span></a>
                                        </li>
                                    </ul>
                                </li>
                            @endif

                            @if (Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Manajer / Penanggung Jawab' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Super Admin')
                                <li
                                    class="dropdown {{ Route::currentRouteName() == 'menu.artikel' ||Route::currentRouteName() == 'kategori.index' ||Route::currentRouteName() == 'kategori.create' ||Route::currentRouteName() == 'kategori.store' ||Route::currentRouteName() == 'kategori.show' ||Route::currentRouteName() == 'kategori.edit' ||Route::currentRouteName() == 'kategori.update' ||Route::currentRouteName() == 'kategori.delete' ||Route::currentRouteName() == 'tag.index' ||Route::currentRouteName() == 'tag.create' ||Route::currentRouteName() == 'tag.store' ||Route::currentRouteName() == 'tag.show' ||Route::currentRouteName() == 'tag.edit' ||Route::currentRouteName() == 'tag.update' ||Route::currentRouteName() == 'tag.delete' ||Route::currentRouteName() == 'post.index' ||Route::currentRouteName() == 'post.index' ||Route::currentRouteName() == 'post.create' ||Route::currentRouteName() == 'post.store' ||Route::currentRouteName() == 'post.show' ||Route::currentRouteName() == 'post.edit' ||Route::currentRouteName() == 'post.update' ||Route::currentRouteName() == 'post.delete' ||Route::currentRouteName() == 'file.post.index' ||Route::currentRouteName() == 'file.post.create' ||Route::currentRouteName() == 'file.post.store' ||Route::currentRouteName() == 'file.post.download' ||Route::currentRouteName() == 'file.post.show' ||Route::currentRouteName() == 'file.post.edit' ||Route::currentRouteName() == 'file.post.update' ||Route::currentRouteName() == 'file.post.delete'? 'active': '' }}">
                                    <a href="#" class="nav-link has-dropdown"><i class="fas fa-newspaper"></i>
                                        <span>Artikel</span></a>
                                    <ul class="dropdown-menu">
                                        <li
                                            class="{{ Route::currentRouteName() == 'kategori.index' || Route::currentRouteName() == 'kategori.create' || Route::currentRouteName() == 'kategori.store' || Route::currentRouteName() == 'kategori.show' || Route::currentRouteName() == 'kategori.edit' || Route::currentRouteName() == 'kategori.update' || Route::currentRouteName() == 'kategori.delete' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ url('/artikel/kategori') }}">Kategori</a>
                                        </li>
                                        <li
                                            class="{{ Route::currentRouteName() == 'tag.index' || Route::currentRouteName() == 'tag.create' || Route::currentRouteName() == 'tag.store' || Route::currentRouteName() == 'tag.show' || Route::currentRouteName() == 'tag.edit' || Route::currentRouteName() == 'tag.update' || Route::currentRouteName() == 'tag.delete' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ url('/artikel/tag') }}">Tag</a>
                                        </li>
                                        <li
                                            class="{{ Route::currentRouteName() == 'post.index' || Route::currentRouteName() == 'post.index' || Route::currentRouteName() == 'post.create' || Route::currentRouteName() == 'post.store' || Route::currentRouteName() == 'post.show' || Route::currentRouteName() == 'post.edit' || Route::currentRouteName() == 'post.update' || Route::currentRouteName() == 'post.delete' || Route::currentRouteName() == 'file.post.index' || Route::currentRouteName() == 'file.post.create' || Route::currentRouteName() == 'file.post.store' || Route::currentRouteName() == 'file.post.download' || Route::currentRouteName() == 'file.post.show' || Route::currentRouteName() == 'file.post.edit' || Route::currentRouteName() == 'file.post.update' || Route::currentRouteName() == 'file.post.delete' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ url('/artikel/post') }}">Post</a>
                                        </li>
                                    </ul>
                                </li>
                            @endif

                            @if (Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Manajer / Penanggung Jawab' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Komisaris' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur Utama' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Super Admin' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Supervisor' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur')
                                <li
                                    class="dropdown {{ Route::currentRouteName() == 'rekap-pajak.index' || Route::currentRouteName() == 'rekap-pajak.show' || Route::currentRouteName() == 'margin.index' || Route::currentRouteName() == 'financial.petty-cash' || Route::currentRouteName() == 'petty-cash.show' || Route::currentRouteName() == 'financial.petty-cash.file' || Route::currentRouteName() == 'petty-cash.file.create' || Route::currentRouteName() == 'petty-cash.file.show' || Route::currentRouteName() == 'petty-cash.file.edit' ? 'active' : '' }}">
                                    <a href="#" class="nav-link has-dropdown"><i class="fas fa-file"></i>
                                        <span>Financial</span></a>
                                    <ul class="dropdown-menu">
                                        <li
                                            class="{{ Route::currentRouteName() == 'financial.petty-cash' || Route::currentRouteName() == 'petty-cash.show' || Route::currentRouteName() == 'financial.petty-cash.file' || Route::currentRouteName() == 'petty-cash.file.create' || Route::currentRouteName() == 'petty-cash.file.show' || Route::currentRouteName() == 'petty-cash.file.edit' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ url('/financial/petty-cash') }}">Petty Cash</a>
                                        </li>
                                        <li
                                            class="{{ Route::currentRouteName() == 'rekap-pajak.index' || Route::currentRouteName() == 'rekap-pajak.show' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ url('/financial/rekap-pajak') }}">Rekap
                                                Pajak</a>
                                        </li>
                                        <li class="{{ Route::currentRouteName() == 'margin.index' ? 'active' : '' }}"><a
                                                class="nav-link" href="{{ url('/financial/margin') }}">Margin</a></li>
                                        <li class="{{ Route::currentRouteName() == 'laba-rugi' ? 'active' : '' }}"><a
                                                class="nav-link" href="{{ url('/financial/laba-rugi') }}">Laba Rugi</a>
                                        </li>
                                        <li class="{{ Route::currentRouteName() == 'neraca' ? 'active' : '' }}"><a
                                                class="nav-link" href="{{ url('/financial/neraca') }}">Neraca</a></li>
                                        <li class="{{ Route::currentRouteName() == 'buku-besar' ? 'active' : '' }}"><a
                                                class="nav-link" href="{{ url('/financial/buku-besar') }}">Buku Besar</a>
                                        </li>
                                        <li class="{{ Route::currentRouteName() == 'arus-kas' ? 'active' : '' }}"><a
                                                class="nav-link" href="{{ url('/financial/arus-kas') }}">Arus Kas</a>
                                        </li>
                                        <li class="{{ Route::currentRouteName() == 'perubahan-modal' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ url('/financial/perubahan-modal') }}">Perubahan
                                                Modal</a>
                                        </li>
                                    </ul>
                                </li>
                            @endif

                            @if (Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Manajer / Penanggung Jawab' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Komisaris' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur Utama' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Operator' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Supervisor' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Super Admin' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur')
                                <li
                                    class="dropdown {{ Route::currentRouteName() == 'jadwal-kerja.index' || Route::currentRouteName() == 'jadwal-kerja.upload_file.template' || Route::currentRouteName() == 'jadwal-kerja.upload_file' || Route::currentRouteName() == 'jadwal-kerja.upload_file.store' || Route::currentRouteName() == 'jadwal-kerja.upload_file.delete' || Route::currentRouteName() == 'jadwal-kerja.qr' || Route::currentRouteName() == 'absensi.index' || Route::currentRouteName() == 'laporan-absensi.index' ? 'active' : '' }}">
                                    <a href="#" class="nav-link has-dropdown"><i class="fas fa-calendar"></i>
                                        <span>Jadwal & Absensi</span></a>
                                    <ul class="dropdown-menu">
                                        <li
                                            class="{{ Route::currentRouteName() == 'jadwal-kerja.index' || Route::currentRouteName() == 'jadwal-kerja.upload_file.template' || Route::currentRouteName() == 'jadwal-kerja.upload_file' || Route::currentRouteName() == 'jadwal-kerja.upload_file.store' || Route::currentRouteName() == 'jadwal-kerja.upload_file.delete' || Route::currentRouteName() == 'jadwal-kerja.qr' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ route('jadwal-kerja.index') }}">Penjadwalan
                                                Pegawai</span></a>
                                        </li>
                                        <li class="{{ Route::currentRouteName() == 'absensi.index' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ route('absensi.index') }}">Absensi</span></a>
                                        </li>
                                        <li
                                            class="{{ Route::currentRouteName() == 'laporan-absensi.index' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ route('laporan-absensi.index') }}">Laporan
                                                Rekap</span></a>
                                        </li>
                                    </ul>
                                </li>
                            @endif

                            @if (Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Manajer / Penanggung Jawab' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Komisaris' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur Utama' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Super Admin' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Supervisor' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur')
                                <li
                                    class="dropdown {{ Route::currentRouteName() == 'spbu.index' ||Route::currentRouteName() == 'spbu.create' ||Route::currentRouteName() == 'spbu.show' ||Route::currentRouteName() == 'spbu.edit' ||Route::currentRouteName() == 'divisi.index' ||Route::currentRouteName() == 'divisi.create' ||Route::currentRouteName() == 'divisi.show' ||Route::currentRouteName() == 'divisi.edit' ||Route::currentRouteName() == 'hari.index' ||Route::currentRouteName() == 'hari.create' ||Route::currentRouteName() == 'hari.show' ||Route::currentRouteName() == 'hari.edit' ||Route::currentRouteName() == 'jam_kerja.index' ||Route::currentRouteName() == 'jam_kerja.create' ||Route::currentRouteName() == 'jam_kerja.show' ||Route::currentRouteName() == 'jam_kerja.edit' ||Route::currentRouteName() == 'level.index' ||Route::currentRouteName() == 'level.create' ||Route::currentRouteName() == 'level.show' ||Route::currentRouteName() == 'level.edit' ||Route::currentRouteName() == 'jabatan.index' ||Route::currentRouteName() == 'jabatan.create' ||Route::currentRouteName() == 'jabatan.show' ||Route::currentRouteName() == 'jabatan.edit' ||Route::currentRouteName() == 'pajak_pembelian_lib.index' ||Route::currentRouteName() == 'pajak_pembelian_lib.create' ||Route::currentRouteName() == 'pajak_pembelian_lib.show' ||Route::currentRouteName() == 'pajak_pembelian_lib.edit' ||Route::currentRouteName() == 'import.index' ||Route::currentRouteName() == 'menu.konfigurasi'? 'active': '' }}">
                                    <a href="#" class="nav-link has-dropdown"><i class="fas fa-wrench"></i>
                                        <span>Konfigurasi</span></a>
                                    <ul class="dropdown-menu">
                                        <li
                                            class="{{ Route::currentRouteName() == 'spbu.index' || Route::currentRouteName() == 'spbu.create' || Route::currentRouteName() == 'spbu.show' || Route::currentRouteName() == 'spbu.edit' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ url('/konfigurasi/spbu') }}">SPBU</span></a>
                                        </li>
                                        <li
                                            class="{{ Route::currentRouteName() == 'divisi.index' || Route::currentRouteName() == 'divisi.create' || Route::currentRouteName() == 'divisi.show' || Route::currentRouteName() == 'divisi.edit' ? 'active' : '' }}">
                                            <a class="nav-link"
                                                href="{{ url('/konfigurasi/divisi') }}">Divisi</span></a>
                                        </li>
                                        <li
                                            class="{{ Route::currentRouteName() == 'level.index' || Route::currentRouteName() == 'level.create' || Route::currentRouteName() == 'level.show' || Route::currentRouteName() == 'level.edit' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ url('/konfigurasi/level') }}">Level</span></a>
                                        </li>
                                        <li
                                            class="{{ Route::currentRouteName() == 'jabatan.index' || Route::currentRouteName() == 'jabatan.create' || Route::currentRouteName() == 'jabatan.show' || Route::currentRouteName() == 'jabatan.edit' ? 'active' : '' }}">
                                            <a class="nav-link"
                                                href="{{ url('/konfigurasi/jabatan') }}">Jabatan</span></a>
                                        </li>
                                        <li
                                            class="{{ Route::currentRouteName() == 'pajak_pembelian_lib.index' || Route::currentRouteName() == 'pajak_pembelian_lib.create' || Route::currentRouteName() == 'pajak_pembelian_lib.show' || Route::currentRouteName() == 'pajak_pembelian_lib.edit' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ url('/konfigurasi/pajak') }}">Pajak</span></a>
                                        </li>
                                        <li
                                            class="{{ Route::currentRouteName() == 'hari.index' || Route::currentRouteName() == 'hari.create' || Route::currentRouteName() == 'hari.show' || Route::currentRouteName() == 'hari.edit' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ url('/konfigurasi/hari') }}">Hari</span></a>
                                        </li>
                                        <li
                                            class="{{ Route::currentRouteName() == 'jam_kerja.index' || Route::currentRouteName() == 'jam_kerja.create' || Route::currentRouteName() == 'jam_kerja.show' || Route::currentRouteName() == 'jam_kerja.edit' ? 'active' : '' }}">
                                            <a class="nav-link" href="{{ url('/konfigurasi/jam_kerja') }}">Jam
                                                Kerja</span></a>
                                        </li>
                                        <li class="{{ Route::currentRouteName() == 'import.index' ? 'active' : '' }}"><a
                                                class="nav-link" href="{{ url('/konfigurasi/import') }}">Import
                                                Excel</span></a></li>
                                    </ul>
                                </li>
                            @endif

                            @if (Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Manajer / Penanggung Jawab' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Operator' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Keamanan' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Supervisor' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Kebersihan' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'IT' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Staff IT' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Super Admin' ||
                                    Auth::user()->member()->first()->jabatan()->first()->level()->first()->nama_level == 'Direktur')
                                <li class="{{ Route::currentRouteName() == 'menu.kehadiran' ? 'active' : '' }}"><a
                                        class="nav-link" href="{{ route('menu.kehadiran') }}"><i
                                            class="fas fa-calendar"></i><span>Kehadiran</span></a></li>
                            @endif
                        @endauth
                    </ul>
                </aside>
            </div>
            <div class="main-content">
                <section class="section">
                    @yield('content')
                </section>
            </div>
            <footer class="main-footer">
                <div class="footer-left">
                    SPBU <div class="bullet"></div> {{ now()->year }} Sistem Monitoring
                </div>
            </footer>
        </div>
    </div>
    @stack('scripts')
</body>

</html>
