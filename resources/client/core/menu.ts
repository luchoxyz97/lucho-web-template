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
// "requiresSession: true" hides it without a session and "permission: 'users.view'" without that
// permission; "isPublic: true" (on an option or a menu) keeps it available even when login is required.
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

// What the user has no access to is not shown (see isLocked in session.js), and neither are
// the submenus and separators that are left with nothing around them.
function visibleOptions(options: MenuItem[], isPublic?: boolean): MenuItem[] {
    const visible = options.flatMap((option): MenuItem[] => {
        if (option === '-') return [option];
        const anyPublic = isPublic || option.isPublic;
        if (isLocked(option, anyPublic)) return [];
        if (!option.options) return [option];
        const inner = visibleOptions(option.options, anyPublic);
        return inner.length ? [{ ...option, options: inner }] : [];
    });
    return visible.filter((option, i) => option !== '-'
        || (i > 0 && visible[i - 1] !== '-' && visible.slice(i + 1).some(next => next !== '-')));
}

// The same for the menus of the bar: one without options disappears.
function visibleMenus(menus: Menu[]): Menu[] {
    return menus.flatMap((menu): Menu[] => {
        if ((menu.permission || menu.requiresSession) && isLocked(menu)) return [];
        if (!menu.options) return [menu];
        const options = visibleOptions(menu.options, menu.isPublic);
        return options.length ? [{ ...menu, options }] : [];
    });
}

function createMenu(selector: string, menus: Menu[], fallbackAction?: (option?: any) => unknown) {
    menus = visibleMenus(menus);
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
