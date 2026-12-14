// Small utilities used by the rest.

// To put text (from the user or a database) inside HTML safely.
const escapeHtml = (text: unknown) => String(text ?? '')
    .replace(/[&<>"']/g, c => (({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }) as Record<string, string>)[c]);

// Text without capitals or accents, for searching.
const normalizeText = (text: unknown) => String(text ?? '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), Math.max(min, max));

// Waits for typing to stop before running.
function debounce<T extends unknown[]>(fn: (...args: T) => void, ms = 300) {
    let pending: number | undefined;
    return function (this: unknown, ...args: T) {
        clearTimeout(pending);
        pending = window.setTimeout(() => fn.apply(this, args), ms);
    };
}
