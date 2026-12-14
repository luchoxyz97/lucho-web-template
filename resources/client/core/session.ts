// Sample session, kept in the browser while the tab is open.
// This is not real security: a server has to enforce that.
const session = {
    user: sessionStorage.getItem('user') || '',
};

function login(user: string) {
    sessionStorage.setItem('user', user);
    location.reload();
}

function logout() {
    sessionStorage.removeItem('user');
    location.reload();
}

// Is this option (menu or desktop icon) greyed out because there is no session?
function isLocked(option: Lockable, isPublic = option.isPublic) {
    return !session.user && (!!option.requiresSession || (config.requireLogin && !isPublic));
}
