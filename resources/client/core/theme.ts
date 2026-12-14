// System color. Remembered in the browser; the colors are in css/theme.css.
const THEMES = { blue: 'Azul', green: 'Verde', violet: 'Violeta', graphite: 'Grafito' };

function applyTheme(theme: string) {
    $('html').attr('data-theme', theme);
    localStorage.setItem('theme', theme);
}

$('html').attr('data-theme', localStorage.getItem('theme') || 'blue');

// "Color" submenu to put in a menu.
const themeMenuItem = () => ({
    text: '&Color', help: 'Cambia el color del sistema', icon: 'paint-bucket', isPublic: true,
    options: Object.entries(THEMES).map(([theme, name]) => ({ text: name, isPublic: true, action: () => applyTheme(theme) })),
});
