// Button.   $('#b').uiButton({ text: 'Guardar', icon: 'check', style: 'primary', action: save });
// Styles: normal, primary, success, danger and link.
// If "action" returns a promise, it shows it is working and blocks repeated clicks.
class UiButton implements UiComponent {
    static options: ButtonOptions = { style: 'normal' };

    $el: JQuery;
    o: ButtonOptions;

    constructor($el: JQuery, o: ButtonOptions) {
        this.$el = $el;
        this.o = o;
        const className = {
            normal: 'uk-button-default', primary: 'uk-button-primary', success: 'button-success',
            danger: 'uk-button-danger', link: 'uk-button-text',
        }[o.style!];
        const text = o.text ?? $el.text().trim();
        if ($el.is('button') && !$el.attr('type')) $el.attr('type', 'button');
        $el.addClass(`uk-button uk-button-small ui-button ${className}`).empty();
        if (o.icon) $el.append($icon(o.icon, 'ui-button-icon'));
        $el.append($('<span>').text(text));
        if (o.disabled) this.enable(false);
        $el.on('click.ui', () => this.execute());
    }

    async execute() {
        this.$el.trigger('execute');
        const result = this.o.action?.call(this.$el[0], this) as PromiseLike<unknown> | undefined;
        if (!result?.then) return;
        this.enable(false);
        const $spinner = $('<span class="ui-button-spinner" uk-spinner="ratio: .5"></span>').appendTo(this.$el);
        try {
            await result;
        } finally {
            $spinner.remove();
            this.enable(true);
        }
    }

    enable(on = true) {
        this.$el.prop('disabled', !on);
    }

    destroy() {
        this.$el.off('.ui');
    }
}
ui.register('button', UiButton);
