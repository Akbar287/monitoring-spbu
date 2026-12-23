<?php

namespace App\Support;

use Illuminate\Http\Request;
use Illuminate\Support\Str;

final class PageMetadata
{
    public static function forRequest(Request $request): array
    {
        $site = trim((string) config('app.name'));
        if ($site === '' || $site === 'Laravel') {
            $site = 'Monitoring SPBU';
        }

        $title = '';
        $description = 'Sistem pengelolaan stok BBM, pengiriman, penerimaan, dan laporan penjualan SPBU.';
        $public = false;
        $type = 'website';
        $page = 1;

        if ($request->routeIs('welcome', 'welcome.kategori', 'welcome.tag', 'welcome.user')) {
            $public = true;
            $page = max(1, $request->integer('page', 1));
            $title = 'Portal Informasi';
            $description = 'Baca pengumuman resmi, artikel, dan informasi terbaru tentang kegiatan dan layanan SPBU.';

            if ($category = $request->route('kategori')) {
                $title = 'Kategori '.$category->nama_kategori;
                $description = self::excerpt($category->detail) ?: 'Artikel dan pengumuman SPBU dalam kategori '.$category->nama_kategori.'.';
            } elseif ($tag = $request->route('tag')) {
                $title = 'Topik '.$tag->nama_tag;
                $description = 'Kumpulan artikel dan pengumuman SPBU tentang '.$tag->nama_tag.'.';
            } elseif ($member = $request->route('member')) {
                $author = $member->ktp?->nama ?? 'Anonim';
                $title = 'Artikel oleh '.$author;
                $description = 'Daftar artikel dan pengumuman dari '.$author.' di portal informasi SPBU.';
            }
        } elseif ($request->routeIs('welcome.show')) {
            $post = $request->route('post');
            if (filter_var($post->active, FILTER_VALIDATE_BOOLEAN)) {
                $public = true;
                $type = 'article';
                $title = $post->title;
                $description = self::excerpt($post->content) ?: $title;
            }
        } elseif ($request->routeIs('login')) {
            $title = 'Masuk';
            $description = 'Masuk ke '.$site.' untuk mengakses layanan operasional sesuai jabatan Anda.';
        }

        $canonical = $public ? url()->current().($page > 1 ? '?page='.$page : '') : null;
        $title = Str::squish($title).($page > 1 ? ' · Halaman '.$page : '');
        $title = $title === '' ? $site : $title.' — '.$site;
        $meta = [
            'description' => $description,
            'robots' => $public ? 'index, follow' : 'noindex, nofollow',
        ];
        if ($public) {
            $meta += [
                'og:site_name' => $site,
                'og:locale' => 'id_ID',
                'og:type' => $type,
                'og:title' => $title,
                'og:description' => $description,
                'og:url' => $canonical,
                'twitter:card' => 'summary',
                'twitter:title' => $title,
                'twitter:description' => $description,
            ];
        }

        return compact('site', 'title', 'canonical', 'meta');
    }

    private static function excerpt(?string $html): string
    {
        $text = strip_tags(str_replace(['</p>', '<br>', '<br/>', '<br />'], ' ', $html ?? ''));

        return Str::limit(Str::squish(html_entity_decode($text, ENT_QUOTES | ENT_HTML5, 'UTF-8')), 155, '…');
    }
}
