<?php

$url = rtrim(trim((string) env('ATG_URL')), '/');

return [
    'base_url' => $url === '' ? null : $url.'/api',

    'tanks' => [
        1 => ['product' => 5, 'name' => 'Pertamax'],
        2 => ['product' => 1, 'name' => 'Pertalite'],
        3 => ['product' => 2, 'name' => 'Pertalite 2'],
        4 => ['product' => 3, 'name' => 'Bio Solar'],
        5 => ['product' => 1, 'name' => 'Bio Solar 2'],
    ],
];
