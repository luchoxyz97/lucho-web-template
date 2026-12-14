async function confirmLogout() {
    if (await Message.confirm('¿Cerrar sesión?', { button: 'Cerrar sesión' })) logout();
}
