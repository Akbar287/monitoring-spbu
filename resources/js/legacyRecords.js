import { columnLabels, describeRecords, recordArt, savedView, saveView, viewModes } from './recordViews.mjs';

// DataTables mengganti baris saat mencari atau berpindah halaman. Gunakan event
// draw agar isi dan urutan tetap dikelola plugin, termasuk saat memakai AJAX.
function enhance(table, index) {
    const title = table.closest('.card')?.querySelector('.card-header h4')?.textContent.trim()
        || document.querySelector('.section-header h1')?.textContent.trim() || 'Data';
    const key = 'spbu.tampilan.' + document.querySelector('meta[name=route]').content + '.' + index;
    const bar = document.createElement('div');
    bar.className = 'record-bar';
    const group = document.createElement('div');
    group.className = 'record-switch';
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'Tampilan ' + title);
    bar.append(group);
    const container = table.closest('.dataTables_wrapper') || table;
    container.before(bar);
    table.classList.add('record-table', 'art-' + recordArt(title, location.pathname));

    function select(view) {
        table.dataset.view = view;
        for (const button of group.children) button.setAttribute('aria-pressed', button.value === view);
    }
    for (const [id, label, icon] of viewModes) {
        const button = document.createElement('button');
        button.type = 'button';
        button.value = id;
        const glyph = document.createElement('i');
        glyph.className = 'fas fa-' + icon;
        glyph.setAttribute('aria-hidden', 'true');
        button.append(glyph, label);
        button.onclick = () => {
            select(id);
            saveView(key, id);
            if (id === 'table' && window.jQuery?.fn.dataTable?.isDataTable(table)) {
                window.jQuery(table).DataTable().columns.adjust();
            }
        };
        group.append(button);
    }
    select(savedView(key));

    let sort;
    function refresh() {
        describeRecords(table);
        if (!window.jQuery?.fn.dataTable?.isDataTable(table)) return;
        const api = window.jQuery(table).DataTable();
        if (!sort) {
            sort = document.createElement('select');
            sort.setAttribute('aria-label', 'Urutkan berdasarkan');
            sort.className = 'custom-select custom-select-sm';
            sort.add(new Option('Urutkan berdasarkan', ''));
            columnLabels(table.tHead).forEach((label, i) => {
                if (!api.settings()[0].aoColumns[i]?.bSortable) return;
                sort.add(new Option(label + ' ↑', i + '-asc'));
                sort.add(new Option(label + ' ↓', i + '-desc'));
            });
            sort.onchange = () => {
                if (!sort.value) return;
                const [column, dir] = sort.value.split('-');
                api.order([Number(column), dir]).draw();
            };
            if (sort.length > 1) bar.prepend(sort);
        }
        sort.value = api.order()[0]?.join('-') || '';
    }
    window.jQuery?.(table).on('draw.dt', refresh);
    refresh();
}

document.querySelectorAll('.main-content .section table').forEach((table, i) => {
    if (!table.closest('.fc, .google-visualization-table') && !table.parentElement.closest('table')) enhance(table, i);
});
