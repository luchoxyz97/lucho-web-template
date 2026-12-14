// Desktop icons.
//
//   createDesktopIcons([{ text: 'Customers', icon: 'users', help: '...', action: myFunction }]);
// With a mouse they open on double click, as in Windows; with a finger or Enter, at once.
UIkit.icon.add({
    chart: '<svg width="20" height="20" viewBox="0 0 20 20" xmlns="http://www.w3.org/2000/svg">'
        + '<path fill="none" stroke="#000" stroke-width="1.1" d="M2.5 2v15.500H18"/>'
        + '<path fill="none" stroke="#000" stroke-width="2" d="M6 15V10M10 15V5M14 15V8"/></svg>',
});

function createDesktopIcons(desktopIcons: DesktopIcon[]) {
    const $box = $('<div>', { class: 'desktop-icons' }).prependTo('#desktop');

    desktopIcons.forEach(desktopIcon => {
        let pointerType = '';
        $('<button>', { type: 'button', class: 'desktop-icon' })
            .prop('disabled', isLocked(desktopIcon))
            .attr('data-help', `${desktopIcon.help ?? desktopIcon.text}. Doble clic para abrir`)
            .html(`<span uk-icon="icon: ${desktopIcon.icon}; ratio: 1.4"></span><span>${escapeHtml(desktopIcon.text)}</span>`)
            .on('pointerdown', e => pointerType = e.pointerType!)
            .on('click', function (e) {
                // detail is 0 with the keyboard and 2 on the second click.
                if (e.detail === 0 || e.detail === 2 || pointerType === 'touch') {
                    this.blur();
                    desktopIcon.action();
                }
            })
            .appendTo($box);
    });
}
