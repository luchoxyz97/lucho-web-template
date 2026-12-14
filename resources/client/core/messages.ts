// MsgBox-like messages (SweetAlert2), with Spanish texts.
//
//   Message.info('Title', 'Text');          also .success, .warning and .error
//   if (await Message.confirm('¿Borrar?', { button: 'Borrar', danger: true })) ...
//   const name = await Message.prompt('Nombre');           // null if cancelled
//   Message.notify('Guardado');                            // notice that goes away by itself
//   const data = await Message.wait('Cargando', () => fetch(...));
//   Message.fire({ ... });                                 // any SweetAlert2 option
const BaseMessage = Swal.mixin({
    confirmButtonText: 'Aceptar',
    cancelButtonText: 'Cancelar',
    confirmButtonColor: 'var(--accent)',
    heightAuto: false,
    animation: false,
    keydownListenerCapture: true,   // Esc closes only the message, not the window behind
    // When it closes, if the keyboard is left with no target, it goes back to the active window.
    didClose: () => setTimeout(() => {
        if (document.activeElement === document.body) focusMdi($('.mdi.active'));
    }),
});

type MessageOptions = import('sweetalert2').SweetAlertOptions;
type MessageIcon = 'success' | 'info' | 'warning' | 'error';

const simpleMessage = (icon: MessageIcon) => (title: string, text?: string, options?: MessageOptions) =>
    BaseMessage.fire({ icon, titleText: title, text, ...options } as MessageOptions);

const Message = Object.assign(BaseMessage, {
    info: simpleMessage('info'),
    success: simpleMessage('success'),
    warning: simpleMessage('warning'),
    error: simpleMessage('error'),

    async confirm(title: string, { text, button = 'Aceptar', danger = false }: { text?: string; button?: string; danger?: boolean } = {}) {
        const { isConfirmed } = await BaseMessage.fire({
        icon: danger ? 'warning' : 'question',
        titleText: title,
        text,
        showCancelButton: true,
        confirmButtonText: button,
        ...(danger && { confirmButtonColor: '#d33', focusCancel: true }),
        });
        return isConfirmed;
    },

// type: 'text', 'password', 'number', 'email', 'textarea'...
    async prompt(title: string, { text, value = '', type = 'text', required = true }: {
        text?: string; value?: string; type?: import('sweetalert2').SweetAlertInput; required?: boolean;
    } = {}) {
        const answer = await BaseMessage.fire({
        titleText: title,
        text,
        input: type,
        inputValue: value,
        showCancelButton: true,
        inputValidator: (v: string) => required && !String(v).trim() ? 'Complete el dato' : undefined,
        } as MessageOptions);
        return answer.isConfirmed ? answer.value as string : null;
    },

// type: 'success', 'info', 'warning' or 'error'. It does not interrupt.
    notify(text: string, type: MessageIcon = 'success') {
        const [status, icon] = ({
        success: ['success', 'check'], info: ['primary', 'info'],
        warning: ['warning', 'warning'], error: ['danger', 'ban'],
        } as const)[type];
    UIkit.notification({
        message: `<span uk-icon="${icon}"></span> ${escapeHtml(text)}`,
        status,
        pos: 'bottom-right',
        timeout: 3000,
        });
    },

// Shows "loading" while the work is done and returns its result.
    async wait<T>(title: string, work: () => T | PromiseLike<T>): Promise<T> {
        BaseMessage.fire({
        titleText: title,
        allowOutsideClick: false,
        allowEscapeKey: false,
        showConfirmButton: false,
        didOpen: () => Swal.showLoading(),
    });
        try {
            return await work();
        } finally {
            Swal.close();
        }
    },
});
