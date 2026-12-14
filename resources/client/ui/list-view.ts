// List with a template and paging (like ListView).
//
//   $('#l').uiListView({ dataSource, template: item => `<b>${escapeHtml(item.name)}</b>`, onChoose: item => ... });
// The template returns HTML: run whatever comes from the data through escapeHtml().
class UiListView implements UiComponent {
    static options: ListViewOptions = {
        pageable: true, pageSize: 10, emptyText: 'No hay datos',
        template: (item: Row) => escapeHtml(item.text ?? item),
    };

    $el: JQuery;
    o: ListViewOptions;
    dataSource: DataSource;
    selectedIndex: number;
    $items: JQuery;
    unsubscribers: (() => void)[];

    constructor($el: JQuery, o: ListViewOptions) {
        this.$el = $el.addClass('ui-list-view');
        this.o = o;
        this.dataSource = dataSourceFrom({ ...o, pageSize: o.pageable ? o.pageSize : 0 });
        this.selectedIndex = 0;
        $el.html('<ul class="uk-list uk-list-divider ui-items" role="listbox" tabindex="0"></ul><div class="ui-footer"></div>');
        this.$items = $el.children('.ui-items');
        this.unsubscribers = [
            trackLoading(this.dataSource, $el),
            this.dataSource.subscribe('change', () => this.render()),
        ];
        if (o.pageable) $('<div>').appendTo($el.children('.ui-footer')).uiPager({ dataSource: this.dataSource });

        this.$items
            .on('click', 'li[data-index]', e => this.select(Number(e.currentTarget.dataset.index)))
            .on('dblclick', 'li[data-index]', () => this.choose())
            .on('keydown', e => {
                if (e.key === 'ArrowDown' || e.key === 'ArrowUp') this.select(this.selectedIndex + (e.key === 'ArrowDown' ? 1 : -1));
                else if (e.key === 'Enter') this.choose();
                else return;
                e.preventDefault();
            });
        if (this.dataSource.loaded) this.render();
        else this.dataSource.init();
    }

    render() {
        this.$items.html(this.dataSource.items.map((item, i) =>
            `<li data-index="${i}" role="option">${this.o.template!(item)}</li>`).join('')
            || `<li class="ui-empty">${escapeHtml(this.o.emptyText)}</li>`);
        this.select(0);
    }

    select(number: number) {
        const $rows = this.$items.children('li[data-index]');
        this.selectedIndex = clamp(number, 0, $rows.length - 1);
        $rows.removeClass('ui-selected').eq(this.selectedIndex).addClass('ui-selected')[0]?.scrollIntoView({ block: 'nearest' });
        if (this.selectedItem()) this.o.onSelect?.(this.selectedItem());
    }

    selectedItem() {
        return this.dataSource.items[this.selectedIndex];
    }

    choose() {
        const item = this.selectedItem();
        if (!item) return;
        this.$el.trigger('choose', [item]);
        this.o.onChoose?.(item);
    }

    destroy() {
        this.unsubscribers.forEach(f => f());
    }
}
ui.register('listView', UiListView);
