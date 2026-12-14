// Ready-to-use window types. All of them also accept the options of
// openWindow (title, icon, width, height, maximizable, unique...).

// ---------- Create or edit ----------
//   formWindow({ title, fields, data, onAccept: data => ... });
function formWindow({ fields, data, onAccept, ...options }: WindowOptions & { fields: Field[]; data?: FormValues }): MdiWindow {
    const win = openWindow({
        maximizable: true,
        unique: false,
        icon: 'file-edit',
        ...options,
        content: fieldsHtml(fields, data),
        onAccept: onAccept && (async (): Promise<unknown> => {
            const $form = win.$el.find('form');
            if (!await validateFields($form, fields)) return false;
            return onAccept(readFields($form, fields));
        }),
    });
    if (!win.isNew) return win;
    win.$el.find('form').attr('novalidate', true as unknown as string);
    initFields(win.$el, fields, data);
    return win;
}

// ---------- Properties or settings, in tabs ----------
//   tabsWindow({ title, tabs: [{ label, fields }], data, onAccept });
function tabsWindow({ tabs, data, onAccept, ...options }: WindowOptions & {
    tabs: { label: string; fields: Field[] }[]; data?: FormValues;
}): MdiWindow {
    const fields = tabs.flatMap(p => p.fields);
    const win = openWindow({
        icon: 'cog',
        width: 460,
        ...options,
        content: `
            <ul class="uk-margin-small-bottom" uk-tab="animation: false">
                ${tabs.map(p => `<li><a href="#">${escapeHtml(p.label)}</a></li>`).join('')}
            </ul>
            <ul class="uk-switcher uk-margin-remove fixed-tabs">
                ${tabs.map(p => `<li>${fieldsHtml(p.fields, data)}</li>`).join('')}
            </ul>`,
        onAccept: async (): Promise<unknown> => {
            const $form = win.$el.find('form');
            const goToField = ($control: JQuery) => UIkit.tab(win.$el.find('[uk-tab]')[0])
                .show($control.closest('.uk-switcher > li').index());
            if (!await validateFields($form, fields, goToField)) return false;
            return onAccept!(readFields($form, fields));
        },
    });
    if (!win.isNew) return win;
    win.$el.find('form').attr('novalidate', true as unknown as string);
    initFields(win.$el, fields, data);
    return win;
}

// ---------- Step-by-step wizard ----------
//   wizardWindow({ title, steps: [{ title, fields } or { title, content: data => html }],
//                  onFinish: data => ... });
interface WizardStep {
    title: string;
    fields?: Field[];
    content?: string | ((data: FormValues) => string);
}

function wizardWindow({ steps, onFinish, ...options }: WindowOptions & {
    steps: WizardStep[]; onFinish: (data: FormValues) => unknown;
}): MdiWindow {
    const fields = steps.flatMap(p => p.fields ?? []);
    let current = 0;

    const win = openWindow({
        icon: 'future',
        width: 460,
        height: 360,
        ...options,
        okText: 'Siguiente',
        content: `
            <div class="step-title uk-text-meta"></div>
            <progress class="uk-progress uk-margin-small" max="${steps.length}"></progress>
            ${steps.map(p => `<div class="step" hidden>${p.fields ? fieldsHtml(p.fields) : ''}</div>`).join('')}`,
        onAccept: async (): Promise<unknown> => {
            if (!await validateFields($form, steps[current].fields ?? [])) return false;
            if (current === steps.length - 1) return onFinish(readFields($form, fields));
            goTo(current + 1);
            return false;
        },
    });
    if (!win.isNew) return win;
    const $form: JQuery = win.$el.find('form').attr('novalidate', true as unknown as string);
    initFields(win.$el, fields);

    const $ok = win.$el.find('[type="submit"]');
    const $previous = $('<button type="button" class="uk-button uk-button-default uk-button-small previous">Anterior</button>')
        .on('click', () => goTo(current - 1));
    $ok.before($previous, ' ');

    function goTo(number: number) {
        current = number;
        const $steps = win.$el.find('.step').prop('hidden', true);
        const $step = $steps.eq(current).prop('hidden', false);
        const { title, content } = steps[current];
        if (content) $step.html(typeof content === 'function' ? content(readFields($form, fields)) : content);
        win.$el.find('.step-title').text(`Paso ${current + 1} de ${steps.length}: ${title}`);
        win.$el.find('progress').val(current + 1);
        $previous.prop('disabled', current === 0);
        const isLast = current === steps.length - 1;
        $ok.text(isLast ? 'Finalizar' : 'Siguiente').attr('data-verb', isLast ? 'finalizar' : 'continuar');
        const $field = $step.find('input:visible, select, textarea, .ui-dropdown button').first();
        ($field.length ? $field : $ok).trigger('focus');
    }

    goTo(0);
    return win;
}

// ---------- Query: a grid in a window ----------
//   gridWindow({ title, columns, rows: [...]  (or dataSource: new DataSource(...)),
//                onChoose: row => ..., filterable: true });     // pageable: false removes the pager
// Columns are those of the grid component (see ui/grid.js).
// "toolbar" adds buttons above the grid: { text, icon, permission, needsRow, isDefault, action: row => ... }.
function gridWindow({ columns, rows, dataSource, onChoose, filterable = false, pageable = true,
    columnMenu = false, sortable = true, resizable = true, toolbar = [], ...options }: WindowOptions & {
        columns: Column[]; rows?: Row[]; dataSource?: DataSource; onChoose?: (row: Row) => unknown;
        filterable?: boolean | 'row'; pageable?: boolean; columnMenu?: boolean;
        sortable?: boolean | 'multiple'; resizable?: boolean; toolbar?: ToolbarButton[];
    }): MdiWindow {
    const buttons = toolbar.filter(button => !isLocked(button));   // only those with access
    const win = openWindow({
        icon: 'table',
        width: 640,
        height: 440,
        maximizable: true,
        unique: true,
        okText: 'Elegir',
        ...options,
        content: `${buttons.length ? `<div class="toolbar">${buttons.map((button, i) => `
            <button type="button" class="uk-button uk-button-default uk-button-small" data-button="${i}">
                ${button.icon ? `<span uk-icon="icon: ${button.icon}; ratio: .8"></span>` : ''}
                ${escapeHtml(button.text)}
            </button>`).join('')}</div>` : ''}<div class="fill"></div>`,
        onAccept: onChoose && (() => {
            const row = grid.selectedItem();
            return row ? onChoose(row) : false;
        }),
    });
    if (!win.isNew) return win;
    win.$el.addClass('fill-body');

    const defaultButton = buttons.find(button => button.isDefault);
    function run(button: ToolbarButton) {
        const row = grid.selectedItem();
        if (button.needsRow && !row) Message.notify('Elija un registro de la lista', 'info');
        else button.action(row!);
    }

    const $box = win.$el.find('.fill').uiGrid({
        columns, filterable, pageable, columnMenu, sortable, resizable,
        dataSource: dataSource ?? new DataSource({ data: rows, pageSize: pageable ? 20 : 0 }),
        onChoose: onChoose ? () => win.$el.find('form')[0]!.requestSubmit()
            : defaultButton && (() => run(defaultButton)),
    });
    const grid: UiGrid = $box.data('ui');
    win.$el.find('[data-button]').on('click', function () {
        run(buttons[Number(this.dataset.button)]!);
    });
    grid.focus();
    return win;
}

// ---------- Process with a progress bar ----------
//   const finished = await progressWindow({ title, task: async (report, signal) => {
//       report(50, 'Procesando...');       // signal.aborted is true if it was cancelled
//   } });
function progressWindow({ task, ...options }: WindowOptions & {
    task: (report: (percent: number, text?: string) => void, signal: AbortSignal) => unknown;
}): Promise<boolean> {
    const control = new AbortController();
    const win = openWindow({
        icon: 'refresh',
        width: 380,
        ...options,
        content: `<div class="progress-text">Iniciando...</div>
            <progress class="uk-progress uk-margin-small" value="0" max="100"></progress>`,
        onClose: () => control.abort(),
    });
    if (!win.isNew) return Promise.resolve(false);   // one is already running
    win.$el.find('.uk-modal-footer .close-button').text('Cancelar');

    const report = (percent: number, text?: string) => {
        win.$el.find('progress').val(percent);
        if (text) win.$el.find('.progress-text').text(text);
    };

    return (async () => {
        try {
            await task(report, control.signal);
        } catch (error) {
            if (!control.signal.aborted) {
                win.close();
                await Message.error('No se pudo completar', (error as Error).message);
            }
            return false;
        }
        if (control.signal.aborted) return false;
        win.close();
        return true;
    })();
}

// ---------- Charts (ECharts) ----------
//   chartWindow({ title, selectors: [{ name, label, options: [{ value, text }] }],
//                 render: values => EChartsOption  (or an HTML string, to show a table) });

// Colors checked to remain distinct with color blindness; use them in this order.
const CHART_COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];

interface ChartSelector {
    name: string;
    label: string;
    options: { value: string | number; text: string }[];
}

function chartWindow({ selectors = [], render, ...options }: WindowOptions & {
    selectors?: ChartSelector[];
    render: (values: FormValues) => string | import('echarts').EChartsOption;
}): MdiWindow {
    let chart: import('echarts').ECharts | undefined, observer: ResizeObserver | undefined;
    const win = openWindow({
        icon: 'chart',
        width: 760,
        height: 480,
        maximizable: true,
        unique: true,
        ...options,
        content: `
            <div class="chart-selectors">
                ${selectors.map(s => `<label>${escapeHtml(s.label)}
                    <select class="uk-select uk-form-small" name="${s.name}">
                        ${s.options.map(o => `<option value="${escapeHtml(o.value)}">${escapeHtml(o.text)}</option>`).join('')}
                    </select></label>`).join('')}
            </div>
            <div class="chart"></div>
            <div class="chart-table" hidden></div>`,
        onClose: () => {
            observer?.disconnect();
            chart?.dispose();
        },
    });
    if (!win.isNew) return win;
    win.$el.addClass('fill-body');

    const $canvas = win.$el.find('.chart');
    const $table = win.$el.find('.chart-table');
    const $form = win.$el.find('form');

    function update() {
        const result = render(serializeForm($form));
        const isTable = typeof result === 'string';
        $canvas.prop('hidden', isTable);
        $table.prop('hidden', !isTable);
        if (isTable) {
            $table.html(result);
            return;
        }
        chart ??= echarts.init($canvas[0]!);
        chart.resize();
        chart.setOption({
            animation: false,
            color: CHART_COLORS,
            textStyle: { fontFamily: $('body').css('font-family') },
            aria: { enabled: true },
            ...result,
        }, true);
    }

    win.$el.find('.chart-selectors select').on('change', update);
    update();
    // The chart follows the window when resizing, maximizing or restoring.
    observer = new ResizeObserver(() => requestAnimationFrame(() => $canvas.width() && chart?.resize()));
    observer.observe($canvas[0]!);
    return win;
}
