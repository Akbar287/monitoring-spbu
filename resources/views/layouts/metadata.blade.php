@php
    $seo = $page['props']['seo'] ?? \App\Support\PageMetadata::forRequest(request());
    $brandSvg = trim(file_get_contents(public_path('favicon.svg')));
@endphp
<title inertia>{{ $seo['title'] }}</title>
<meta name="application-name" content="{{ $seo['site'] }}">
@foreach ($seo['meta'] as $key => $value)
    <meta inertia="{{ $key }}" {{ str_starts_with($key, 'og:') ? 'property' : 'name' }}="{{ $key }}" content="{{ $value }}">
@endforeach
@if ($seo['canonical'])
    <link inertia="canonical" rel="canonical" href="{{ $seo['canonical'] }}">
@endif
<link rel="icon" type="image/svg+xml" sizes="any" href="{{ asset('favicon.svg') }}">
<link rel="icon" type="image/svg+xml" sizes="any" href="data:image/svg+xml,{{ rawurlencode($brandSvg) }}">
