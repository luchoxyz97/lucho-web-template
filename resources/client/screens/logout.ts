async function logout() {
    if (await api.send('DELETE', '/api/session')) location.reload();
}

async function confirmLogout() {
    if (await Message.confirm('¿Cerrar sesión?', { button: 'Cerrar sesión' })) await logout();
}
