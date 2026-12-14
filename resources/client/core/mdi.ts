// MDI windows: they live inside the desktop (between the menu and the status bar),
// do not block the menu and there can be several. Maximizable ones can also be minimized
// and resized; the others are "fixed" (About, help).
//
//   const win = openWindow({
//       title: 'Customers',
//       icon: 'users',                // UIkit icon for the title bar
//       content: '<p>...</p>',        // body HTML
//       width: 420, height: 300,      // without "height" it fits the content
//       maximizable: true,            // can be minimized, maximized and resized
//       unique: true,                 // if already open, it is brought to the front
//       okText: 'Guardar',
//       onAccept: data => { ... },    // without it there is only "Cerrar"; return false to keep it open
//       onOpen: win => { ... },
//       onClose: () => { ... },
//   });
// Returns { $el, isNew, close(), minimize(), maximize(), restore() }.
// "isNew" is false if it was unique and already open.
let zCounter = 0;

const $windows = () => $('.mdi');
const apiOf = (element: Element | JQuery): MdiWindow => $(element as Element).data('window');
const $mdiArea = () => $('#desktop');

function activateMdi($win: JQuery) {
    if (!$win.length || $win.hasClass('active')) return;
    $windows().removeClass('active');
    $win.addClass('active').css('z-index', ++zCounter);
}

// The keyboard follows the active window: it returns to the last field used in it.
function focusMdi($win: JQuery) {
    // With a message open, focus is not taken away from it.
    if (!$win.length || Swal.isVisible()) return;
    if ($win.hasClass('minimized')) return void $win.trigger('focus');
    const active = document.activeElement;
    if ($(active!).is('input, select, textarea') && $.contains($win[0], active!)) return;
    const lastFocused = $win.data('lastFocus');
    let $target = lastFocused ? $(lastFocused) : $win.find('input:visible, select:visible, textarea:visible, button.uk-button').first();
    ($target.length ? $target : $win).trigger('focus');
}

// The visible ones, from back to front.
const visibleWindows = (): HTMLElement[] => $windows().not('.minimized').toArray()
    .sort((a, b) => Number(a.style.zIndex) - Number(b.style.zIndex));

// After minimizing or closing, the topmost visible window becomes the active one.
function activateNext() {
    const next = visibleWindows().pop();
    if (next) {
        activateMdi($(next));
        focusMdi($(next));
    } else {
        $windows().removeClass('active');
        if ($(document.activeElement!).closest('.mdi').length) (document.activeElement as HTMLElement).blur();
    }
}

// Minimized windows are laid out at the bottom, left to right and then upwards.
function arrangeMinimized() {
    const available = $mdiArea().width()!;
    const width = Math.min(230, available);
    const perRow = Math.max(1, Math.floor(available / width));

    $windows().filter('.minimized').toArray()
        .sort((a, b) => Number(a.dataset.queued) - Number(b.dataset.queued))
        .forEach((v, i) => $(v).css({
            '--min-width': width + 'px',
            '--min-x': (i % perRow) * width + 'px',
            '--min-row': String(Math.floor(i / perRow)),
        }));
}

// While it has not been moved or resized (it has "data-offset"), it stays centered.
function centerMdi($win: JQuery) {
    const offset = $win.attr('data-offset');
    if (offset === undefined || $win.is('.maximized, .minimized')) return;
    const $area = $win.parent();
    const middle = (space: number) => Math.max(0, Math.round(space / 2) + Number(offset));
    $win.css({
        left: middle($area.width()! - $win.outerWidth()!),
        top: middle($area.height()! - $win.outerHeight()!),
    });
}

// The area can change size after opening (the page still being laid out,
// the browser growing, the phone being rotated).
const mdiObserver = new ResizeObserver(() => requestAnimationFrame(
    () => $windows().each((_, v) => centerMdi($(v)))));
mdiObserver.observe($mdiArea()[0]);

function openWindow({
    title, icon = 'file', content = '', width = 420, height, maximizable, unique = !maximizable,
    okText, onAccept, onOpen, onClose,
}: WindowOptions): MdiWindow {
    const existing = unique ? $windows()
        .filter((_, v) => !!v.dataset.unique && $(v).find('.mdi-title').text() === title).first() : null;
    if (existing && existing.length) {
        const api = apiOf(existing);
        if (existing.hasClass('minimized')) api.restore();
        activateMdi(existing);
        focusMdi(existing);
        api.isNew = false;
        return api;
    }

    const $area = $mdiArea();
    const $win = $('<section>', { class: 'window mdi' + (maximizable ? '' : ' fixed'), tabindex: -1 })
        .html(`
            <div class="mdi-titlebar uk-background-primary">
                <span class="mdi-icon" uk-icon="icon: ${icon}; ratio: .8"></span>
                <span class="mdi-title"></span>
                ${maximizable ? `<button type="button" class="mdi-minimize"></button>
                <button type="button" class="mdi-maximize"></button>` : ''}
                <button type="button" class="mdi-close close-button" uk-icon="icon: close; ratio: .8" title="Cerrar"></button>
            </div>
            ${windowForm(content, onAccept, okText)}`)
        .css('width', width);
    if (height) $win.css('height', height);
    if (unique) $win.attr('data-unique', 'yes');

    const $bar = $win.find('.mdi-titlebar');
    const $minButton = $win.find('.mdi-minimize');
    const $maxButton = $win.find('.mdi-maximize');
    $win.find('.mdi-title').text(title);
    const hasState = (className: string) => $win.hasClass(className);

    // The buttons show what will happen depending on the state, as in Windows.
    function updateButtons() {
        const setIcon = ($button: JQuery, name: string, text: string) =>
            $button.attr({ 'uk-icon': `icon: ${name}; ratio: .7`, title: text });
        if (hasState('minimized')) setIcon($minButton, 'copy', 'Restaurar');
        else setIcon($minButton, 'minus', 'Minimizar');
        if (hasState('maximized') && !hasState('minimized')) setIcon($maxButton, 'copy', 'Restaurar');
        else setIcon($maxButton, 'expand', 'Maximizar');
    }

    function minimize() {
        if (!maximizable || hasState('minimized')) return;
        $win.attr('data-queued', Date.now()).addClass('minimized');
        arrangeMinimized();
        updateButtons();
        $win.removeClass('active');
        activateNext();
    }

    // Leaves the minimized state: it comes back as it was (normal or maximized).
    function restore() {
        $win.removeClass('minimized');
        arrangeMinimized();
        updateButtons();
        activateMdi($win);
        focusMdi($win);
    }

    function maximize() {
        if (!maximizable) return;
        if (hasState('minimized')) {
            $win.addClass('maximized');
            restore();
            return;
        }
        $win.toggleClass('maximized');
        updateButtons();
    }

    function close() {
        if (!$win[0].isConnected) return;
        onClose?.();
        mdiObserver.unobserve($win[0]);
        ui.destroy($win);
        $win.remove();
        arrangeMinimized();
        activateNext();
    }

    // Takes it out of maximized and of "centered", so it can be placed by hand.
    function release() {
        $win.removeClass('maximized').removeAttr('data-offset');
        if (maximizable) updateButtons();
    }

    const api: MdiWindow = { $el: $win, isNew: true, close, minimize, maximize, restore, release };
    $win.data('window', api).appendTo($area);
    if (maximizable) updateButtons();
    ui.init($win);   // the components (data-role) that the content brings

    // It appears in the center. If there are others, it is shifted a bit so all can be seen.
    const used = $windows().not($win).filter('[data-offset]').toArray().map(v => Number(v.dataset.offset));
    let offset = 0;
    while (used.includes(offset)) offset += 24;
    $win.attr('data-offset', offset);
    centerMdi($win);
    mdiObserver.observe($win[0]);

    if (maximizable) {
        makeResizable($win);
        $minButton.on('click', () => hasState('minimized') ? restore() : minimize());
        $maxButton.on('click', maximize);
        $bar.on('dblclick', e => {
            if ($(e.target).closest('button').length) return;
            hasState('minimized') ? restore() : maximize();
        });
    }

    draggable($bar, () => {
        if (hasState('maximized') || hasState('minimized')) return;
        const { offsetLeft, offsetTop } = $win[0];
        return (dx: number, dy: number) => $win.removeAttr('data-offset').css({
            left: clamp(offsetLeft + dx, 0, $area.width()! - $win.outerWidth()!),
            top: clamp(offsetTop + dy, 0, $area.height()! - $win.outerHeight()!),
        });
    });

    $win
        .on('pointerdown', e => {
            activateMdi($win);
            if (!$(e.target).closest('button').length) focusMdi($win);
        })
        .on('focusin', e => {
            activateMdi($win);
            if ($(e.target).is('input, select, textarea')) $win.data('lastFocus', e.target);
        })
        .on('keydown', e => {
            if (e.key === 'Escape' && !hasState('minimized')) close();
            // As in Windows, Enter also accepts from a list or a checkbox.
            if (e.key === 'Enter' && $(e.target).is('select, [type="checkbox"]')) {
                e.preventDefault();
                const okButton = $win.find('[type="submit"]')[0];
                if (okButton) $win.find('form')[0]!.requestSubmit(okButton);
            }
        });
    bindForm($win, onAccept, close);

    activateMdi($win);
    const $first = $win.find('[autofocus]');
    ($first.length ? $first : $win.find('button.uk-button')).first().trigger('focus');
    onOpen?.(api);
    return api;
}

// If the browser shrinks, no window is left out of reach.
$(window).on('resize', () => {
    const $area = $mdiArea();
    $windows().not('.maximized, .minimized').each((_, v) => void $(v).css({
        left: clamp(v.offsetLeft, 0, $area.width()! - v.offsetWidth),
        top: clamp(v.offsetTop, 0, $area.height()! - v.offsetHeight),
    }));
    arrangeMinimized();
});

// ---------- Arranging the windows ("Ventana" menu) ----------
function cascadeWindows() {
    const $area = $mdiArea();
    visibleWindows().forEach((v, i) => {
        apiOf(v).release();
        $(v).css({
            left: clamp(i * 28, 0, $area.width()! - v.offsetWidth),
            top: clamp(i * 28, 0, $area.height()! - v.offsetHeight),
        });
    });
}

function tileWindows() {
    const $area = $mdiArea();
    const list = visibleWindows().filter(v => !$(v).hasClass('fixed'));
    const columns = Math.ceil(Math.sqrt(list.length));
    const rows = Math.ceil(list.length / columns);
    list.forEach((v, i) => {
        apiOf(v).release();
        $(v).css({
            left: (i % columns) * $area.width()! / columns,
            top: Math.floor(i / columns) * $area.height()! / rows,
            width: $area.width()! / columns,
            height: $area.height()! / rows,
        });
    });
}

const minimizeAll = () => visibleWindows().forEach(v => apiOf(v).minimize());
const closeAll = () => $windows().each((_, v) => apiOf(v).close());
