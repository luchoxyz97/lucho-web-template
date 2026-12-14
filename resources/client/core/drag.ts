// Dragging with mouse or finger (windows use it to move and resize).
// "start" returns the function called on every movement, or nothing if dragging does not apply.
type DragMove = (dx: number, dy: number) => unknown;

function draggable($zone: JQuery, start: () => DragMove | void) {
    $zone.on('pointerdown', function (e) {
        if (e.button || $(e.target).closest('button').length) return;
        const move = start();
        if (!move) return;
        e.preventDefault();
        // The drag goes on even if the pointer leaves the zone.
        this.setPointerCapture(e.pointerId!);
        const [x0, y0] = [e.clientX!, e.clientY!];

        $(this)
            .on('pointermove.drag', ev => void move(ev.clientX! - x0, ev.clientY! - y0))
            .on('pointerup.drag pointercancel.drag', function () {
                $(this).off('.drag');
            });
    });
}
