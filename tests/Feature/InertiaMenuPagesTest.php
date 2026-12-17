<?php

namespace Tests\Feature;

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\UserLogin;
use App\Support\Navigation;
use Illuminate\Http\Request;
use Tests\TestCase;

class InertiaMenuPagesTest extends TestCase
{
    /**
     * Semua halaman menu yang sudah dimigrasi ke Inertia harus merender
     * root template dengan payload data-page (bukan error / Blade lama).
     * Test ini read-only terhadap database.
     */
    public function test_menu_pages_render_inertia(): void
    {
        $user = UserLogin::first();
        $this->assertNotNull($user, 'Butuh minimal satu user di database untuk test ini.');

        $pages = ['/master', '/procurement', '/stok', '/tera', '/setoran', '/artikel', '/financial', '/jadwal_absensi', '/konfigurasi'];

        foreach ($pages as $page) {
            $response = $this->actingAs($user)->get($page);
            $response->assertOk();
            $response->assertSee('data-page', false);
        }
    }

    public function test_procurement_navigation_and_forms_are_registered_for_inertia(): void
    {
        $menu = collect(Navigation::for('Penanggung Jawab'))->firstWhere('label', 'Procurement');

        $this->assertSame(
            ['Ringkasan', 'Kitir', 'Perencanaan', 'MS2', 'Pembayaran', 'Pengiriman'],
            array_column($menu['children'], 'label')
        );

        $props = (new HandleInertiaRequests)->share(Request::create('/procurement/kitir'));
        $routes = array_column($props['spa']['routes'], 'inertia', 'uri');

        foreach ($menu['children'] as $item) {
            $this->assertTrue($routes[parse_url($item['url'], PHP_URL_PATH)] ?? false, $item['url']);
        }

        foreach ([
            '/procurement/kitir/create',
            '/procurement/kitir/{kitir}/edit',
            '/procurement/kitir/{kitir}/produk/create',
            '/procurement/perencanaan/{rencana}/produk/create',
            '/procurement/perencanaan/{rencana}/produk/{detail}/edit',
        ] as $uri) {
            $this->assertTrue($routes[$uri] ?? false, $uri);
        }
    }
}
