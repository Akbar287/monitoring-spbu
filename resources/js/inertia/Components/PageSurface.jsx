import { usePage } from '@inertiajs/react';

export default function PageSurface({ className, children }) {
    const { pagePalette } = usePage().props;
    return (
        <div className={className} style={{ '--page-hue': pagePalette?.primary, '--page-glow': pagePalette?.secondary }}>
            <div className="page-lights" aria-hidden="true" />
            {children}
        </div>
    );
}
