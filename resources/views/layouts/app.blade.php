<!doctype html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">

<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />

    <!-- CSRF Token -->
    <meta name="csrf-token" content="{{ csrf_token() }}" />

    <!-- General Info -->
    <meta name="nama" content="{{ auth()->user()?->member?->ktp?->nama }}" />
    <meta name="route" content="{{ Route::currentRouteName() }}" />
    <meta name="id_user" content="{{ auth()->user()?->member_id }}" />

    @include('layouts.metadata')

    @include('layouts.theme')

    <!-- Scripts -->
    <script src="{{ asset('js/app.js') }}" defer></script>
    <!-- Styles -->
    <link href="{{ asset('css/app.css') }}" rel="stylesheet">

    <!-- Fonts -->
    <link rel="preconnect" href="https://fonts.bunny.net">
    <link href="https://fonts.bunny.net/css?family=plus-jakarta-sans:400,500,600,700,800&display=swap"
        rel="stylesheet" />

    <!-- Google Chart -->
    <script type="text/javascript" src="https://www.gstatic.com/charts/loader.js"></script>

    <!-- Dashboard / menu-tile shared styles -->
    <link href="{{ asset('css/theme.css') }}?v={{ filemtime(public_path('css/theme.css')) }}" rel="stylesheet">
    <link href="{{ asset('css/studio.css') }}?v={{ filemtime(public_path('css/studio.css')) }}" rel="stylesheet">
    <link href="{{ asset('css/records.css') }}?v={{ filemtime(public_path('css/records.css')) }}" rel="stylesheet">
</head>

<body>
    @include('layouts.brand')
    <div id="app">
        @php
            $palette = \App\Support\PagePalette::forUri(request()->route()?->uri() ?? '');
        @endphp
        <div class="main-wrapper" style="--page-hue: {{ $palette['primary'] }}; --page-glow: {{ $palette['secondary'] }}">
            <div class="page-lights" aria-hidden="true"></div>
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
                        <div class="theme-picker" role="group" aria-label="Tema tampilan">
                            @foreach (['light' => ['Terang', 'sun'], 'dark' => ['Gelap', 'moon'], 'system' => ['Sistem', 'desktop']] as $mode => [$label, $icon])
                                <button type="button" data-theme-choice="{{ $mode }}" title="{{ $label }}" aria-label="{{ $label }}">
                                    <i class="fas fa-{{ $icon }}"></i>
                                </button>
                            @endforeach
                        </div>
                        @if(app(\App\Support\MenuAccess::class)->web('profil'))
                        <a href="{{ url('/profil') }}" class="nav-link nav-link-lg nav-link-user">
                            <img alt="profile"
                                src="{{ asset('/storage/profile_img/' . auth()->user()?->member?->avatar) }}"
                                class="rounded-circle mr-1">
                        </a>
                        @endif
                        @if(app(\App\Support\MenuAccess::class)->web('notifikasi'))
                        <a href="{{ url('/notifikasi') }}" class="nav-link nav-link-lg nav-link-user">
                            <i class="fas fa-bell"></i>
                        </a>
                        @endif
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
                        <a href="{{ url('/home') }}" class="station-brand"><svg width="36" height="36" aria-hidden="true"><use href="#spbu-mark"/></svg> SPBU</a>
                    </div>
                    <div class="sidebar-brand sidebar-brand-sm">
                        <a href="{{ url('/home') }}" aria-label="SPBU" class="station-brand"><svg width="36" height="36" aria-hidden="true"><use href="#spbu-mark"/></svg></a>
                    </div>
                    @php
                        $levelMenu = \App\Support\Peran::level(auth()->user());
                        $aktif = fn ($item) => request()->url() === $item['url']
                            || (empty($item['exact']) && str_starts_with(request()->url(), $item['url'] . '/'));
                    @endphp
                    <ul class="sidebar-menu">
                        <li class="menu-header">{{ auth()->check() ? ($levelMenu ?? 'Tanpa jabatan') : 'Menu Utama' }}</li>
                        @foreach (\App\Support\Navigation::for($levelMenu) as $item)
                            @if (!empty($item['children']))
                                <li @class(['dropdown', 'active' => collect($item['children'])->contains($aktif)])>
                                    <a href="#" class="nav-link has-dropdown">
                                        <i class="fas fa-{{ $item['icon'] }}"></i><span>{{ $item['label'] }}</span>
                                    </a>
                                    <ul class="dropdown-menu">
                                        @foreach ($item['children'] as $child)
                                            <li @class(['active' => $aktif($child)])>
                                                <a class="nav-link" href="{{ $child['url'] }}">{{ $child['label'] }}</a>
                                            </li>
                                        @endforeach
                                    </ul>
                                </li>
                            @else
                                <li @class(['active' => $aktif($item)])>
                                    <a class="nav-link" href="{{ $item['url'] }}">
                                        <i class="fas fa-{{ $item['icon'] }}"></i><span>{{ $item['label'] }}</span>
                                    </a>
                                </li>
                            @endif
                        @endforeach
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
    @vite('resources/js/legacyRecords.js')
    @stack('scripts')
</body>

</html>
