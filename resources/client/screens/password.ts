// Change of one's own password. "forced": it cannot be skipped, closing the window logs out.
function changePassword(forced = false) {
    let changed = false;
    formWindow({
        title: 'Cambiar contraseña',
        icon: 'lock',
        width: 380,
        unique: true,
        maximizable: false,
        fields: [
            { name: 'currentPassword', label: 'Contraseña actual', type: 'password', required: true },
            { name: 'newPassword', label: 'Contraseña nueva', type: 'password', required: true, autocomplete: 'new-password' },
            { name: 'repeated', label: 'Repita la contraseña nueva', type: 'password', required: true, autocomplete: 'new-password' },
        ],
        onAccept: async ({ currentPassword, newPassword, repeated }) => {
            if (newPassword !== repeated) {
                await Message.error('Las contraseñas nuevas no coinciden');
                return false;
            }
            if (!await api.send('PUT', '/api/account/password', { currentPassword, newPassword })) return false;
            changed = true;
            if (forced) location.reload();
            else Message.notify('Contraseña cambiada', 'success');
            return true;
        },
        onClose: () => {
            if (forced && !changed) logout();
        },
    });
}

function requirePasswordChange() {
    if (!session.mustChangePassword) return;
    changePassword(true);
    Message.info('Cambie su contraseña', 'Antes de continuar tiene que elegir una contraseña propia.');
}
