// Form fields described as data, to avoid writing HTML by hand.
//
//   { name: 'email',              // key of the value
//     label: 'Email',
//     type: 'email',              // text (default), password, number, date, tel, email,
//                                 // textarea, select, checkbox or dropdown
//     icon: 'mail',               // UIkit icon inside the field
//     required: true,
//     options: ['A', 'B'],        // for select: strings or { value, text }
//     step: 1,                    // for number: 'any' (default) accepts decimals, 1 only integers
//     width: '1-2',               // half a row (on large screens)
//     component: { ... },         // for dropdown: component options (see ui/dropdown.js)
//   }

function fieldsHtml(fields: Field[], data: FormValues = {}) {
    return `<div class="uk-grid-small uk-child-width-1-1" uk-grid>${fields.map((field, i) => {
        const { name, label, type = 'text', icon, required, options = [], width } = field;
        const value = data[name] ?? '';
        const attributes = `name="${name}" ${i === 0 ? 'autofocus' : ''}`;
        const title = escapeHtml(label) + (required ? ' <span class="uk-text-danger">*</span>' : '');
        const className = width ? `class="uk-width-${width}@s"` : '';

        if (type === 'checkbox') {
            return `<div ${className}><label><input class="uk-checkbox" type="checkbox" ${attributes} ${value ? 'checked' : ''}> ${title}</label></div>`;
        }
        if (type === 'dropdown') {
            // No <label>: a click on the title would open and close the list.
            return `<div ${className}><div class="uk-form-label">${title}</div><div data-field="${name}"></div></div>`;
        }

        let control;
        if (type === 'select') {
            control = `<select class="uk-select uk-form-small" ${attributes}>${options.map(o => {
                const { value: v, text } = typeof o === 'object' ? o : { value: o, text: o };
                return `<option value="${escapeHtml(v)}" ${String(v) === String(value) ? 'selected' : ''}>${escapeHtml(text)}</option>`;
            }).join('')}</select>`;
        } else if (type === 'textarea') {
            control = `<textarea class="uk-textarea uk-form-small" rows="3" ${attributes}>${escapeHtml(value)}</textarea>`;
        } else {
            control = `<input class="uk-input uk-form-small" type="${type}" value="${escapeHtml(value)}" ${attributes}
                ${type === 'password' ? `autocomplete="${field.autocomplete ?? 'current-password'}"` : ''}
                ${type === 'number' ? `step="${field.step ?? 'any'}"` : ''}>`;
            if (icon) control = `<span class="uk-form-icon" uk-icon="icon: ${icon}; ratio: .8"></span>${control}`;
        }
        return `<div ${className}><label class="uk-display-block">${title}
            <span class="uk-inline uk-width-1-1">${control}</span></label></div>`;
    }).join('')}</div>`;
}

// Builds the fields that are components. Call after putting fieldsHtml on the page.
function initFields($container: JQuery, fields: Field[], data: FormValues = {}) {
    fields.filter(c => c.type === 'dropdown').forEach(({ name, component }) => {
        $container.find(`[data-field="${name}"]`).uiDropdown({ name, value: data[name], ...component });
    });
}

// Returns { name: value }: checkboxes as true/false and numbers as numbers.
function readFields($form: JQuery, fields: Field[]): FormValues {
    return Object.fromEntries(fields.map(({ name, type }) => {
        const $control = $form.find(`[name="${name}"]`);
        if (type === 'checkbox') return [name, $control.prop('checked')];
        if (type === 'number') return [name, $control.val() === '' ? null : Number($control.val())];
        return [name, $control.val()];
    }));
}

// Reports the first wrong field and leaves the cursor there. "reveal" lets the caller
// bring it into view first (for example, by switching tabs).
async function validateFields($form: JQuery, fields: Field[], reveal?: ($control: JQuery) => unknown) {
    for (const { name, label, type, required } of fields) {
        const $control = $form.find(`[name="${name}"]`);
        const isEmpty = type === 'checkbox' ? !$control.prop('checked') : !String($control.val() ?? '').trim();
        const isValid = ($control[0] as HTMLInputElement).validity?.valid ?? true;
        const problem = required && isEmpty ? `Complete el campo "${label}"`
            : !isValid ? `Revise el campo "${label}"` : '';
        if (problem) {
            reveal?.($control);
            await Message.error(problem, '', { returnFocus: false });
            (type === 'dropdown' ? $control.parent().find('button').first() : $control).trigger('focus');
            return false;
        }
    }
    return true;
}
