import { useEffect } from 'react';
import PageHead from '../Components/PageHead';
import PageSurface from '../Components/PageSurface';
import BrandMark from '../Components/BrandMark';
import { router, usePage } from '@inertiajs/react';
import { isInertiaUrl, localUrl } from '../lib/inertiaRoutes';
import Station from '../Components/Station';
import ThemeSwitch from '../Components/ThemeSwitch';

export default function PublicLayout({ title, heroTitle, heroSubtitle, children }) {
    const { spa } = usePage().props;
    const spaRoutes = spa?.routes || [];

    useEffect(() => {
        const onClick = (e) => {
            if (
                e.defaultPrevented ||
                e.button !== 0 ||
                e.metaKey ||
                e.ctrlKey ||
                e.shiftKey ||
                e.altKey
            ) {
                return;
            }

            const target = e.target;
            if (!(target instanceof Element)) return;

            const anchor = target.closest('a[href]');
            if (!anchor || anchor.closest('[data-no-inertia]')) return;
            if (anchor.hasAttribute('download')) return;
            if (anchor.target && anchor.target.toLowerCase() !== '_self') return;

            const href = anchor.getAttribute('href');
            const url = localUrl(href);
            if (!url || !isInertiaUrl(href, spaRoutes)) return;

            const sameDocumentHash =
                url.pathname === window.location.pathname &&
                url.search === window.location.search &&
                url.hash;
            if (sameDocumentHash) return;

            e.preventDefault();
            router.visit(url.pathname + url.search + url.hash, {
                preserveScroll: url.pathname === window.location.pathname,
            });
        };

        document.addEventListener('click', onClick, true);
        return () => document.removeEventListener('click', onClick, true);
    }, [spaRoutes]);

    return (
        <>
            <PageHead />
            <style dangerouslySetInnerHTML={{ __html: CSS }} />
            <PageSurface className="portal">
                <header className="portal-hero sky-panel">
                    <nav className="portal-nav">
                        <a href="/" className="station-brand"><BrandMark /> SPBU</a>
                        <div className="portal-nav-actions">
                            <ThemeSwitch />
                            <a href="/login" className="sky-cta">Masuk <i className="fas fa-arrow-right" /></a>
                        </div>
                    </nav>
                    <div className="portal-hero-inner">
                        <div className="portal-copy">
                            <h1>{heroTitle === 'Portal Informasi SPBU'
                                ? <>Portal Informasi <span>SPBU</span></>
                                : heroTitle || 'Portal Informasi SPBU'}</h1>
                            <p>{heroSubtitle || 'Pengumuman dan informasi resmi sistem monitoring SPBU.'}</p>
                            <div className="portal-actions">
                                <a data-no-inertia href="/#artikel" className="sky-cta">Lihat artikel <i className="fas fa-arrow-down" /></a>
                                <a href="/home" className="portal-ghost"><i className="fas fa-chart-line" /> Dashboard</a>
                            </div>
                        </div>
                        <Station />
                    </div>
                </header>
                <main className="portal-main">{children}</main>
            </PageSurface>
        </>
    );
}

const CSS = `
.portal {
    --portal-ink: var(--foreground);
    --portal-muted: var(--muted);
    --portal-copy: var(--body-text);
    --portal-accent: var(--pri);
    --portal-accent-strong: var(--pri-dark);
    --portal-glass: var(--surface);
    --portal-glass-strong: var(--surface);
    --portal-border: var(--border);
    --portal-control-bg: var(--surface-soft);
    --portal-control-border: var(--border);
    --portal-control-hover: var(--surface-soft);
    --portal-inset: inset 0 1px 0 var(--edge);
    --portal-shadow: var(--lift);
    --portal-soft-glow: var(--surface-soft);
    --portal-empty-bg: var(--surface);
    --portal-pagination-bg: var(--surface);
    min-height: 100vh;
    color: var(--portal-ink);
}
@keyframes portal-rise { from { opacity: 0; transform: translateY(12px); } }
.portal-main {
    position: relative;
    z-index: 4;
    max-width: 1200px;
    margin: -54px auto 56px;
    padding: 0 20px;
}
.portal-grid { display: grid; grid-template-columns: minmax(0, 1fr) 320px; gap: 22px; align-items: start; }
.article-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; }
.art-card, .widget, .article-detail, .portal-heading, .featured-article, .section-panel {
    background: var(--portal-glass);
    border: 1px solid var(--portal-border);
    border-radius: 20px;
    padding: 20px;
    box-shadow: var(--portal-shadow), var(--portal-inset);
    backdrop-filter: blur(24px) saturate(1.25);
    -webkit-backdrop-filter: blur(24px) saturate(1.25);
    animation: portal-rise .58s cubic-bezier(.22,1,.36,1) both;
}
.art-card {
    position: relative;
    overflow: hidden;
    transition: transform .2s ease, box-shadow .2s ease, border-color .2s ease;
}
.art-card:after {
    content: "";
    position: absolute;
    inset: auto -30px -70px auto;
    width: 160px;
    height: 160px;
    border-radius: 999px;
    background: radial-gradient(circle, var(--portal-soft-glow), transparent 68%);
}
.art-card:hover {
    transform: translateY(-5px);
    border-color: var(--portal-control-border);
    box-shadow: var(--portal-shadow), var(--portal-inset);
}
.art-ico { width: 46px; height: 46px; border-radius: 14px; display: grid; place-items: center; color: #fff; margin-bottom: 14px; box-shadow: 0 12px 30px rgba(31,36,64,.16); }
.art-title { position: relative; z-index: 1; font-size: 18px; line-height: 1.35; margin: 0 0 10px; }
.art-meta, .detail-meta { display: flex; flex-wrap: wrap; gap: 12px; color: var(--portal-muted); font-size: 13px; margin-bottom: 12px; }
.art-meta a, .detail-meta a { color: var(--portal-accent); }
.art-excerpt { position: relative; z-index: 1; color: var(--portal-copy); min-height: 58px; }
.art-read, .back-btn, .chip { color: var(--portal-accent); font-weight: 800; text-decoration: none; }
.widget { margin-bottom: 18px; }
.widget h5 { margin: 0 0 10px; font-size: 16px; }
.widget p, .tip-list { color: var(--portal-copy); }
.tip-list { padding-left: 0; list-style: none; display: grid; gap: 10px; }
.tip-list li { display: flex; gap: 10px; align-items: flex-start; }
.tip-list i { color: var(--portal-accent); margin-top: 3px; }
.portal-heading { display: flex; gap: 14px; margin-bottom: 18px; }
.ph-ico { width: 42px; height: 42px; border-radius: 14px; background: var(--portal-control-bg); color: var(--portal-accent); display: grid; place-items: center; }
.ph-label { color: var(--portal-muted); font-size: 13px; }
.ph-value { font-size: 22px; font-weight: 800; }
.featured-article {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 190px;
    gap: 22px;
    align-items: center;
    margin-bottom: 18px;
    overflow: hidden;
}
.featured-copy { position: relative; z-index: 1; }
.featured-label {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    color: var(--portal-accent-strong);
    background: var(--portal-control-bg);
    border: 1px solid var(--portal-control-border);
    border-radius: 999px;
    padding: 7px 11px;
    font-size: 12px;
    font-weight: 800;
}
.featured-article h2 {
    margin: 14px 0 10px;
    font-size: clamp(26px, 4vw, 42px);
    line-height: 1.08;
}
.featured-article p {
    color: var(--portal-copy);
    font-size: 16px;
    line-height: 1.7;
    margin: 0 0 18px;
}
.featured-visual {
    min-height: 190px;
    border-radius: 28px;
    display: grid;
    place-items: center;
    color: #fff;
    font-size: 58px;
    background:
        radial-gradient(150px 120px at 28% 22%, rgba(255,255,255,.42), transparent 70%),
        linear-gradient(135deg,#6777ef,#8b4ff0 54%,#ff7a90);
    box-shadow: 0 22px 54px rgba(103,119,239,.30);

}
.portal-section-title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    margin-bottom: 18px;
    padding: 16px 18px;
}
.portal-section-title span {
    color: var(--portal-muted);
    font-size: 12px;
    font-weight: 800;
    text-transform: uppercase;
    letter-spacing: .06em;
}
.portal-section-title h2 {
    margin: 2px 0 0;
    font-size: 24px;
}
.portal-section-title>i {
    width: 42px;
    height: 42px;
    border-radius: 14px;
    display: grid;
    place-items: center;
    color: #fff;
    background: linear-gradient(135deg,#ffa426,#fc544b);
}
.article-detail h1 { margin: 12px 0; font-size: clamp(30px, 4vw, 48px); line-height: 1.08; }
.taxonomy { display: flex; flex-wrap: wrap; gap: 8px; margin: 12px 0; align-items: center; }
.taxonomy .lbl { color: var(--portal-muted); font-weight: 800; }
.chip { background: var(--portal-control-bg); border: 1px solid var(--portal-control-border); border-radius: 999px; padding: 6px 10px; }
.content { margin-top: 22px; white-space: pre-wrap; line-height: 1.8; color: var(--portal-copy); }
.empty-state { background: var(--portal-empty-bg); border: 1px dashed var(--portal-control-border); border-radius: 20px; padding: 32px; color: var(--portal-muted); text-align: center; backdrop-filter: blur(18px); }
.pagination { display: flex; flex-wrap: wrap; gap: 6px; justify-content: center; margin-top: 18px; }
.pagination a, .pagination span { padding: 8px 11px; border-radius: 999px; background: var(--portal-pagination-bg); border: 1px solid var(--portal-control-border); text-decoration: none; color: var(--portal-ink); backdrop-filter: blur(14px); }
.pagination .active { background: #4f46e5; color: #fff; }
@media (max-width: 900px) {
    .portal-grid { grid-template-columns: 1fr; }
    .article-grid { grid-template-columns: 1fr; }
    .featured-article { grid-template-columns: 1fr; }
    .featured-visual { min-height: 150px; }
    .portal-main { margin-top: -38px; }
}
@media (prefers-reduced-motion: reduce) {
    .portal-nav,.portal-copy,.art-card,.widget,.article-detail,.portal-heading,.featured-article,.section-panel,
    .portal .station-scene { animation: none !important; transition: none !important; }
}
`;
