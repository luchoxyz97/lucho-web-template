// Keyboard shortcuts (UIkit has none). The help window (F1) lists them by itself.
const shortcuts: Record<string, { combo: string; action: () => unknown; description: string }> = {};

function registerShortcut(combo: string, action: () => unknown, description = '') {
    shortcuts[combo.toLowerCase()] = { combo, action, description };
}

$(document).on('keydown', e => {
    const combo = (e.ctrlKey ? 'ctrl+' : '') + (e.altKey ? 'alt+' : '') + e.key.toLowerCase();
    if (!shortcuts[combo]) return;
    e.preventDefault();
    // With a message open, shortcuts do nothing.
    if (!Swal.isVisible()) shortcuts[combo].action();
});
