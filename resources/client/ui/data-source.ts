// DataSource (like Kendo's): where the records come from and how they are
// filtered, sorted and paged. Shared by grids, list views, dropdowns, filters and pagers.
//
// In the browser (client):
//   new DataSource({ data: [...], pageSize: 10 });
//   new DataSource({ url: 'customers.json', server: false });      // fetches everything once
//
// On the server:
//   new DataSource({ url: '/api/customers', pageSize: 20 });
//   Sends    ?page=1&pageSize=20&sort=name&dir=asc&search=ana&filters=[{field,operator,value}]
//   With several sorts: sort=city,name&dir=asc,desc.
//   An item of "filters" can also be a group: { logic: 'and' | 'or', filters: [...] }.
//   Expects  { "data": [...], "total": 500 }
//   If your server uses other names: "params: state => ({...})" and "transform: resp => ({ data, total })".
//   Instead of "url" you can give "read: state => promise".
// Operators that need no value.
const NO_VALUE_OPERATORS = ['isempty', 'isnotempty'];

// The field of a filter. A group has a field only if all its conditions share it.
function fieldOf(filter: DataFilter): string | null | undefined {
    if (!filter.filters) return filter.field;
    const fields = new Set(filter.filters.map(fieldOf));
    return fields.size === 1 ? [...fields][0] : null;
}

class DataSource {
    options: DataSourceOptions & {
        pageSize: number; server: boolean;
        params: NonNullable<DataSourceOptions['params']>; transform: NonNullable<DataSourceOptions['transform']>;
    };
    state: DataState;
    items: Row[];
    total: number;
    loaded: boolean;
    loading: boolean;
    requestId: number;
    allItems?: Row[] | null;
    $events: JQuery<object>;

    constructor(options: DataSourceOptions) {
        // An option set to "undefined" must not override the default.
        options = Object.fromEntries(Object.entries(options).filter(([, value]) => value !== undefined));
        this.options = {
            pageSize: 10,          // 0 = all
            server: options.server ?? !!(options.url || options.read),
            params: (e: DataState) => ({
                page: e.page, pageSize: e.pageSize,
                sort: e.sort.map(o => o.field).join(',') || undefined,
                dir: e.sort.map(o => o.dir).join(',') || undefined,
                search: e.search, filters: JSON.stringify(e.filters),
            }),
            transform: (response: any) => response,
            ...options,
        };
        this.state = { page: 1, pageSize: this.options.pageSize, sort: ([] as SortDescriptor[]).concat(this.options.sort ?? []), filters: [], search: '' };
        this.items = [];       // those of the current page
        this.total = 0;        // how many there are across all pages, already filtered
        this.loaded = false;
        this.loading = false;
        this.requestId = 0;
        this.$events = $({});
    }

    // Events: 'loading', 'change' and 'error'. Returns the function that stops listening.
    subscribe(event: 'loading' | 'change' | 'error', fn: (...data: any[]) => unknown) {
        const listener = (_: unknown, ...data: unknown[]) => { fn(...data); };
        this.$events.on(event, listener);
        return () => this.$events.off(event, listener);
    }

    fetchData(state?: DataState): PromiseLike<any> {
        const { read, url, params } = this.options;
        if (read) return read(state);
        return $.ajax({ url, dataType: 'json', data: state && params(state) });
    }

    async read(): Promise<void> {
        const requestId = ++this.requestId;   // a stale response is discarded
        this.loading = true;
        this.$events.trigger('loading');
        try {
            let result: DataResult;
            if (this.options.server) {
                result = this.options.transform(await this.fetchData(structuredClone(this.state)));
            } else {
                if (!this.allItems) {
                    const origin = this.options.data ?? this.options.transform(await this.fetchData());
                    this.allItems = Array.isArray(origin) ? origin : origin.data;
                }
                result = DataSource.process(this.allItems!, this.state, this.options.searchIn);
            }
            if (requestId !== this.requestId) return;

            this.items = result.data;
            this.total = result.total;
            // If filtering made the requested page disappear, go to the last one.
            if (!this.items.length && this.total && this.state.page > 1) return this.goToPage(this.totalPages());
            this.loaded = true;
            this.loading = false;
            this.$events.trigger('change');
        } catch (error) {
            if (requestId !== this.requestId) return;
            this.loading = false;
            const { statusText, message } = error as { statusText?: string; message?: string };
            this.$events.trigger('error', [statusText || message || 'Error al leer los datos']);
        }
    }

    // First read: if another component already asked for it, it is not repeated.
    init() {
        if (!this.loaded && !this.loading) this.read();
    }

    reload() {
        this.allItems = null;
        return this.read();
    }

    totalPages() {
        return this.state.pageSize ? Math.max(1, Math.ceil(this.total / this.state.pageSize)) : 1;
    }

    goToPage(page: number) {
        this.state.page = clamp(page, 1, this.totalPages());
        return this.read();
    }

    // Anything that changes the query goes back to the first page.
    query(changes: Partial<DataState>) {
        Object.assign(this.state, changes, { page: 1 });
        return this.read();
    }

    pageSize(count: number) { return this.query({ pageSize: count }); }
    search(text: string) { return this.query({ search: text }); }
    filter(filters: DataFilter[]) { return this.query({ filters }); }

    // The filter set on a field (a condition or a group), if any.
    filterOf(field: string) {
        return this.state.filters.find(f => fieldOf(f) === field);
    }

    // Replaces only the filter of one field (without "filter", removes it).
    setColumnFilter(field: string, filter?: DataFilter | null) {
        const filters = this.state.filters.filter(f => fieldOf(f) !== field);
        if (filter) filters.push(filter);
        return this.filter(filters);
    }

    filterField(field: string, operator: string, value?: unknown) {
        const isComplete = NO_VALUE_OPERATORS.includes(operator) || String(value ?? '').trim() !== '';
        return this.setColumnFilter(field, isComplete ? { field, operator, value } : null);
    }

    // As in Kendo, each call without "dir" goes from ascending to descending and then to unsorted.
    // dir: 'asc', 'desc' or null. multiple: keeps the sorting of the other fields.
    sort(field: string, dir?: SortDescriptor['dir'] | null, { multiple = false, allowUnsort = true } = {}) {
        const current = this.state.sort.find(o => o.field === field);
        if (dir === undefined) dir = !current ? 'asc' : current.dir === 'asc' ? 'desc' : allowUnsort ? null : 'asc';
        const entry: SortDescriptor | null = dir ? { field, dir } : null;
        let sort: (SortDescriptor | null)[] = [entry];
        if (multiple) sort = current ? this.state.sort.map(o => o === current ? entry : o) : [...this.state.sort, entry];
        return this.query({ sort: sort.filter(o => o !== null) });
    }

    // Filtering, sorting and paging in memory (also useful to fake a server).
    static process(allItems: Row[], { page, pageSize, sort = [], filters = [], search }: DataState, searchIn?: string[]): DataResult {
        const compare: Record<string, (a: any, b: any) => boolean> = {
            contains: (a, b) => normalizeText(a).includes(normalizeText(b)),
            doesnotcontain: (a, b) => !compare.contains(a, b),
            startswith: (a, b) => normalizeText(a).startsWith(normalizeText(b)),
            endswith: (a, b) => normalizeText(a).endsWith(normalizeText(b)),
            isempty: a => a === null || a === undefined || a === '',
            isnotempty: a => !compare.isempty(a, undefined),
            eq: (a, b) => typeof a === 'number' ? a === Number(b) : normalizeText(a) === normalizeText(b),
            neq: (a, b) => !compare.eq(a, b),
            gt: (a, b) => a > (typeof a === 'number' ? Number(b) : b),
            lt: (a, b) => a < (typeof a === 'number' ? Number(b) : b),
            gte: (a, b) => a >= (typeof a === 'number' ? Number(b) : b),
            lte: (a, b) => a <= (typeof a === 'number' ? Number(b) : b),
        };
        const matchesFilter = (item: Row, f: DataFilter): boolean => !f.filters ? compare[f.operator!](item[f.field!], f.value)
            : !f.filters.length || f.filters[f.logic === 'or' ? 'some' : 'every'](g => matchesFilter(item, g));
        const text = normalizeText(search);
        let list = allItems.filter(item =>
            filters.every(f => matchesFilter(item, f))
            && (!text || (searchIn ?? Object.keys(item)).some(c => normalizeText(item[c]).includes(text))));

        if (sort.length) {
            const compared = (a: Row, b: Row, field: string) => typeof a[field] === 'number'
                ? a[field] - b[field]
                : String(a[field]).localeCompare(String(b[field]), 'es', { numeric: true });
            list = [...list].sort((a, b) => {
                for (const { field, dir } of sort) {
                    const result = compared(a, b, field);
                    if (result) return dir === 'desc' ? -result : result;
                }
                return 0;
            });
        }
        const from = (page - 1) * pageSize;
        return { total: list.length, data: pageSize ? list.slice(from, from + pageSize) : list };
    }
}

// The data source given, or a new one with the data, url or function of the options.
function dataSourceFrom(o: DataSourceOptions & { dataSource?: DataSource }, extra: DataSourceOptions = {}): DataSource {
    if (o.dataSource) return o.dataSource;
    const { data, url, read, server, pageSize } = o;
    return new DataSource({ data, url, read, server, pageSize, ...extra });
}

// Shows "loading" over a component and reports a failed read.
function trackLoading(dataSource: DataSource, $el: JQuery) {
    const unsubscribers = [
        dataSource.subscribe('loading', () => $el.addClass('ui-loading')),
        dataSource.subscribe('change', () => $el.removeClass('ui-loading')),
        dataSource.subscribe('error', (message: string) => {
            $el.removeClass('ui-loading');
            Message.notify(message, 'error');
        }),
    ];
    return () => unsubscribers.forEach(f => f());
}
