// Login: window, menu options and automatic prompt.

// Rejected if the server does not accept the credentials.
const authenticate = (username: string, password: string) =>
    $.ajax({ url: '/api/session', method: 'POST', dataType: 'json', data: { username, password } });

function showLogin() {
    const fields: Field[] = [
        { name: 'username', label: 'Usuario o email', icon: 'user', required: true },
        { name: 'password', label: 'Contraseña', type: 'password', icon: 'lock', required: true },
    ];

    const win = openWindow({
        title: 'Iniciar sesión',
        icon: 'lock',
        width: 440,
        okText: 'Iniciar Sesión',
        content: `
            <div class="login uk-flex uk-flex-middle">
                <img src="img/login.png" width="120" height="127" alt="">
                <div class="uk-width-expand">${fieldsHtml(fields)}</div>
            </div>`,
        onAccept: async (): Promise<unknown> => {
            const $form = win.$el.find('form');
            if (!await validateFields($form, fields)) return false;

            const { username, password } = readFields($form, fields);
            try {
                await authenticate(username.trim(), password);
                location.reload();
            } catch (error) {
                const xhr = error as JQuery.jqXHR;
                if (xhr.status === 403) return false;   // reported in core/ajax.ts

                const $password = $form.find('[name="password"]').val('');
                await Message.error(xhr.responseJSON?.message || 'No se pudo iniciar sesión', '', { returnFocus: false });
                $password.trigger('focus');
            }
            return false;   // on success, the page reloads
        },
    });
}

// The "Iniciar sesión" or "Cerrar sesión" option, as appropriate.
const sessionMenuItem = (): MenuOption => session.user
    ? { text: 'Cerrar &sesión', help: 'Sale del sistema', icon: 'sign-out', isPublic: true, action: confirmLogout }
    : { text: 'Iniciar &sesión...', help: 'Entra al sistema', icon: 'sign-in', isPublic: true, action: showLogin };

// What goes on the right of the bar: the user, or the button to log in.
const userMenu = (): Menu => session.user
    // The name goes without "&", so that no letter gets marked.
    ? {
        title: session.user.replaceAll('&', ''), icon: 'user', alignRight: true,
        options: [
            { text: 'Cambiar &contraseña...', icon: 'lock', isPublic: true, action: () => changePassword() },
            sessionMenuItem(),
        ],
    }
    : {
        title: '&Iniciar sesión', icon: 'sign-in', alignRight: true, action: showLogin,
        help: config.requireLogin ? 'Debe iniciar sesión' : 'Entra al sistema',
    };

// When login is required, it is asked for as soon as the system opens.
function requireLoginIfConfigured() {
    if (!config.requireLogin || session.user) return;
    $('#status-text').attr('data-default', 'Debe iniciar sesión');
    showLogin();
}
