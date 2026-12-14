// What the grid and the advanced filter share: operators per field type,
// the value editor and the floating panel of the menus.
const OPERATORS: Record<FieldType, Record<string, string>> = {
    text: {
        contains: 'Contiene', doesnotcontain: 'No contiene', eq: 'Es igual a', neq: 'Es distinto de',
        startswith: 'Empieza con', endswith: 'Termina con', isempty: 'Está vacío', isnotempty: 'No está vacío',
    },
    number: {
        eq: 'Es igual a', neq: 'Es distinto de', gte: 'Es mayor o igual a', gt: 'Es mayor que',
        lte: 'Es menor o igual a', lt: 'Es menor que',
    },
    date: {
        eq: 'Es el', neq: 'No es el', gte: 'Es desde el', gt: 'Es posterior al',
        lte: 'Es hasta el', lt: 'Es anterior al',
    },
    list: { eq: 'Es', neq: 'No es' },
};

UIkit.icon.add({
    funnel: '<svg width="20" height="20" viewBox="0 0 20 20"><path fill="none" stroke="#000" stroke-width="1.6" stroke-linejoin="round" d="M2.5 3.5h15L12 10.2v6.3l-4-2.2v-4.1z"/></svg>',
});

const operatorOptions = (type: FieldType, selected?: string) => Object.entries(OPERATORS[type])
    .map(([value, text]) => `<option value="${value}" ${value === selected ? 'selected' : ''}>${text}</option>`).join('');

// The control to type the value, depending on the field type ({ type, title, options }).
function valueEditor(field: EditorField, className = '', placeholderText = '(elegir)') {
    const label = `aria-label="Valor de ${escapeHtml(field.title)}"`;
    if (field.type === 'list') {
        return `<select class="uk-select uk-form-small ${className}" ${label}><option value="">${placeholderText}</option>
            ${field.options!.map(v => `<option>${escapeHtml(v)}</option>`).join('')}</select>`;
    }
    const type = ({ number: 'number', date: 'date' } as Record<string, string>)[field.type!] ?? 'text';
    return `<input class="uk-input uk-form-small ${className}" type="${type}" step="any" ${label}>`;
}

// A UIkit panel opened by the button. It hangs from the body so that the window does not clip it.
function popupFor($button: JQuery, { className = '', onOpen }: { className?: string; onOpen?: ($panel: JQuery) => unknown } = {}) {
    const $panel = $(`<div class="uk-dropdown ui-menu ${className}"></div>`).insertAfter($button);
    const drop = UIkit.dropdown($panel[0], {
        mode: 'click', pos: 'bottom-left', offset: 2, animation: false as unknown as string, container: document.body as unknown as string,   // UIkit types say string
    });
    const close = () => {
        drop.hide(false);
        $button.trigger('focus');
    };
    // Focus moves into the panel: that way Esc closes it and not the window behind.
    $button.on('keydown', e => {
        if (e.key !== 'Escape' || !$panel.hasClass('uk-open')) return;
        e.stopPropagation();
        close();
    });
    $panel.on('beforeshow', e => { if (e.target === $panel[0]) onOpen?.($panel); })
        .on('shown', () => $panel.find('input, select, button').filter(':visible').first().trigger('focus'))
        .on('keydown', e => {
            e.stopPropagation();
            if (e.key === 'Escape') close();
        });
    return {
        $panel,
        close,
        destroy() {
            drop.$destroy!();
            $panel.remove();
        },
    };
}
