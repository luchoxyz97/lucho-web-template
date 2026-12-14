// Keyboard help: the general keys plus the registered shortcuts.
function showKeyHelp() {
    const keys = [
        ['Alt', 'Ir al menú y ver las letras subrayadas'],
        ['Alt + letra', 'Abrir un menú'],
        ['Flechas', 'Moverse por el menú'],
        ['Enter', 'Elegir la opción o aceptar'],
        ['Esc', 'Volver atrás o cerrar'],
        ...Object.values(shortcuts).map(a => [a.combo.replace('+', ' + '), a.description.replace(/\.+$/, '')]),
    ];
    openWindow({
        title: 'Teclas de ayuda',
        icon: 'question',
        width: 380,
        content: `<table class="uk-table uk-table-small uk-table-divider uk-margin-remove"><tbody>
            ${keys.map(([key, use]) => `<tr><td class="uk-text-nowrap"><strong>${escapeHtml(key)}</strong></td><td>${escapeHtml(use)}</td></tr>`).join('')}
        </tbody></table>`,
    });
}
