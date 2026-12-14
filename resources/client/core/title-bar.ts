// System name (from config.js) and date and time in the title bar.
$(function () {
    $('[data-app-name]').text(`${config.name} v${config.version}`);
    document.title = config.name;

    const format = new Intl.DateTimeFormat('es-AR', {
        day: '2-digit', month: '2-digit', year: 'numeric',
        hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
    });
    const update = () => $('#clock').text(format.format(new Date()));
    update();
    setInterval(update, 1000);
});
