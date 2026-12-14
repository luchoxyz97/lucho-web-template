// Menu for phones: side panel (uk-offcanvas) with the same list as the menu.
function createMobileMenu(menus: Menu[], execute: (option: MenuOption | Menu) => void) {
    const panel = $('#mobile-menu')[0];
    const clean = (text: string) => text.replace('&', '');
    const $link = (text: string, icon?: string) => $('<a>', { href: '#' })
        .append(icon ? $icon(icon, 'item-icon') : '', document.createTextNode(clean(text)));

    async function choose(option: MenuOption | Menu) {
        await UIkit.offcanvas(panel).hide();
        execute(option);
    }

    function buildItems(option: MenuItem): JQuery[] {
        if (option === '-') return [$('<li>', { class: 'uk-nav-divider' })];

        // Submenus are shown expanded, under their name.
        if (option.options) {
            return [$('<li>', { class: 'uk-nav-header' }).text(clean(option.text)), ...option.options.flatMap(buildItems)];
        }

        const $a = $link(option.text, option.icon).on('click', e => {
            e.preventDefault();
            if (!option.disabled) choose(option);
        });
        return [$('<li>', { class: option.disabled ? 'uk-disabled' : '' }).append($a)];
    }

    const $nav = $('<ul>', { class: 'uk-nav uk-nav-default' });
    menus.forEach(menu => {
        const $title = $link(menu.title, menu.icon);

        // A button of the bar also goes next to "Menú", in plain sight.
        if (menu.action) {
            $title.on('click', e => {
                e.preventDefault();
                choose(menu);
            });
            $nav.append($('<li>').append($title));
            $('<button>', { type: 'button', class: 'uk-button uk-button-small session-button' })
                .text(clean(menu.title))
                .on('click', () => execute(menu))
                .appendTo('.mobile-bar');
            return;
        }

        $title.append($('<span uk-nav-parent-icon>'));
        const $sub = $('<ul>', { class: 'uk-nav-sub' }).append(menu.options!.flatMap(buildItems));
        $('<li>', { class: 'uk-parent' }).append($title, $sub).appendTo($nav);
    });

    $(panel).find('.uk-offcanvas-bar').append($nav);
    UIkit.nav($nav[0]);
}
