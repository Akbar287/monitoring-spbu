import { useEffect, useRef, useState } from 'react';

export default function MenuSearch({ navigation }) {
    const dialog = useRef(null);
    const [query, setQuery] = useState('');
    const items = navigation.flatMap((group) => group.children
        ? group.children.map((item) => ({
            ...item, group: group.label, icon: group.icon,
            label: item.exact ? group.label : item.label,
        }))
        : [group]
    );
    const results = items.filter(({ group, label }) =>
        [group, label].join(' ').toLowerCase().includes(query.trim().toLowerCase())
    );
    const open = () => {
        setQuery('');
        dialog.current.showModal();
        dialog.current.querySelector('input').focus();
    };
    useEffect(() => {
        const shortcut = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
                e.preventDefault();
                open();
            }
        };
        document.addEventListener('keydown', shortcut);
        return () => document.removeEventListener('keydown', shortcut);
    }, []);

    return (
        <>
            <button type="button" className="menu-find" onClick={open} aria-label="Cari menu">
                <i className="fas fa-search" /><span>Cari menu...</span><kbd>Ctrl K</kbd>
            </button>
            <dialog ref={dialog} className="menu-dialog" aria-label="Pencarian menu"
                onClick={(e) => { if (e.target === dialog.current) dialog.current.close(); }}>
                <div className="menu-query">
                    <i className="fas fa-search" />
                    <input type="search" value={query} aria-label="Nama menu" placeholder="Ketik nama menu..."
                        onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.nativeEvent.isComposing) dialog.current.querySelector('a')?.click();
                        }}
                        onChange={(e) => setQuery(e.target.value)} />
                    <button type="button" aria-label="Tutup" onClick={() => dialog.current.close()}><i className="fas fa-times" /></button>
                </div>
                <div className="menu-results">
                    {results.map(({ label, url, icon, group }) => (
                        <a href={url} key={url + label} onClick={() => dialog.current.close()}>
                            <i className={'fas fa-' + icon} />{label}{group && group !== label && <small>{group}</small>}
                        </a>
                    ))}
                    {!results.length && <p className="text-center my-3">Menu tidak ditemukan.</p>}
                </div>
            </dialog>
        </>
    );
}
