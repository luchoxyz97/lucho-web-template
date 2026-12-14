// Requests to the server with $.ajax, $.get and $.post: they carry the CSRF token,
// and an expired session is reported.
$.ajaxPrefilter((options, _original, xhr) => {
    if (options.crossDomain) return;
    const token = document.cookie.split('; ').find(cookie => cookie.startsWith('XSRF-TOKEN='));
    if (token) xhr.setRequestHeader('X-XSRF-TOKEN', decodeURIComponent(token.slice('XSRF-TOKEN='.length)));
});

// Is it a lost session or a pending password change? Those are handled here for every request.
function isSessionError(xhr: JQuery.jqXHR) {
    // Without a session the token expires too, and the server rejects it before looking at the user
    return (xhr.status === 401 && !!session.user)
        || (xhr.status === 403 && ['E_BAD_CSRF_TOKEN', 'PASSWORD_CHANGE_REQUIRED'].includes(xhr.responseJSON?.code));
}

$(document).on('ajaxError', async (_event, xhr: JQuery.jqXHR) => {
    if (!isSessionError(xhr)) return;
    if (xhr.responseJSON?.code !== 'PASSWORD_CHANGE_REQUIRED') {
        await Message.warning('La sesión venció', 'Vuelva a intentar');
    }
    location.reload();
});

// Calls to the APIs that show the reason when the server rejects them.
const api = {
    showError(error: unknown) {
        const xhr = error as JQuery.jqXHR;
        if (isSessionError(xhr)) return;
        const { message, errors } = xhr.responseJSON ?? {};
        Message.error(message || errors?.[0]?.message || 'No se pudo completar la operación');
    },

    // The data, or null if it could not be read
    async get<T = any>(url: string): Promise<T | null> {
        try {
            return await $.ajax({ url, dataType: 'json' });
        } catch (error) {
            api.showError(error);
            return null;
        }
    },

    // Sends JSON. Returns false if the server did not accept it
    async send(method: 'POST' | 'PUT' | 'DELETE', url: string, data?: object) {
        try {
            await $.ajax({ url, method, contentType: 'application/json', data: data && JSON.stringify(data) });
            return true;
        } catch (error) {
            api.showError(error);
            return false;
        }
    },
};
