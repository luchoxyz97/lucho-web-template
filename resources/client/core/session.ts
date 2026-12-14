// The session lives in the server, which writes the name of the user in the view.
// Greying options out protects nothing: the server has to check every request.
const session = (() => {
    const data = JSON.parse(document.body.dataset.session || '{}');
    return {
        user: (data.name || '') as string,
        permissions: new Set<string>(data.permissions),
        mustChangePassword: !!data.mustChangePassword,
    };
})();

// Does the user have this permission? ("users.edit", for example)
const can = (permission: string) => !session.mustChangePassword && session.permissions.has(permission);

// Is this option (menu, desktop icon or button) out of reach for lack of session or permission?
function isLocked(option: Lockable, isPublic = option.isPublic) {
    if (option.permission && !can(option.permission)) return true;
    return !session.user && (!!option.requiresSession || (config.requireLogin && !isPublic));
}
