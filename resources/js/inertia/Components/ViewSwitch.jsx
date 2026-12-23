import { useState } from 'react';
import { savedView, saveView, viewModes } from '../../recordViews.mjs';

export function useRecordView(key, modes = viewModes) {
    const [view, setView] = useState(() => savedView(key, modes));
    function change(next) {
        setView(next);
        saveView(key, next);
    }
    return [view, change];
}

export default function ViewSwitch({ view, change, label, modes = viewModes }) {
    return (
        <div className="record-switch" role="group" aria-label={label}>
            {modes.map(([key, text, icon]) => (
                <button key={key} type="button" aria-pressed={view === key} onClick={() => change(key)}>
                    <i className={'fas fa-' + icon} aria-hidden="true" />{text}
                </button>
            ))}
        </div>
    );
}
