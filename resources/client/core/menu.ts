// Desktop menu bar (uk-navbar), built from a list.
//
//   createMenu('#menu', [
//       { title: '&Archivo', options: [              // & marks the keyboard letter
//           { text: '&Nuevo', icon: 'file', shortcut: 'Alt+N', action: myFunction },
//           '-',                                     // separator
//           { text: '&Guardar', disabled: true },
//           { text: 'E&xportar', options: [...] },   // submenu
//       ] },
//   ], fallbackAction);
// "requiresSession: true" greys it out without a session; "isPublic: true" (on an option or a menu)
// keeps it available even when login is required.
// A menu with "alignRight: true" goes on the right side of the bar; it may have an "icon".
// With "action" instead of "options", it is a button on the bar.

const $icon = (name?: string, className = '') => {
    const $span = $('<span>', { class: className });
    if (name) $span.attr('uk-icon', `icon: ${name}; ratio: .8`);
    return $span;
};

// '&Archivo' → <span><u>A</u>rchivo</span>, and keeps the letter on the link.
function setLabel($link: JQuery, text: string) {
    const [before, after] = text.split('&');
    const $label = $('<span>').text(before);
    if (after) {
        $link.attr('data-letter', after[0].toLowerCase());
        $label.append($('<u>').text(after[0]), document.createTextNode(after.slice(1)));
    }
    $link.append($label);
}

function closeMenus() {
    $('.menu-bar .uk-drop.uk-open').each((_, menu) => void UIkit.drop(menu).hide(false));
}

// Options that require a session are greyed out (see isLocked in session.js).
function applySession(options: MenuItem[], isPublic?: boolean): MenuItem[] {
    return options.map((option): MenuItem => {
        if (option === '-') return option;
        const anyPublic = isPublic || option.isPublic;
        if (isLocked(option, anyPublic)) return { ...option, disabled: true, options: undefined };
        return option.options ? { ...option, options: applySession(option.options, anyPublic) } : option;
    });
}

function createMenu(selector: string, menus: Menu[], fallbackAction?: (option?: any) => unknown) {
    menus = menus.map(m => m.options ? { ...m, options: applySession(m.options, m.isPublic) } : m);
    const $bar = $(selector).addClass('uk-navbar');   // a single row from the start

    function execute(option: MenuOption | Menu) {
        closeMenus();
        (document.activeElement as HTMLElement).blur();
        (option.action || fallbackAction)!(option);
    }

    function buildList(options: MenuItem[]): JQuery {
        const $ul = $('<ul>', { class: 'uk-nav uk-navbar-dropdown-nav uk-padding-remove' });

        options.forEach(option => {
            if (option === '-') {
                $ul.append($('<li>', { class: 'uk-nav-divider' }));
                return;
            }
            const $li = $('<li>', { class: option.disabled ? 'uk-disabled' : '' }).appendTo($ul);
            const $link = $('<a>', { href: '#' }).append($icon(option.icon, 'item-icon')).appendTo($li);
            setLabel($link, option.text);

            if (option.options) {
                $link.append($icon('chevron-right', 'uk-margin-auto-left'));
                $('<div>', { class: 'uk-dropdown' })   // hidden from the start, without waiting for UIkit
                    .attr('uk-dropdown', 'mode: hover; pos: right-top; offset: 0; animation: false; delay-hide: 300')
                    .append(buildList(option.options))
                    .appendTo($li);
            } else if (option.shortcut) {
                $link.append($('<span>', { class: 'uk-margin-auto-left shortcut' }).text(option.shortcut));
                if (!option.disabled) {
                    registerShortcut(option.shortcut, () => execute(option), option.help ?? option.text.replace('&', ''));
                }
            }

            // Text for the status bar.
            const letter = $link.attr('data-letter');
            const keyHint = option.disabled ? ''
                : option.options ? 'Presione → para abrir'
                : option.shortcut ? `Presione ${option.shortcut}`
                : letter ? `Presione la letra ${letter.toUpperCase()}` : '';
            $link.attr('data-help', [option.help, keyHint].filter(Boolean).join('. '));

            $link
                // As in Windows, the highlight follows the mouse.
                .on('pointerenter', () => $link[0].focus({ preventScroll: true }))
                .on('click', e => {
                    e.preventDefault();
                    if (!option.options && !option.disabled) execute(option);
                });
        });

        return $ul;
    }

    const createSide = (className: string) => $('<div>', { class: className }).append($('<ul>', { class: 'uk-navbar-nav' })).appendTo($bar);
    const $left = createSide('uk-navbar-left');
    const $right = createSide('uk-navbar-right');

    menus.forEach(menu => {
        const $li = $('<li>').appendTo((menu.alignRight ? $right : $left).children('ul'));
        const $title = $('<a>', { href: '#' }).appendTo($li);
        if (menu.icon) $title.append($icon(menu.icon, 'uk-margin-small-right'));
        setLabel($title, menu.title);
        const letter = $title.attr('data-letter')?.toUpperCase();

        if (menu.action) {
            $title.addClass('session-button')
                .attr('data-help', `${menu.help}. Presione Alt+${letter}`)
                .on('click', e => {
                    e.preventDefault();
                    execute(menu);
                });
            return;
        }
        if (letter) $title.attr('data-help', `Presione Alt+${letter} para abrir este menú`);

        const $dropdown = $('<div>', { class: 'uk-navbar-dropdown uk-drop' })
            .append(buildList(menu.options!))
            .appendTo($li);

        // UIkit does not switch menus with the mouse in "click" mode; a desktop does.
        $title.on('pointerenter', e => {
            const opened = $bar.find('.uk-navbar-dropdown.uk-open')[0];
            if (e.pointerType === 'mouse' && opened && opened !== $dropdown[0]) {
                UIkit.drop(opened).hide(false);
                UIkit.drop($dropdown[0]).show();
            }
        });
    });

    // When switching to another window, menus close.
    $(window).on('blur', closeMenus);

    initMenuKeyboard($bar);
    createMobileMenu(menus, execute);
}
