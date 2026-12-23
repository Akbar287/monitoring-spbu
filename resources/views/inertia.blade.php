<!doctype html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">

<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="csrf-token" content="{{ csrf_token() }}" />

    @include('layouts.metadata')

    @include('layouts.theme')

    <!-- Stisla + FontAwesome (hasil build Mix) & tema bersama -->
    <link href="{{ asset('css/app.css') }}" rel="stylesheet">
    <link href="{{ asset('css/theme.css') }}?v={{ filemtime(public_path('css/theme.css')) }}" rel="stylesheet">
    <link href="{{ asset('css/studio.css') }}?v={{ filemtime(public_path('css/studio.css')) }}" rel="stylesheet">
    <link href="{{ asset('css/records.css') }}?v={{ filemtime(public_path('css/records.css')) }}" rel="stylesheet">

    <!-- Fonts -->
    <link rel="preconnect" href="https://fonts.bunny.net">
    <link href="https://fonts.bunny.net/css?family=plus-jakarta-sans:400,500,600,700,800&display=swap"
        rel="stylesheet" />

    @viteReactRefresh
    @vite('resources/js/inertia/app.jsx')
    @inertiaHead
</head>

<body>
    @include('layouts.brand')
    @inertia
</body>

</html>
