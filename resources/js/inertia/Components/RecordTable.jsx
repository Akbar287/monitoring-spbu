import { useLayoutEffect, useRef } from 'react';
import { usePage } from '@inertiajs/react';
import { describeRecords, recordArt } from '../../recordViews.mjs';
import ViewSwitch, { useRecordView } from './ViewSwitch';

export default function RecordTable({ children, className, name, heading, tools, busy = false }) {
    const { props, url } = usePage();
    const title = name || props.title || 'Data';
    const path = url.split('?')[0];
    const [view, change] = useRecordView('spbu.tampilan.' + path.split('/')[1] + '.' + title);
    const table = useRef(null);
    useLayoutEffect(() => {
        describeRecords(table.current);
    }, [children]);

    return (
        <div className="record-box">
            <div className="record-bar">
                {heading}
                <ViewSwitch view={view} change={change} label={'Tampilan ' + title} />
            </div>
            {tools}
            <div className="record-content" aria-busy={busy}>
                {busy && <div className="record-loading" role="status">
                    <i className="fas fa-circle-notch fa-spin" aria-hidden="true" /> Memuat data…
                </div>}
                <table ref={table} className={className + ' record-table art-' + recordArt(title, path)}
                    data-view={view} aria-label={title}>
                    {children}
                </table>
            </div>
        </div>
    );
}
