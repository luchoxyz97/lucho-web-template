// Roles and what each one can do.

interface PermissionCatalog {
    actions: Record<string, string>;
    modules: { key: string; label: string; actions: string[] }[];
}

function rolesScreen() {
    const dataSource = new DataSource({ url: '/api/roles', server: false, pageSize: 20 });
    const reload = () => dataSource.reload();

    gridWindow({
        title: 'Roles',
        icon: 'settings',
        width: 700,
        dataSource,
        columns: [
            { field: 'name', title: 'Nombre' },
            { field: 'description', title: 'Descripción' },
            { field: 'users', title: 'Usuarios', type: 'number' },
        ],
        toolbar: [
            { text: 'Nuevo', icon: 'plus', permission: 'roles.create', action: () => roleForm(null, reload) },
            {
                text: 'Editar', icon: 'pencil', permission: 'roles.edit', needsRow: true, isDefault: true,
                action: role => role.isAdmin
                    ? Message.info(role.name, 'Tiene todos los permisos y no se modifica.')
                    : roleForm(role, reload),
            },
            {
                text: 'Eliminar', icon: 'trash', permission: 'roles.delete', needsRow: true,
                action: async role => {
                    const ok = await Message.confirm(`¿Eliminar el rol ${role.name}?`, { button: 'Eliminar', danger: true });
                    if (ok && await api.send('DELETE', `/api/roles/${role.id}`)) reload();
                },
            },
        ],
    });
}

// "row" null: a new role.
async function roleForm(row: Row | null, onSaved: () => unknown) {
    const catalog = await api.get<PermissionCatalog>('/api/roles/catalog');
    const role = row ? await api.get(`/api/roles/${row.id}`) : { permissions: [] };
    if (!catalog || !role) return;

    const fields: Field[] = [
        { name: 'name', label: 'Nombre', required: true },
        { name: 'description', label: 'Descripción' },
    ];
    const actions = Object.entries(catalog.actions);
    const matrix = `
        <table class="uk-table uk-table-small uk-table-divider uk-margin-small-top permissions">
            <thead><tr><th>Módulo</th>${actions.map(([, text]) => `<th>${escapeHtml(text)}</th>`).join('')}</tr></thead>
            <tbody>${catalog.modules.map(module => `<tr><td>${escapeHtml(module.label)}</td>
                ${actions.map(([action, text]) => {
                    const permission = `${module.key}.${action}`;
                    return `<td>${!module.actions.includes(action) ? '' : `<input class="uk-checkbox" type="checkbox"
                        value="${permission}" aria-label="${escapeHtml(`${text} ${module.label}`)}"
                        ${role.permissions.includes(permission) ? 'checked' : ''}>`}</td>`;
                }).join('')}</tr>`).join('')}
            </tbody>
        </table>`;

    const win = openWindow({
        title: row ? `Rol: ${row.name}` : 'Nuevo rol',
        icon: 'settings',
        width: 520,
        okText: 'Guardar',
        content: fieldsHtml(fields, role) + matrix,
        onAccept: async () => {
            const $form = win.$el.find('form');
            if (!await validateFields($form, fields)) return false;

            const permissions = win.$el.find('.permissions input:checked').toArray().map(box => (box as HTMLInputElement).value);
            const body = { ...readFields($form, fields), permissions };
            const saved = row
                ? await api.send('PUT', `/api/roles/${row.id}`, body)
                : await api.send('POST', '/api/roles', body);
            if (saved) onSaved();
            return saved;
        },
    });
    if (!win.isNew) return;

    // Without "view" the rest is of no use: they are checked and unchecked together
    win.$el.find('.permissions input').on('change', function () {
        const box = this as HTMLInputElement;
        const $row = $(box).closest('tr');
        const $view = $row.find('input[value$=".view"]');
        if (box === $view[0] && !box.checked) $row.find('input').prop('checked', false);
        else if (box.checked) $view.prop('checked', true);
    });
}
