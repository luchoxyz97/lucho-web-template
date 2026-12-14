// Grid (like Grid): sorting, search, filters, column menu, paging and keyboard.
//
//   $('#g').uiGrid({
//       dataSource,                  // or data / url / read
//       columns: [
//           { field: 'name', title: 'Nombre' },
//           { field: 'balance', title: 'Saldo', type: 'number', format: v => `$ ${v}` },
//           { field: 'status', title: 'Estado', type: 'list', options: ['Activo', 'Inactivo'],
//             template: row => `<b>${escapeHtml(row.status)}</b>` },        // custom HTML
//           { field: 'city', title: 'Ciudad', multi: true },               // filters with checkboxes
//       ],
//       filterable: true,            // funnel on every column. 'row' = controls under the titles
//       columnMenu: false,           // ⋮ button with sorting, visible columns and filter
//       sortable: true,              // 'multiple' = several columns at once
//       resizable: false,            // drag the edge of a title
//       search: true, pageable: true, pageSize: 10,
//       onChoose: row => ...,        // double click or Enter
//       onSelect: row => ...,
//   });
// "pageable" may also carry the pager options: { pageSizes: [10, 50], refresh: false }.
// Per column: filterable, sortable, multi, operator (the initial one), hidden, width, align.
interface GridColumn extends Column {
    title: string;
    type: FieldType;
    operator: string;
    className: string;
    currentOperator?: string;
}

type Popup = ReturnType<typeof popupFor>;

class UiGrid implements UiComponent {
    static options: Partial<GridOptions> = {
        search: true, filterable: false, columnMenu: false, sortable: true, resizable: false,
        pageable: true, pageSize: 10, emptyText: 'No se encontraron registros',
    };

    $el: JQuery;
    o: GridOptions;
    dataSource: DataSource;
    selectedIndex: number;
    popups: Popup[];
    columns: GridColumn[];
    rowMode: boolean;
    $body: JQuery;
    unsubscribers: (() => void)[];

    constructor($el: JQuery, o: GridOptions) {
        this.$el = $el.addClass('ui-grid');
        this.o = o;
        this.dataSource = dataSourceFrom({ ...o, pageSize: o.pageable ? o.pageSize : 0 });
        this.selectedIndex = 0;
        this.popups = [];
        this.columns = o.columns.map((c): GridColumn => {
            const type = c.type ?? 'text';
            return {
                ...c, type, title: c.title ?? c.label ?? c.field,
                operator: c.operator ?? (type === 'text' ? 'contains' : 'eq'),
                className: (c.align ?? (type === 'number' ? 'right' : '')) === 'right' ? 'uk-text-right' : '',
            };
        });
        this.rowMode = o.filterable === 'row';
        const hasMenu = (c: GridColumn) => o.columnMenu || (o.filterable && !this.rowMode && c.filterable !== false);

        const title = (c: GridColumn, i: number) => `
            <th data-column="${i}" class="${c.className}" ${c.width ? `style="width: ${c.width}px"` : ''}><div class="ui-header">
                <button type="button" class="ui-sort" ${o.sortable && c.sortable !== false ? '' : 'disabled'}>${escapeHtml(c.title)}</button>
                ${hasMenu(c) ? `<button type="button" class="ui-menu-button" aria-label="${o.columnMenu ? 'Menú' : 'Filtro'} de ${escapeHtml(c.title)}"
                    title="${o.columnMenu ? 'Menú de columna' : 'Filtrar'}" uk-icon="icon: ${o.columnMenu ? 'more-vertical' : 'funnel'}; ratio: .7"></button>` : ''}
            </div>${o.resizable ? '<span class="ui-resizer" title="Cambiar ancho"></span>' : ''}</th>`;

        const filterCell = (c: GridColumn, i: number) => `<th data-column="${i}">${c.filterable === false ? '' : `<div class="ui-filter-cell">
            ${valueEditor(c, 'ui-value', '(todos)')}
            ${c.type === 'list' ? '' : `<button type="button" class="ui-operators" title="Condición"
                aria-label="Condición de ${escapeHtml(c.title)}" uk-icon="icon: funnel; ratio: .65"></button>`}
            <button type="button" class="ui-clear" title="Quitar filtro" aria-label="Quitar filtro" uk-icon="icon: close; ratio: .6" hidden></button>
        </div>`}</th>`;

        $el.html(`
            ${o.search ? `<div class="uk-inline uk-width-1-1">
                <span class="uk-form-icon" uk-icon="icon: search; ratio: .8"></span>
                <input class="uk-input uk-form-small ui-search" type="search" placeholder="Buscar..." aria-label="Buscar">
            </div>` : ''}
            <div class="ui-table-box" tabindex="0">
                <table class="uk-table uk-table-small uk-table-divider uk-table-hover uk-margin-remove">
                    <thead>
                        <tr class="ui-headers">${this.columns.map(title).join('')}</tr>
                        ${this.rowMode ? `<tr class="ui-filter-row">${this.columns.map(filterCell).join('')}</tr>` : ''}
                    </thead>
                    <tbody></tbody>
                </table>
            </div>
            <div class="ui-footer"></div>`);
        this.$body = $el.find('tbody');

        this.unsubscribers = [
            trackLoading(this.dataSource, $el),
            this.dataSource.subscribe('change', () => this.render()),
        ];
        const $footer = $el.children('.ui-footer');
        if (o.pageable) $('<div>').appendTo($footer).uiPager({ dataSource: this.dataSource, ...(typeof o.pageable === 'object' ? o.pageable : {}) });
        else $footer.addClass('uk-text-meta');

        $el.find('.ui-menu-button').each((_, button) => this.initColumnMenu($(button)));
        if (this.rowMode) this.initFilterRow();
        if (o.resizable) this.initResizing();
        this.columns.forEach((c, i) => c.hidden && this.showColumn(i, false));

        $el.on('input.ui', '.ui-search', debounce((e: { target: any }) => this.dataSource.search(e.target.value)))
            .on('click.ui', '.ui-sort', e => {
                const c = this.columnOf(e.currentTarget);
                this.dataSource.sort(c.field, undefined, { multiple: o.sortable === 'multiple' });
                this.focus();     // so that Enter keeps choosing
            })
            .on('click.ui', 'tbody tr[data-index]', e => {
                this.select(Number(e.currentTarget.dataset.index));
                this.focus();
            })
            .on('dblclick.ui', 'tbody tr[data-index]', () => this.choose())
            .on('keydown.ui', e => this.onKeyDown(e));

        if (this.dataSource.loaded) this.render();
        else this.dataSource.init();
    }

    columnOf(element: Element): GridColumn {
        return this.columns[Number($(element).closest('[data-column]').attr('data-column'))];
    }

    // The values for checkbox filtering. Against a server you must give "options".
    valuesOf(c: GridColumn) {
        const allItems = this.dataSource.allItems ?? this.dataSource.options.data;
        const values = c.options ?? (allItems && [...new Set(allItems.map(f => f[c.field]))]
            .sort((a, b) => String(a).localeCompare(String(b), 'es', { numeric: true })));
        return values?.map(String);
    }

    // ---------- Filter and column menu ----------
    initColumnMenu($button: JQuery) {
        const c = this.columnOf($button[0]!);
        const panel = popupFor($button, { onOpen: $panel => this.buildMenu($panel, c) });
        this.popups.push(panel);

        panel.$panel
            .on('click', '[data-sort]', e => {
                this.dataSource.sort(c.field, (e.currentTarget.dataset.sort || null) as SortDescriptor['dir'] | null, { multiple: this.o.sortable === 'multiple' });
                panel.close();
            })
            .on('click', '.ui-section', e => {
                const $section = $(e.currentTarget).next();
                $section.prop('hidden', !$section.prop('hidden'));
                $(e.currentTarget).toggleClass('ui-open', !$section.prop('hidden'));
            })
            .on('change', '[data-show]', e => this.showColumn(Number(e.target.dataset.show), e.target.checked))
            .on('change', '.ui-operator', e => $(e.target).next().prop('disabled', NO_VALUE_OPERATORS.includes(e.target.value)))
            .on('change', '.ui-all', e => {
                panel.$panel.find('.ui-checks input:visible').prop('checked', e.target.checked);
                this.updateCount(panel.$panel);
            })
            .on('change', '.ui-checks input', () => this.updateCount(panel.$panel))
            .on('input', '.ui-search-checks', e => {
                const text = normalizeText(e.target.value);
                panel.$panel.find('.ui-checks li').each((_, li) => { li.hidden = !normalizeText(li.textContent).includes(text); });
            })
            .on('click', '.ui-apply', () => {
                this.dataSource.setColumnFilter(c.field, this.readMenu(panel.$panel, c));
                panel.close();
            })
            .on('click', '.ui-remove-filter', () => {
                this.dataSource.setColumnFilter(c.field, null);
                panel.close();
            })
            .on('keydown', '.ui-value', e => {
                if (e.key !== 'Enter') return;
                e.preventDefault();     // otherwise Enter opens the menu again from the button
                panel.$panel.find('.ui-apply').trigger('click');
            });
    }

    // The menu is built on opening, so that it shows the current filter.
    buildMenu($panel: JQuery, c: GridColumn) {
        const filter = this.o.filterable && !this.rowMode && c.filterable !== false ? this.filterForm(c) : '';
        if (!this.o.columnMenu) {
            $panel.html(filter);
        } else {
            const sort = this.o.sortable && c.sortable !== false ? `
                <button type="button" class="ui-option" data-sort="asc"><span uk-icon="icon: arrow-up; ratio: .8"></span>Orden ascendente</button>
                <button type="button" class="ui-option" data-sort="desc"><span uk-icon="icon: arrow-down; ratio: .8"></span>Orden descendente</button>
                <button type="button" class="ui-option" data-sort=""><span uk-icon="icon: ban; ratio: .8"></span>Sin orden</button>
                <hr>` : '';
            const visibleCount = this.columns.filter(x => !x.hidden).length;
            $panel.html(`${sort}
                <button type="button" class="ui-option ui-section"><span uk-icon="icon: table; ratio: .8"></span>Columnas</button>
                <ul class="ui-column-list" hidden>${this.columns.map((x, i) => `<li><label>
                    <input class="uk-checkbox" type="checkbox" data-show="${i}" ${x.hidden ? '' : 'checked'}
                        ${!x.hidden && visibleCount === 1 ? 'disabled' : ''}> ${escapeHtml(x.title)}</label></li>`).join('')}</ul>
                ${filter ? `<button type="button" class="ui-option ui-section ${this.dataSource.filterOf(c.field) ? 'ui-open' : ''}">
                    <span uk-icon="icon: funnel; ratio: .8"></span>Filtrar</button>
                    <div ${this.dataSource.filterOf(c.field) ? '' : 'hidden'}>${filter}</div>` : ''}`);
        }
        this.fillMenu($panel, c);
    }

    filterForm(c: GridColumn) {
        const buttons = `<div class="ui-menu-buttons">
            <button type="button" class="uk-button uk-button-primary uk-button-small ui-apply">Filtrar</button>
            <button type="button" class="uk-button uk-button-default uk-button-small ui-remove-filter">Limpiar</button>
        </div>`;
        const values = c.multi && this.valuesOf(c);
        if (values) {
            return `<div class="ui-filter-form">
                ${values.length > 8 ? '<input class="uk-input uk-form-small ui-search-checks" type="search" placeholder="Buscar..." aria-label="Buscar">' : ''}
                <label class="ui-check-all"><input class="uk-checkbox ui-all" type="checkbox"> Seleccionar todo</label>
                <ul class="ui-checks">${values.map(v =>
                    `<li><label><input class="uk-checkbox" type="checkbox" value="${escapeHtml(v)}"> ${escapeHtml(v)}</label></li>`).join('')}</ul>
                <div class="uk-text-meta ui-count"></div>
                ${buttons}</div>`;
        }
        const condition = `<div class="ui-condition-pair">
            <select class="uk-select uk-form-small ui-operator" aria-label="Condición">${operatorOptions(c.type, c.operator)}</select>
            ${valueEditor(c, 'ui-value')}</div>`;
        return `<div class="ui-filter-form">
            <div class="uk-text-meta">Mostrar filas con valor que:</div>
            ${condition}
            ${c.type === 'list' ? '' : `<select class="uk-select uk-form-small ui-logic" aria-label="Unión">
                <option value="and">Y</option><option value="or">O</option></select>${condition}`}
            ${buttons}</div>`;
    }

    fillMenu($panel: JQuery, c: GridColumn) {
        const filter = this.dataSource.filterOf(c.field);
        const conditions = filter?.filters ?? (filter ? [filter] : []);
        const $checks = $panel.find('.ui-checks input');
        if ($checks.length) {
            const selectedValues = conditions.map(f => String(f.value));
            ($checks as JQuery<HTMLInputElement>).each((_, x) => { x.checked = selectedValues.includes(x.value); });
            this.updateCount($panel);
            return;
        }
        $panel.find('.ui-logic').val(filter?.logic ?? 'and');
        $panel.find('.ui-condition-pair').each((i, pair) => {
            const f = conditions[i];
            if (!f) return;
            $(pair).find('.ui-operator').val(f.operator!);
            $(pair).find('.ui-value').val(f.value as string).prop('disabled', NO_VALUE_OPERATORS.includes(f.operator!));
        });
    }

    updateCount($panel: JQuery) {
        const $checks = $panel.find('.ui-checks input');
        const checkedCount = $checks.filter(':checked').length;
        $panel.find('.ui-count').text(`${checkedCount} seleccionados`);
        $panel.find('.ui-all').prop({ checked: checkedCount === $checks.length, indeterminate: checkedCount > 0 && checkedCount < $checks.length });
    }

    // The filter left set up in the menu: a condition, a group or nothing.
    readMenu($panel: JQuery, c: GridColumn): DataFilter | null {
        const { field } = c;
        const $checks = $panel.find('.ui-checks input');
        const conditions: DataFilter[] = $checks.length
            ? $checks.filter(':checked').toArray().map(x => ({ field, operator: 'eq', value: (x as HTMLInputElement).value }))
            : $panel.find('.ui-condition-pair').toArray().map(pair => ({
                field, operator: $(pair).find('.ui-operator').val() as string, value: $(pair).find('.ui-value').val(),
            })).filter(f => NO_VALUE_OPERATORS.includes(f.operator) || String(f.value).trim() !== '');
        if (conditions.length < 2) return conditions[0] ?? null;
        return { logic: $checks.length ? 'or' : $panel.find('.ui-logic').val() as string, filters: conditions };
    }

    // ---------- Filter row ----------
    initFilterRow() {
        const apply = (control: HTMLInputElement | HTMLSelectElement) => {
            const c = this.columnOf(control);
            this.dataSource.filterField(c.field, c.currentOperator ?? c.operator, control.value);
        };
        this.$el.find('.ui-operators').each((_, button) => {
            const c = this.columnOf(button);
            const panel = popupFor($(button), {
                onOpen: $panel => $panel.html(Object.entries(OPERATORS[c.type]).map(([value, text]) =>
                    `<button type="button" class="ui-option ${value === (c.currentOperator ?? c.operator) ? 'ui-selected' : ''}"
                        data-operator="${value}">${text}</button>`).join('')),
            });
            this.popups.push(panel);
            const $value = $(button).siblings<HTMLInputElement>('.ui-value');
            panel.$panel.on('click', '[data-operator]', e => {
                c.currentOperator = e.currentTarget.dataset.operator;
                const noValue = NO_VALUE_OPERATORS.includes(c.currentOperator!);
                if (noValue) $value.val('');
                panel.close();
                apply($value[0]);
            });
        });
        this.$el.on('input.ui', 'input.ui-value', debounce((e: { target: any }) => apply(e.target)))
            .on('change.ui', 'select.ui-value', e => apply(e.target))
            .on('click.ui', '.ui-clear', e => {
                const c = this.columnOf(e.currentTarget);
                delete c.currentOperator;
                $(e.currentTarget).siblings('.ui-value').val('');
                this.dataSource.setColumnFilter(c.field, null);
            });
    }

    // Marks which columns are filtered and, in the row, shows their values.
    updateFilterState() {
        this.columns.forEach((c, i) => {
            const filter = this.dataSource.filterOf(c.field);
            const $cells = this.$el.find(`thead [data-column="${i}"]`);
            $cells.find('.ui-menu-button').toggleClass('ui-filtered', !!filter);
            $cells.find('.ui-clear').prop('hidden', !filter);
            const $value = $cells.find('.ui-filter-cell .ui-value');
            if ($value[0] !== document.activeElement) $value.val(filter && !filter.filters ? filter.value as string : '');
        });
    }

    // ---------- Columns ----------
    showColumn(index: number, visible = true) {
        this.columns[index].hidden = !visible;
        this.$el.find(`[data-column="${index}"]`).prop('hidden', !visible);
        const visibleCount = this.columns.filter(c => !c.hidden).length;
        this.popups.forEach(p => p.$panel.find<HTMLInputElement>('[data-show]').each((_, x) => { x.disabled = x.checked && visibleCount === 1; }));
        this.$body.find('.ui-empty').attr('colspan', visibleCount);
    }

    initResizing() {
        const $table = this.$el.find('table');
        this.$el.on('pointerdown.ui', '.ui-resizer', e => {
            const edge = e.currentTarget;
            const $column = $(edge).parent();
            // From here on the widths are fixed and the table grows or shrinks with the column.
            const $visible = this.$el.find('.ui-headers th:visible');
            const widths: number[] = $visible.toArray().map(th => th.getBoundingClientRect().width);
            $visible.each((i, th) => void $(th).css('width', widths[i]!));
            $table.addClass('ui-fixed-widths').css('width', widths.reduce((a, b) => a + b, 0));
            const initial = { x: e.clientX!, column: widths[$visible.index($column)], table: $table.outerWidth()! };
            edge.setPointerCapture(e.pointerId!);
            $(edge).on('pointermove.resize', m => {
                const width = Math.max(50, initial.column + m.clientX! - initial.x);
                $column.css('width', width);
                $table.css('width', initial.table + width - initial.column);
            }).one('lostpointercapture', () => $(edge).off('.resize'));
            e.preventDefault();
        });
    }

    // ---------- Rows ----------
    onKeyDown(e: JQuery.TriggeredEvent) {
        const $target = $(e.target);
        if ($target.is('.ui-filter-cell *')) {
            if (e.key === 'Enter' && $target.is('input, select')) e.preventDefault();   // does not submit the window's form
            return;
        }
        if (!$target.is('.ui-search, .ui-table-box')) return;
        const { page } = this.dataSource.state;
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') this.select(this.selectedIndex + (e.key === 'ArrowDown' ? 1 : -1));
        else if (e.key === 'PageDown' || e.key === 'PageUp') this.dataSource.goToPage(page + (e.key === 'PageDown' ? 1 : -1));
        else if (e.key === 'Enter') this.choose();
        else return;
        e.preventDefault();
    }

    render() {
        const { sort } = this.dataSource.state;
        this.$el.find('.ui-sort').each((_, b) => {
            const field = this.columnOf(b).field;
            const position = sort.findIndex(x => x.field === field);
            const arrow = sort[position]?.dir === 'asc' ? '▲' : '▼';
            $(b).attr('data-direction', position < 0 ? null : arrow + (sort.length > 1 ? position + 1 : ''));
        });
        this.updateFilterState();
        const visibleCount = this.columns.filter(c => !c.hidden).length;
        this.$body.html(this.dataSource.items.map((row, i) => `<tr data-index="${i}">${this.columns.map((c, n) =>
            `<td class="${c.className}" data-column="${n}" ${c.hidden ? 'hidden' : ''}>${c.template ? c.template(row)
                : escapeHtml(c.format ? c.format(row[c.field], row) : row[c.field])}</td>`).join('')}</tr>`).join('')
            || `<tr><td class="ui-empty" colspan="${visibleCount}"><span uk-icon="icon: search; ratio: 2"></span><br>${escapeHtml(this.o.emptyText)}</td></tr>`);
        if (!this.o.pageable) this.$el.children('.ui-footer').text(`${this.dataSource.total} registros`);
        this.select(0);
    }

    select(number: number) {
        const $rows = this.$body.children('tr[data-index]');
        this.selectedIndex = clamp(number, 0, $rows.length - 1);
        $rows.removeClass('uk-active').eq(this.selectedIndex).addClass('uk-active')[0]?.scrollIntoView({ block: 'nearest' });
        if (this.selectedItem()) this.o.onSelect?.(this.selectedItem());
    }

    selectedItem() {
        return this.dataSource.items[this.selectedIndex];
    }

    choose() {
        const row = this.selectedItem();
        if (!row || this.dataSource.loading) return;
        this.$el.trigger('choose', [row]);
        this.o.onChoose?.(row);
    }

    focus() {
        this.$el.find(this.o.search ? '.ui-search' : '.ui-table-box').trigger('focus');
    }

    destroy() {
        this.unsubscribers.forEach(f => f());
        this.popups.forEach(p => p.destroy());
        this.$el.off('.ui');
    }
}
ui.register('grid', UiGrid);
