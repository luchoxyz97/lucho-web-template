// Status bar: explains what is being pointed at and which key to use.
$(function () {
    const $text = $('#status-text');
    let timers: number[] = [];

    function update() {
        const $option = $('[data-help]:hover').last();
        const $focused = $(document.activeElement!);
        const $help = $option.length ? $option : $focused.closest('[data-help]');
        const $win = $focused.closest('.mdi');

        let text;
        if (Swal.isVisible()) {
            text = Swal.isLoading() ? 'Espere, por favor...' : 'Presione Enter para confirmar o Esc para salir';
        } else if ($help.length) {
            text = $help.attr('data-help')!;
        } else if ($win.hasClass('minimized')) {
            text = 'Doble clic para restaurar la ventana';
        } else if ($win.length) {
            const $primary = $win.find('[type="submit"]');
            text = $primary.length
                ? `Presione Enter para ${$primary.attr('data-verb') || $primary.text().toLowerCase()} o Esc para cancelar`
                : 'Presione Esc para cerrar';
        } else {
            text = $text.attr('data-default') || 'Presione F1 para ver las teclas de ayuda';
        }
        $text.text(text);
    }

    // Checked right away and again shortly after, once menus and messages have closed.
    function scheduleUpdate() {
        timers.forEach(clearTimeout);
        timers = [30, 300].map(ms => window.setTimeout(update, ms));
    }

    $(document).on('pointerover pointerout focusin focusout click keyup shown hidden', scheduleUpdate);
    update();
});
