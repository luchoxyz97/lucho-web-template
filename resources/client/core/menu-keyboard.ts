// Keyboard handling of the menu, as in Windows:
// Alt marks the letters, Alt+letter opens, arrows move, Esc goes back one level.
function initMenuKeyboard($bar: JQuery) {
    const titles = (): HTMLElement[] => $bar.find('.uk-navbar-nav > li > a').toArray();
    const options = (box: Element): HTMLElement[] => $(box).find('> ul > li:not(.uk-disabled) > a').toArray();
    const focusOption = (box: Element, i = 0) => setTimeout(() => options(box).at(i)?.focus(), 30);
    const showMnemonics = (on: boolean) => $bar.toggleClass('show-mnemonics', on);
    const busy = () => $('.uk-offcanvas.uk-open').length || Swal.isVisible();
    const inMenuBar = (element: Node | null) => $bar[0].contains(element);
    const submenu = (link: Element): HTMLElement | undefined => $(link).next('.uk-drop')[0];
    const letterOf = (element: Element) => $(element).attr('data-letter');

    function openMenu(title: HTMLElement, withFocus = true) {
        closeMenus();
        const box = title.nextElementSibling;
        title.focus();
        if (!box) return;     // it is a button of the bar
        UIkit.drop(box).show();
        if (withFocus) focusOption(box);
    }

    // With the letter or Enter, a menu opens and a button runs.
    const choose = (title: HTMLElement) => title.nextElementSibling ? openMenu(title) : title.click();

    function openSubmenu(link: Element) {
        UIkit.drop(submenu(link)!).show();
        focusOption(submenu(link)!);
    }

    let altOnly = false;   // Alt pressed with no other key

    function handleKey(e: KeyboardEvent) {
        if (busy()) return false;
        const letter = e.key.toLowerCase();

        if (e.key === 'Alt') {
            altOnly = true;
            showMnemonics(true);
            return true;
        }
        altOnly = false;

        if (e.altKey) {
            const title = titles().find(t => letterOf(t) === letter);
            if (title) choose(title);
            return !!title;
        }
        if (e.ctrlKey || e.metaKey) return false;

        const box = $bar.find('.uk-navbar-dropdown.uk-open')[0];
        const openSub = $bar.find('.uk-dropdown.uk-open')[0];
        const focused = document.activeElement as HTMLElement;
        if (!box && !inMenuBar(focused)) return false;

        const title = (box ? box.previousElementSibling : focused) as HTMLElement;
        const level = openSub && openSub.contains(focused) ? openSub : box;
        const moveSideways = (step: number) => {
            const t = titles();
            const target = t[(t.indexOf(title) + step + t.length) % t.length];
            if (box) openMenu(target);
            else target.focus();
        };
        const goBack = () => {
            (openSub!.previousElementSibling as HTMLElement).focus();
            // With a pause: on receiving focus, UIkit shows the submenu again.
            setTimeout(() => UIkit.drop(openSub!).hide(false), 30);
        };

        switch (e.key) {
            case 'ArrowDown':
            case 'ArrowUp': {
                const down = e.key === 'ArrowDown';
                if (!box) { openMenu(title); break; }
                const list = options(level!);
                const i = list.indexOf(focused);
                const next = i < 0 ? (down ? 0 : -1) : (i + (down ? 1 : -1)) % list.length;
                list.at(next)?.focus();
                break;
            }
            case 'ArrowRight':
                if (box && level === box && box.contains(focused) && submenu(focused)) openSubmenu(focused);
                else moveSideways(1);
                break;
            case 'ArrowLeft':
                if (level === openSub && openSub) goBack();
                else moveSideways(-1);
                break;
            case 'Escape':
                if (openSub) goBack();
                else if (box) { closeMenus(); title.focus(); }
                else { focused.blur(); showMnemonics(false); }
                break;
            case 'Enter':
                if (!box) { choose(title); break; }
                if (!level!.contains(focused)) return false;
                if (submenu(focused)) openSubmenu(focused);
                else focused.click();
                break;
            default: {
                // Underlined letter of an option (or of a title if no menu is open).
                const target = (box ? options(level!) : titles()).find(a => letterOf(a) === letter);
                if (!target) return false;
                if (!box) choose(target);
                else if (submenu(target)) openSubmenu(target);
                else target.click();
            }
        }
        showMnemonics(true);
        return true;
    }

    // addEventListener is used because jQuery has no capture phase, needed
    // to take priority over UIkit's own keyboard handling.
    window.addEventListener('keydown', e => {
        if (handleKey(e)) {
            e.preventDefault();
            e.stopImmediatePropagation();
        }
    }, true);

    $(window).on('keyup', e => {
        if (e.key !== 'Alt') return;
        if (!altOnly) {
            // It was a shortcut (Alt+N, for example): if the menu was not left in use, remove the letters.
            if (!inMenuBar(document.activeElement)) showMnemonics(false);
            return;
        }
        altOnly = false;
        e.preventDefault();   // stops the browser from opening its own menu
        if (inMenuBar(document.activeElement)) {
            closeMenus();
            (document.activeElement as HTMLElement).blur();
            showMnemonics(false);
        } else {
            titles()[0].focus();
        }
    });

    $(document).on('pointerdown', () => showMnemonics(false));
}
