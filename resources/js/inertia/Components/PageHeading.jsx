import { usePage } from '@inertiajs/react';
import ModuleIcon from './ModuleIcon';

export default function PageHeading({ title, breadcrumbs = [] }) {
    const { urls } = usePage().props;
    const trail = breadcrumbs.filter(({ label }) => label !== 'Dashboard' && label !== title);
    return (
        <header className="page-heading">
            <ModuleIcon name={trail[0]?.label || title}>
                <i className="fas fa-layer-group heading-default" aria-hidden="true" />
            </ModuleIcon>
            <div>
                <nav aria-label="Lokasi halaman">
                    <a href={urls.home}>Dashboard</a>
                    {trail.map(({ label, url }, index) => (
                        <span key={label + index}>
                            <i className="fas fa-chevron-right" aria-hidden="true" />
                            {url ? <a href={url}>{label}</a> : label}
                        </span>
                    ))}
                </nav>
                <h1>{title}</h1>
            </div>
        </header>
    );
}
