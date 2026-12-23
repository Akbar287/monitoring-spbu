const collator = new Intl.Collator('id-ID', { numeric: true, sensitivity: 'base' });
const date = new Intl.DateTimeFormat('id-ID', { dateStyle: 'long', timeZone: 'UTC' });
const number = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 6 });

export function displayValue(value, format) {
    if (value == null) return '-';
    if (format === 'date' && Number.isFinite(Date.parse(value))) return date.format(new Date(value));
    if (format === 'number' && Number.isFinite(Number(value))) return number.format(value);
    return value;
}

export function localPage(records, columns, search, order, page, perPage) {
    const term = search.trim().toLowerCase();
    const fields = columns.filter(c => c.searchable !== false);
    const matches = records.filter(row => !term || fields.some(c =>
        String(row[c.data] ?? '').toLowerCase().includes(term) ||
        (c.format && String(displayValue(row[c.data], c.format)).toLowerCase().includes(term))
    ));
    if (order) {
        const { data, format } = columns[order.col];
        const direction = order.dir === 'desc' ? -1 : 1;
        matches.sort((a, b) => direction * (format === 'number'
            ? Number(a[data]) - Number(b[data])
            : collator.compare(a[data] ?? '', b[data] ?? '')));
    }
    const start = page * perPage;
    return { rows: matches.slice(start, start + perPage), total: records.length, filtered: matches.length };
}
