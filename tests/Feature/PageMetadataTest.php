<?php

namespace Tests\Feature;

use App\Http\Middleware\HandleInertiaRequests;
use App\Models\Kategori;
use App\Models\Post;
use App\Models\Tag;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Tests\TestCase;

class PageMetadataTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->withoutVite();
        config([
            'app.name' => 'Monitoring SPBU',
            'database.default' => 'sqlite',
            'database.connections.sqlite.database' => ':memory:',
            'database.connections.sqlite.url' => null,
        ]);
        DB::purge('sqlite');
        Schema::disableForeignKeyConstraints();
        foreach (['member', 'post', 'kategori', 'tag', 'kategori_post', 'tag_post'] as $table) {
            (require glob(database_path('migrations/*_create_'.$table.'_table.php'))[0])->up();
        }
    }

    public function test_portal_includes_an_embedded_svg_and_canonical_before_javascript(): void
    {
        $response = $this->get('/?utm_source=mobile&page=1')->assertOk()
            ->assertSee('name="robots" content="index, follow"', false)
            ->assertSee('property="og:type" content="website"', false)
            ->assertSee('rel="canonical" href="'.url('/').'"', false)
            ->assertSee('name="twitter:card" content="summary"', false);

        $this->assertSame(1, substr_count($response->getContent(), '<title '));
        $this->assertSame(1, preg_match('/href="data:image\/svg\+xml,([^"]+)"/', $response->getContent(), $match));
        $svg = rawurldecode($match[1]);
        $this->assertSame(trim(file_get_contents(public_path('favicon.svg'))), $svg);
        $this->assertSame('svg', simplexml_load_string($svg)->getName());
        $this->get('/favicon.ico')->assertRedirect('/favicon.svg');
    }

    public function test_article_preview_escapes_title_and_summarizes_text_in_html_and_inertia(): void
    {
        $post = Post::create([
            'member_id' => (string) Str::uuid(),
            'title' => 'Jam layanan "Baru" & informasi',
            'content' => '<p>Buka <b>setiap hari</b>.</p><p>Bensin &amp; solar.</p>',
            'active' => true,
        ]);
        $url = route('welcome.show', $post);
        $this->get($url.'?ref=share')->assertOk()
            ->assertSee('<title inertia>'.e($post->title).' — Monitoring SPBU</title>', false)
            ->assertSee('property="og:type" content="article"', false)
            ->assertSee('name="description" content="Buka setiap hari. Bensin &amp; solar."', false)
            ->assertSee('rel="canonical" href="'.$url.'"', false);
        $this->get($url, [
            'X-Inertia' => 'true',
            'X-Inertia-Version' => (new HandleInertiaRequests)->version(Request::create('/')),
        ])->assertOk()->assertJsonPath('props.seo.meta.og:title', $post->title.' — Monitoring SPBU');

        $post->update(['active' => false]);
        $this->get($url)->assertOk()->assertSee('noindex, nofollow')->assertDontSee('property="og:title"', false);
    }

    public function test_public_archives_use_their_labels_and_keep_only_page_in_the_canonical(): void
    {
        $category = Kategori::create(['nama_kategori' => 'BBM', 'detail' => '<p>Informasi BBM</p>']);
        $url = route('welcome.kategori', $category);
        $this->get($url.'?ref=home&page=2')->assertOk()
            ->assertSee('Kategori BBM · Halaman 2 — Monitoring SPBU')
            ->assertSee('name="description" content="Informasi BBM"', false)
            ->assertSee('rel="canonical" href="'.$url.'?page=2"', false);

        $tag = Tag::create(['nama_tag' => 'Layanan']);
        $this->get(route('welcome.tag', $tag))->assertOk()
            ->assertSee('property="og:title" content="Topik Layanan — Monitoring SPBU"', false);
    }

    public function test_login_does_not_inherit_public_metadata(): void
    {
        $this->get('/login')->assertOk()->assertSee('<title inertia>Masuk — Monitoring SPBU</title>', false)
            ->assertSee('name="robots" content="noindex, nofollow"', false)
            ->assertDontSee('rel="canonical"', false)->assertDontSee('property="og:url"', false)
            ->assertSee('data:image/svg+xml,', false);
    }
}
