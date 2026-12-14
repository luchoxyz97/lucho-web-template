// Advanced filter (like Filter): conditions and groups, joined with "all" (and) or "any" (or).
//
//   $('#f').uiFilter({ dataSource, fields: [
//       { field: 'name', title: 'Nombre' },
//       { field: 'balance', title: 'Saldo', type: 'number' },
//       { field: 'branch', title: 'Sucursal', type: 'list', options: ['Centro', 'Norte'] },
//   ] });
class UiFilter implements UiComponent {
    $el: JQuery;
    o: FilterOptions;
    dataSource: DataSource;
    fields: (FilterField & { type: FieldType })[];
    $root: JQuery;

    constructor($el: JQuery, o: FilterOptions) {
        this.$el = $el.addClass('ui-filter');
        this.o = o;
        this.dataSource = o.dataSource;
        this.fields = o.fields.map(c => ({ ...c, type: c.type ?? 'text' }));
        $el.html(`
            <div class="ui-root"></div>
            <div class="ui-filter-buttons">
                <button type="button" data-filter-action="apply"></button>
                <button type="button" data-filter-action="clear"></button>
            </div>`);
        const button = (action: string, options: ButtonOptions) => $el.find(`[data-filter-action="${action}"]`).uiButton(options);
        button('apply', { text: 'Aplicar', icon: 'check', style: 'primary', action: () => this.apply() });
        button('clear', { text: 'Limpiar', icon: 'close', action: () => this.clear() });
        this.$root = $el.children('.ui-root');

        $el.on('change.ui', '.ui-field', e => this.buildInputs($(e.target).closest('.ui-condition')))
            .on('change.ui', '.ui-operator', e => $(e.target).closest('.ui-condition').find('.ui-value')
                .prop('disabled', NO_VALUE_OPERATORS.includes(e.target.value)))
            .on('click.ui', '.ui-add-condition', e => this.addCondition($(e.currentTarget).closest('.ui-group')))
            .on('click.ui', '.ui-add-group', e => this.addGroup($(e.currentTarget).closest('.ui-group').children('.ui-conditions')))
            .on('click.ui', '.ui-remove', e => $(e.currentTarget).closest('.ui-condition').remove())
            .on('click.ui', '.ui-remove-group', e => $(e.currentTarget).closest('.ui-group').remove())
            .on('keydown.ui', '.ui-value', e => {
                if (e.key !== 'Enter') return;
                e.preventDefault();
                this.apply();
            });
        this.addGroup(this.$root);
    }

    addGroup($target: JQuery) {
        const isRoot = $target.is(this.$root);
        const $group = $(`
            <div class="ui-group">
                <div class="ui-group-bar">
                    <select class="uk-select uk-form-small ui-logic" aria-label="Unión">
                        <option value="and">Cumplir todas (Y)</option><option value="or">Cumplir cualquiera (O)</option>
                    </select>
                    <button type="button" class="uk-button uk-button-default uk-button-small ui-add-condition">+ Condición</button>
                    <button type="button" class="uk-button uk-button-default uk-button-small ui-add-group">+ Grupo</button>
                    ${isRoot ? '' : '<button type="button" class="ui-remove-group" uk-icon="icon: trash; ratio: .8" title="Quitar grupo"></button>'}
                </div>
                <div class="ui-conditions"></div>
            </div>`).appendTo($target);
        this.addCondition($group);
    }

    addCondition($group: JQuery = this.$root.children('.ui-group')) {
        const $condition = $(`
            <div class="ui-condition">
                <select class="uk-select uk-form-small ui-field" aria-label="Campo">
                    ${this.fields.map((c, i) => `<option value="${i}">${escapeHtml(c.title)}</option>`).join('')}
                </select>
                <select class="uk-select uk-form-small ui-operator" aria-label="Condición"></select>
                <span class="ui-value-box"></span>
                <button type="button" class="ui-remove" uk-icon="icon: trash; ratio: .8" title="Quitar"></button>
            </div>`).appendTo($group.children('.ui-conditions'));
        this.buildInputs($condition);
    }

    // The operator and the value editor depend on the field type.
    buildInputs($condition: JQuery) {
        const field = this.fields[Number($condition.find('.ui-field').val())];
        $condition.find('.ui-operator').html(operatorOptions(field.type));
        $condition.find('.ui-value-box').html(valueEditor(field, 'ui-value'));
    }

    // What is entered in a group, without incomplete conditions. Returns null if nothing is left.
    read($group: JQuery = this.$root.children('.ui-group')): DataFilter | null {
        const filters = $group.children('.ui-conditions').children().toArray().map((el): DataFilter | null => {
            const $el = $(el);
            if ($el.is('.ui-group')) return this.read($el);
            const condition = {
                field: this.fields[Number($el.find('.ui-field').val())].field,
                operator: $el.find('.ui-operator').val() as string,
                value: $el.find('.ui-value').val(),
            };
            return NO_VALUE_OPERATORS.includes(condition.operator) || String(condition.value).trim() !== '' ? condition : null;
        }).filter(f => f !== null);
        return filters.length ? { logic: $group.find('> .ui-group-bar .ui-logic').val() as string, filters } : null;
    }

    apply() {
        const group = this.read();
        // Joined with "and" they can go loose: that way the grid recognises the filtered column.
        this.dataSource.filter(!group ? [] : group.logic === 'and' ? group.filters! : [group]);
    }

    clear() {
        this.$root.empty();
        this.addGroup(this.$root);
        this.dataSource.filter([]);
    }

    destroy() {
        this.$el.off('.ui');
    }
}
ui.register('filter', UiFilter);
