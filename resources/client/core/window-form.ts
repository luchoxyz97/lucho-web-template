// Content of a window: body and buttons. The window itself is built by mdi.js
// (openWindow) and the ready-to-use types are in window-types.js.

function windowForm(content: string, onAccept?: WindowOptions['onAccept'], okText = 'Aceptar') {
    return `
        <form class="uk-form-stacked">
            <div class="uk-modal-body">${content}</div>
            <div class="uk-modal-footer uk-text-right">
                ${onAccept ? `<button type="submit" class="uk-button uk-button-primary uk-button-small">${okText}</button>` : ''}
                <button type="button" class="uk-button uk-button-default uk-button-small close-button">
                    ${onAccept ? 'Cancelar' : 'Cerrar'}
                </button>
            </div>
        </form>`;
}

// { name: value } of every field with a "name".
const serializeForm = ($form: JQuery): FormValues => Object.fromEntries($form.serializeArray().map(d => [d.name, d.value]));

function bindForm($win: JQuery, onAccept: WindowOptions['onAccept'], close: () => void) {
    let busy = false;   // so it is not accepted twice while saving
    $win.find('.close-button').on('click', close);
    $win.find('form').on('submit', async function (e) {
        e.preventDefault();
        if (!onAccept || busy) return;
        busy = true;
        try {
            if (await onAccept(serializeForm($(this as HTMLElement))) !== false) close();
        } finally {
            busy = false;
        }
    });
}
