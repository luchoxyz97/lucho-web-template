// Pager of a data source (like Pager).
//
//   $('#p').uiPager({ dataSource, pageSizes: [10, 20, 50], buttonCount: 5, info: true, refresh: true });
// pageSizes: false hides "per page". input: true swaps the numbers for "Página [ ] de N".
class UiPager implements UiComponent {
    static options: PagerOptions = { pageSizes: [10, 20, 50, 100], buttonCount: 5, info: true, refresh: true, input: false };

    $el: JQuery;
    o: PagerOptions;
    dataSource: DataSource;
    unsubscribe: () => void;

    constructor($el: JQuery, o: PagerOptions) {
        this.$el = $el.addClass('ui-pager');
        this.o = o;
        this.dataSource = o.dataSource;
        this.unsubscribe = this.dataSource.subscribe('change', () => this.render());
        $el.on('click.ui', 'a[data-page]', e => {
            e.preventDefault();
            this.dataSource.goToPage(Number(e.currentTarget.dataset.page));
        }).on('change.ui', 'select', e => this.dataSource.pageSize(Number(e.target.value)))
            .on('change.ui', '.ui-page', e => this.dataSource.goToPage(Number(e.target.value) || 1))
            .on('keydown.ui', '.ui-page', e => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                e.stopPropagation();
                $(e.target).trigger('change');
            })
            .on('click.ui', '.ui-refresh', () => this.dataSource.reload());
        if (this.dataSource.loaded) this.render();
        else this.dataSource.init();
    }

    render() {
        const { pageSizes, buttonCount, info, refresh, input } = this.o;
        const { page, pageSize } = this.dataSource.state;
        const totalPages = this.dataSource.totalPages();
        const total = this.dataSource.total;
        const from = total ? (page - 1) * pageSize + 1 : 0;
        const button = (target: number, text: string | number, title: string, isDisabled: boolean, className = '') =>
            `<li class="${isDisabled ? 'uk-disabled' : ''} ${className}"><a href="#" data-page="${target}" title="${title}">${text}</a></li>`;

        // Numbers go in blocks; "..." leads to the previous or next block.
        const first = Math.floor((page - 1) / buttonCount!) * buttonCount! + 1;
        const last = Math.min(first + buttonCount! - 1, totalPages);
        let numbers = '';
        if (first > 1) numbers += button(first - 1, '...', 'Más páginas', false, 'ui-number');
        for (let n = first; n <= last; n++) numbers += button(n, n, `Página ${n}`, false, `ui-number ${n === page ? 'uk-active' : ''}`);
        if (last < totalPages) numbers += button(last + 1, '...', 'Más páginas', false, 'ui-number');
        if (input) numbers = `<li class="ui-page-input">Página <input class="uk-input uk-form-small ui-page" type="number"
            min="1" max="${totalPages}" value="${page}" aria-label="Página"> de ${totalPages}</li>`;

        const options = pageSizes && [...new Set([...pageSizes, pageSize])].sort((a, b) => a - b);
        this.$el.html(`
            <ul class="uk-pagination uk-margin-remove">
                ${button(1, '«', 'Primera', page === 1)}${button(page - 1, '‹', 'Anterior', page === 1)}
                ${numbers}
                ${button(page + 1, '›', 'Siguiente', page >= totalPages)}${button(totalPages, '»', 'Última', page >= totalPages)}
            </ul>
            ${options ? `<label class="ui-page-sizes"><select class="uk-select uk-form-small" aria-label="Registros por página">
                ${options.map(t => `<option value="${t}" ${t === pageSize ? 'selected' : ''}>${t}</option>`).join('')}
            </select> <span>por página</span></label>` : ''}
            <span class="ui-summary">
                ${info ? `<span class="uk-text-meta">${from} - ${Math.min(page * pageSize, total)} de ${total} registros</span>` : ''}
                ${refresh ? '<button type="button" class="ui-refresh" title="Actualizar" aria-label="Actualizar" uk-icon="icon: refresh; ratio: .8"></button>' : ''}
            </span>`);
    }

    destroy() {
        this.unsubscribe();
        this.$el.off('.ui');
    }
}
ui.register('pager', UiPager);
