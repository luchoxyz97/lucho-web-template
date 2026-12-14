// Starting point of your system: add your menus and shortcuts here.

registerShortcut('F1', showKeyHelp, 'Muestra esta ayuda');

function welcome() {
    openWindow({
        title: 'Bienvenido',
        icon: 'home',
        width: 360,
        content: `<p>Todo listo para empezar a programar <strong>${escapeHtml(config.name)}</strong>.</p>`,
    });
}

createMenu('#menu', [
    { title: '&Inicio', isPublic: true, options: [
        { text: '&Bienvenida', icon: 'home', action: welcome },
        '-',
        sessionMenuItem(),
    ] },
    { title: '&Seguridad', options: [
        { text: '&Usuarios', icon: 'users', help: 'Administra los usuarios', permission: 'users.view', action: usersScreen },
        { text: '&Roles', icon: 'settings', help: 'Administra los roles y sus permisos', permission: 'roles.view', action: rolesScreen },
    ] },
    userMenu(),
]);

requireLoginIfConfigured();
requirePasswordChange();
