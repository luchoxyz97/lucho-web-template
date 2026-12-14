// Resizing a window from its edges and corners, as in Windows.
// The letters are compass points: n (top), s (bottom), e (right), w (left).
function makeResizable($win: JQuery, minWidth = 280, minHeight = 180) {
    ['n', 's', 'e', 'w', 'ne', 'nw', 'se', 'sw'].forEach(direction => {
        const $edge = $('<div>', { class: 'mdi-edge edge-' + direction }).appendTo($win);

        draggable($edge, () => {
            if ($win.hasClass('maximized')) return;
            const { offsetLeft: x, offsetTop: y, offsetWidth: width, offsetHeight: height } = $win[0];
            const $area = $win.parent();

            return (dx: number, dy: number) => {
                const css: { width?: number; height?: number; left?: number; top?: number } = {};
                if (direction.includes('e')) css.width = clamp(width + dx, minWidth, $area.width()! - x);
                if (direction.includes('s')) css.height = clamp(height + dy, minHeight, $area.height()! - y);
                // Top and left move the window: the opposite side stays still.
                if (direction.includes('w')) {
                    css.left = clamp(x + dx, 0, x + width - minWidth);
                    css.width = x + width - css.left;
                }
                if (direction.includes('n')) {
                    css.top = clamp(y + dy, 0, y + height - minHeight);
                    css.height = y + height - css.top;
                }
                delete $win[0].dataset.offset;   // it no longer centers itself
                $win.css(css);
            };
        });
    });
}
