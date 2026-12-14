function showAbout() {
    openWindow({
        title: 'Acerca de',
        icon: 'info',
        width: 320,
        content: `<p><strong>${escapeHtml(config.name)}</strong><br>Versión ${escapeHtml(config.version)}</p>`,
    });
}
