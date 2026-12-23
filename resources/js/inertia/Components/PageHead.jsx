import { Head, usePage } from '@inertiajs/react';
import escape from 'lodash/escape';

export default function PageHead({ title }) {
    const { seo } = usePage().props;
    const pageTitle = title ? `${title} — ${seo.site}` : seo.title;

    // Head di Inertia v1 merangkai string HTML sendiri, termasuk nilai atribut.
    return (
        <Head title={escape(pageTitle)}>
            {Object.entries(seo.meta).map(([key, value]) => key.startsWith('og:')
                ? <meta key={key} head-key={key} property={key} content={escape(value)} />
                : <meta key={key} head-key={key} name={key} content={escape(value)} />
            )}
            {seo.canonical && <link head-key="canonical" rel="canonical" href={escape(seo.canonical)} />}
        </Head>
    );
}
