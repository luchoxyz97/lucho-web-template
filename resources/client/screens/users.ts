// Users: list, create, edit, reset password, unlock and delete.

const USER_STATUS: Record<string, string> = {
    pending: 'Pendiente',
    active: 'Activo',
    suspended: 'Suspendido',
    inactive: 'Inactivo',
};

function usersScreen() {
    const dataSource = new DataSource({ url: '/api/users', pageSize: 20 });
    const reload = () => dataSource.reload();

    const win = gridWindow({
        title: 'Usuarios',
        icon: 'users',
        width: 900,
        dataSource,
        filterable: true,
        columns: [
            { field: 'username', title: 'Usuario' },
            { field: 'lastName', title: 'Apellido' },
            { field: 'firstName', title: 'Nombre' },
            { field: 'email', title: 'Email' },
            { field: 'roles', title: 'Roles', sortable: false, filterable: false },
            {
                field: 'status', title: 'Estado', type: 'list', options: Object.values(USER_STATUS),
                format: (status, row) => USER_STATUS[status] + (row.locked ? ' (bloqueado)' : ''),
            },
            { field: 'lastLoginAt', title: 'Último ingreso', type: 'date' },
        ],
        toolbar: [
            { text: 'Nuevo', icon: 'plus', permission: 'users.create', action: () => userForm(null, reload) },
            {
                text: 'Editar', icon: 'pencil', permission: 'users.edit', needsRow: true, isDefault: true,
                action: user => userForm(user, reload),
            },
            {
                text: 'Restablecer contraseña', icon: 'lock', permission: 'users.edit', needsRow: true,
                action: user => resetPasswordForm(user),
            },
            {
                text: 'Desbloquear', icon: 'unlock', permission: 'users.edit', needsRow: true,
                action: async user => {
                    if (!await api.send('POST', `/api/users/${user.id}/unlock`)) return;
                    Message.notify('Usuario desbloqueado', 'success');
                    reload();
                },
            },
            {
                text: 'Eliminar', icon: 'trash', permission: 'users.delete', needsRow: true,
                action: async user => {
                    const ok = await Message.confirm(`¿Eliminar a ${user.firstName} ${user.lastName}?`,
                        { button: 'Eliminar', danger: true });
                    if (ok && await api.send('DELETE', `/api/users/${user.id}`)) reload();
                },
            },
        ],
    });
    return win;
}

// "user" null: a new one.
async function userForm(user: Row | null, onSaved: () => unknown) {
    const roles = await api.get<{ data: Row[] }>('/api/users/roles');
    if (!roles) return;

    const fields: Field[] = [
        { name: 'firstName', label: 'Nombre', required: true, width: '1-2' },
        { name: 'lastName', label: 'Apellido', required: true, width: '1-2' },
        { name: 'email', label: 'Email', type: 'email', icon: 'mail', required: true },
        { name: 'username', label: 'Usuario', icon: 'user', width: '1-2' },
        { name: 'phone', label: 'Teléfono', type: 'tel', width: '1-2' },
        {
            name: 'status', label: 'Estado', type: 'select', width: '1-2',
            options: Object.entries(USER_STATUS).map(([value, text]) => ({ value, text })),
        },
    ];
    if (!user) {
        fields.push({ name: 'password', label: 'Contraseña', type: 'password', required: true, width: '1-2', autocomplete: 'new-password' });
    }
    const roleFields: Field[] = roles.data.map(role => ({ name: `role${role.id}`, label: role.name, type: 'checkbox' }));

    const data: FormValues = user ? { ...user } : { status: 'active' };
    for (const role of roles.data) data[`role${role.id}`] = !!user?.roleIds.includes(role.id);

    tabsWindow({
        title: user ? `Usuario: ${user.firstName} ${user.lastName}` : 'Nuevo usuario',
        icon: 'user',
        width: 520,
        data,
        okText: 'Guardar',
        tabs: [{ label: 'Datos', fields }, { label: 'Roles', fields: roleFields }],
        onAccept: async values => {
            const body: FormValues = Object.fromEntries(fields.map(({ name }) => [name, values[name]]));
            body.roleIds = roles.data.filter(role => values[`role${role.id}`]).map(role => role.id);
            const saved = user
                ? await api.send('PUT', `/api/users/${user.id}`, body)
                : await api.send('POST', '/api/users', body);
            if (saved) onSaved();
            return saved;
        },
    });
}

function resetPasswordForm(user: Row) {
    formWindow({
        title: `Contraseña de ${user.firstName} ${user.lastName}`,
        icon: 'lock',
        width: 380,
        unique: true,
        maximizable: false,
        fields: [{ name: 'password', label: 'Contraseña nueva', type: 'password', required: true, autocomplete: 'new-password' }],
        onAccept: async ({ password }) => {
            const saved = await api.send('PUT', `/api/users/${user.id}/password`, { password });
            if (saved) Message.notify('Contraseña restablecida', 'success');
            return saved;
        },
    });
}
