// Starting point of your system. Used by index-base.html.

registerShortcut('F1', showKeyHelp, 'Muestra esta ayuda');

function welcome() {
    openWindow({
        title: 'Bienvenido',
        icon: 'home',
        width: 360,
        content: `<p>Todo listo para empezar a programar <strong>${escapeHtml(config.name)}</strong>.</p>`,
    });
}

createMenu('#menu', [
    { title: '&Inicio', isPublic: true, options: [
        { text: '&Bienvenida', icon: 'home', action: welcome },
        '-',
        sessionMenuItem(),
    ] },
    userMenu(),
]);

requireLoginIfConfigured();
