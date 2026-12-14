// Kendo-style components. They can be created in two ways:
//
//   1) With jQuery:    $('#customers').uiGrid({ columns, dataSource });
//                      $('#customers').data('ui').dataSource.read();   // the instance
//   2) By themselves, from HTML: <button data-role="button" data-icon="check" data-action="save">Guardar</button>
//
// Elements with "data-role" start as soon as they appear on the page, and are destroyed when removed.
interface ComponentClass {
    new ($el: JQuery, options: any): UiComponent;
    options?: object;
}

const ui = {
    components: {} as Record<string, ComponentClass>,
    dataSources: {} as Record<string, DataSource>,       // named data sources, to use with data-source="name"

    register(name: string, Component: ComponentClass) {
        ui.components[name] = Component;
        // "grid" becomes $().uiGrid(): the prefix avoids clashing with jQuery (it has its own filter).
        ($.fn as any)[`ui${name[0].toUpperCase()}${name.slice(1)}`] = function (this: JQuery, options?: object) {
            return this.each((_, el) => { ui.create(el, name, options); });
        };
    },

    create(el: Element, name: string, options?: object): any {
        if (!el.component) {
            const Component = ui.components[name];
            if (!Component) throw new Error(`No existe el componente "${name}"`);
            const $el = $(el as HTMLElement);
            el.component = new Component($el, $.extend({}, Component.options, ui.dataOptions($el), options));
            $el.data('ui', el.component).attr('data-ui', name);
        }
        return el.component;
    },

    get: (selector: string): any => $(selector)[0]?.component,

    // data-page-size="20" → { pageSize: 20 }. As in Kendo, data-source sets "dataSource";
    // it and "action" are looked up by name.
    dataOptions($el: JQuery) {
        const options: Record<string, any> = {};
        Object.keys($el[0].dataset)
            .filter(key => !['role', 'ui', 'field'].includes(key))
            .forEach(key => options[key] = $el.data(key));
        if (typeof options.source === 'string') options.dataSource = ui.dataSources[options.source];
        if (typeof options.action === 'string') options.action = (window as unknown as Record<string, unknown>)[options.action];
        return options;
    },

    init(context: Element | JQuery = document.body) {
        $(context as HTMLElement).find('[data-role]').addBack('[data-role]').each((_, el) => { ui.create(el, (el as HTMLElement).dataset.role!); });
    },

    destroy(context: Element | JQuery) {
        $(context as HTMLElement).find('[data-ui]').addBack('[data-ui]').each((_, el) => {
            el.component?.destroy?.();
            delete el.component;
            $(el).removeAttr('data-ui');
        });
    },
};

$(function () {
    ui.init();
    new MutationObserver(changes => changes.forEach(({ addedNodes, removedNodes }) => {
        addedNodes.forEach(node => node instanceof Element && node.isConnected && ui.init(node));
        // If it was only moved it is still connected: it is not destroyed.
        removedNodes.forEach(node => node instanceof Element && !node.isConnected && ui.destroy(node));
    })).observe(document.body, { childList: true, subtree: true });
});
