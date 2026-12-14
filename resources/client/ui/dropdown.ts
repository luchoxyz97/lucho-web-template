// Drop-down list with search (like DropDownList).
//
//   $('#city').uiDropdown({ data: ['Córdoba', 'Salta'], name: 'city', onChange: (value, item) => ... });
//   $('#customer').uiDropdown({ url: '/api/customers', textField: 'name', valueField: 'id' });
//
// With "name" the value travels with the form. .data('ui').value() reads it and .value(x) changes it.
// With an initial value that comes from the server, also pass "text".
// optionLabel: text of a first option that clears the selection. filter: 'contains' or 'startswith'.
// Keyboard, as in Kendo: arrows, Home, End or the first letters change the value with the list
// closed; Alt+Down, Enter or Space open it.
class UiDropdown implements UiComponent {
    static options: DropdownOptions = { textField: 'text', valueField: 'value', searchable: true, placeholder: 'Seleccione...', pageSize: 50, filter: 'contains' };

    $el: JQuery;
    o: DropdownOptions & { textField: string; valueField: string };
    dataSource: DataSource;
    items: Row[];
    typed: string;
    resetTimer?: number;
    $hidden: JQuery;
    $button: JQuery;
    $panel: JQuery;
    drop: ReturnType<typeof UIkit.dropdown>;
    unsubscribers: (() => void)[];

    constructor($el: JQuery, o: UiDropdown['o']) {
        this.$el = $el.addClass('ui-dropdown');
        this.o = o;
        const data = o.data?.map((d: any): Row => typeof d === 'object' ? d : { [o.textField]: d, [o.valueField]: d });
        this.dataSource = dataSourceFrom({ ...o, data }, { searchIn: [o.textField] });
        this.items = [];
        this.typed = '';

        $el.html(`
            <input type="hidden">
            <button type="button" class="uk-input uk-form-small ui-dropdown-toggle" aria-haspopup="listbox">
                <span class="ui-dropdown-text"></span><span uk-icon="icon: chevron-down; ratio: .8"></span>
            </button>
            <div class="ui-panel uk-dropdown">
                ${o.searchable ? '<input class="uk-input uk-form-small ui-search" type="search" placeholder="Buscar..." aria-label="Buscar">' : ''}
                <ul class="ui-options" role="listbox" tabindex="-1"></ul>
                <button type="button" class="uk-button uk-button-text ui-more" hidden>Cargar más</button>
            </div>`);
        this.$hidden = $el.children('input').attr('name', o.name ?? '');
        this.$button = $el.children('button');
        this.$panel = $el.children('.ui-panel');

        // The panel hangs from the body so that the window does not clip it.
        this.drop = UIkit.dropdown(this.$panel[0], {
            mode: 'click', pos: 'bottom-left', offset: 2, animation: false as unknown as string, container: document.body as unknown as string,   // UIkit types say string
        });

        this.unsubscribers = [
            trackLoading(this.dataSource, this.$panel),
            this.dataSource.subscribe('change', () => this.render()),
        ];
        this.setValue(o.value ?? '', undefined, o.text);
        // With local data it is read at once: the keyboard works without opening the list.
        if (this.dataSource.options.data) this.dataSource.init();

        const focus = () => (o.searchable ? this.$panel.find('.ui-search') : this.$panel.find('.ui-options')).trigger('focus');
        this.$panel
            .on('beforeshow', () => this.$panel.css('width', this.$button.outerWidth()!))
            .on('shown', () => {
                this.dataSource.init();
                focus();
            })
            .on('input', '.ui-search', debounce((e: { target: any }) => o.filter === 'startswith'
                ? this.dataSource.filterField(o.textField, 'startswith', e.target.value)
                : this.dataSource.search(e.target.value), 250))
            .on('click', '.ui-more', () => this.dataSource.goToPage(this.dataSource.state.page + 1))
            .on('click', 'li[data-index]', e => this.choose(this.items[Number(e.currentTarget.dataset.index)]))
            .on('click', 'li.ui-no-value', () => this.choose(null))
            .on('keydown', e => this.onKeyDown(e));
        this.$button.on('keydown', e => this.onClosedKey(e));
        if (this.dataSource.loaded) this.render();
    }

    render() {
        const { textField, valueField } = this.o;
        // Following pages are appended below ("Cargar más").
        this.items = this.dataSource.state.page > 1 ? [...this.items, ...this.dataSource.items] : [...this.dataSource.items];
        const selected = String(this.$hidden.val());
        const noValue = this.o.optionLabel ? `<li class="ui-no-value" role="option">${escapeHtml(this.o.optionLabel)}</li>` : '';
        this.$panel.find('.ui-options').html(noValue + (this.items.map((item, i) => `
            <li data-index="${i}" role="option" class="${String(item[valueField]) === selected ? 'ui-selected' : ''}">
                ${escapeHtml(item[textField])}</li>`).join('') || '<li class="ui-empty">Sin resultados</li>'));
        this.$panel.find('.ui-more').prop('hidden', this.items.length >= this.dataSource.total);
        const $options = this.$panel.find('li[data-index]');
        ($options.filter('.ui-selected').length ? $options.filter('.ui-selected') : $options).first().addClass('ui-focused');
    }

    onClosedKey(e: JQuery.KeyDownEvent) {
        if (e.ctrlKey || e.metaKey) return;
        const opens = (e.altKey && e.key === 'ArrowDown') || e.key === 'Enter' || (e.key === ' ' && !this.typed);
        const letter = e.key.length === 1 && !e.altKey;
        const step = ({ ArrowUp: -1, ArrowDown: 1, Home: -Infinity, End: Infinity } as Record<string, number>)[e.key];
        if (!opens && !letter && step === undefined) return;
        e.preventDefault();
        e.stopPropagation();
        if (opens) return this.drop.show();
        // No data yet: it is requested and the list opens to choose from.
        if (!this.dataSource.loaded) return this.drop.show();

        const { textField, valueField } = this.o;
        const current = this.items.findIndex(d => String(d[valueField]) === String(this.value()));
        let target: number | undefined;
        if (letter) {
            clearTimeout(this.resetTimer);
            this.resetTimer = window.setTimeout(() => { this.typed = ''; }, 700);
            this.typed += normalizeText(e.key);
            // Repeating the same letter moves to the next one that starts with it.
            const repeated = [...this.typed].every(x => x === this.typed[0]);
            const needle = repeated ? this.typed[0] : this.typed;
            const from = current + (repeated ? 1 : 0);
            const order = this.items.map((_, i) => (Math.max(from, 0) + i) % this.items.length);
            target = order.find(i => normalizeText(this.items[i][textField]).startsWith(needle));
        } else {
            target = clamp(current + step!, this.o.optionLabel ? -1 : 0, this.items.length - 1);
        }
        const item = this.items[target!];
        if (target !== undefined && target !== current) this.commit(item ?? null);
    }

    onKeyDown(e: JQuery.KeyDownEvent) {
        const $options = this.$panel.find('li[data-index], li.ui-no-value');
        const current = $options.index($options.filter('.ui-focused'));
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            const next = clamp(current + (e.key === 'ArrowDown' ? 1 : -1), 0, $options.length - 1);
            $options.removeClass('ui-focused').eq(next).addClass('ui-focused')[0]?.scrollIntoView({ block: 'nearest' });
        } else if (e.key === 'Enter' && !$(e.target).is('button')) {
            const $focused = $options.eq(current);
            if (current >= 0) this.choose($focused.is('.ui-no-value') ? null : this.items[$focused.data('index')]);
        } else if (e.key === 'Escape' || e.key === 'Tab') {
            this.close();
        } else return;
        e.preventDefault();
        e.stopPropagation();
    }

    choose(item: Row | null) {
        this.close();
        this.commit(item);
    }

    // Changes the value and tells about it. Without "item", clears the selection.
    commit(item: Row | null) {
        this.setValue(item ? item[this.o.valueField] : '', item ?? undefined);
        this.$panel.find('li').removeClass('ui-selected ui-focused')
            .filter((_, li) => !!item && this.items[Number(li.dataset.index)] === item).addClass('ui-selected ui-focused');
        this.$el.trigger('change', [this.value(), item]);
        this.o.onChange?.(this.value(), item);
    }

    setValue(value: unknown, item?: Row, text?: string) {
        const { textField, valueField, placeholder } = this.o;
        const origin = this.dataSource.allItems ?? this.dataSource.options.data ?? this.items;
        item ??= origin.find(d => String(d[valueField]) === String(value));
        const label = item?.[textField] ?? text ?? (value === '' ? '' : value);
        this.$hidden.val(value as string);
        this.$button.find('.ui-dropdown-text').text(label === '' ? placeholder : label).toggleClass('uk-text-muted', label === '');
    }

    value(newValue?: unknown, text?: string) {
        if (newValue === undefined) return this.$hidden.val();
        this.setValue(newValue, undefined, text);
    }

    enable(on = true) {
        this.$button.prop('disabled', !on);
    }

    close() {
        this.drop.hide(false);
        this.$button.trigger('focus');
    }

    destroy() {
        this.unsubscribers.forEach(f => f());
        this.drop.$destroy!();
        this.$panel.remove();
    }
}
ui.register('dropdown', UiDropdown);
