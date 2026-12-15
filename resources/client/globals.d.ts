// Types shared by the whole client. It produces no JavaScript.

// Libraries loaded with <script> from public/vendor.
declare const UIkit: typeof import('uikit')
declare const Swal: typeof import('sweetalert2').default
declare const echarts: typeof import('echarts')

// A record of a list or the values of a form: their shape depends on your data,
// so they are deliberately left open.
type Row = Record<string, any>
type FormValues = Record<string, any>

// ---------- Windows ----------
interface WindowOptions {
    title: string
    icon?: string
    content?: string
    width?: number | string
    height?: number | string
    maximizable?: boolean
    unique?: boolean
    okText?: string
    onAccept?: (data: FormValues) => unknown      // return false to keep it open
    onOpen?: (win: MdiWindow) => void
    onClose?: () => void
}

interface MdiWindow {
    $el: JQuery
    isNew: boolean
    close(): void
    minimize(): void
    maximize(): void
    restore(): void
    release(): void
}

// ---------- Menu and desktop icons ----------
interface Lockable {
    isPublic?: boolean
    requiresSession?: boolean
    permission?: string        // hidden without it (see app/services/permissions.ts)
}

interface MenuOption extends Lockable {
    text: string
    icon?: string
    help?: string
    shortcut?: string
    disabled?: boolean
    action?: (option?: any) => unknown
    options?: MenuItem[]
}

type MenuItem = MenuOption | '-'

interface Menu extends Lockable {
    title: string
    icon?: string
    help?: string
    alignRight?: boolean
    action?: (option?: any) => unknown
    options?: MenuItem[]
}

interface DesktopIcon extends Lockable {
    text: string
    icon: string
    help?: string
    action: () => unknown
}

// ---------- Form fields ----------
interface Field {
    name: string
    label: string
    type?: 'text' | 'password' | 'number' | 'date' | 'tel' | 'email' | 'textarea' | 'select' | 'checkbox' | 'dropdown'
    icon?: string
    required?: boolean
    options?: (string | { value: string | number; text: string })[]
    autocomplete?: string      // for passwords: 'new-password' when choosing one
    step?: number | 'any'      // for numbers: 'any' (default) accepts decimals, 1 only whole numbers
    width?: string
    component?: DropdownOptions
}

// A button above the grid of gridWindow.
interface ToolbarButton extends Lockable {
    text: string
    icon?: string
    needsRow?: boolean         // acts on the selected row
    isDefault?: boolean        // also run by double click and Enter
    action: (row: Row) => unknown
}

// ---------- Data ----------
interface SortDescriptor {
    field: string
    dir: 'asc' | 'desc'
}

// A condition (field, operator, value) or a group (logic, filters).
interface DataFilter {
    field?: string
    operator?: string
    value?: unknown
    logic?: string
    filters?: DataFilter[]
}

interface DataState {
    page: number
    pageSize: number
    sort: SortDescriptor[]
    filters: DataFilter[]
    search: string
}

interface DataResult {
    data: Row[]
    total: number
}

interface DataSourceOptions {
    data?: Row[]
    url?: string
    read?: (state?: DataState) => PromiseLike<any>
    server?: boolean
    pageSize?: number
    sort?: SortDescriptor | SortDescriptor[]
    searchIn?: string[]
    params?: (state: DataState) => object
    transform?: (response: any) => any
}

// ---------- Columns and filter fields ----------
type FieldType = 'text' | 'number' | 'date' | 'list'

interface EditorField {
    title: string
    type?: FieldType
    options?: unknown[]
}

interface FilterField extends EditorField {
    field: string
}

interface Column {
    field: string
    title?: string
    label?: string
    type?: FieldType
    options?: unknown[]
    format?: (value: any, row: Row) => unknown
    template?: (row: Row) => string
    align?: 'left' | 'right'
    width?: number
    hidden?: boolean
    sortable?: boolean
    filterable?: boolean
    multi?: boolean
    operator?: string
}

// ---------- Components ----------
interface UiComponent {
    destroy?(): void
}

interface ButtonOptions {
    text?: string
    icon?: string
    style?: 'normal' | 'primary' | 'success' | 'danger' | 'link'
    disabled?: boolean
    action?: (button?: any) => unknown
}

interface DropdownOptions extends DataSourceOptions {
    dataSource?: any
    textField?: string
    valueField?: string
    name?: string
    value?: unknown
    text?: string
    searchable?: boolean
    placeholder?: string
    filter?: 'contains' | 'startswith'
    optionLabel?: string
    onChange?: (value: any, item: Row | null) => void
}

interface PagerOptions {
    dataSource?: any
    pageSizes?: number[] | false
    buttonCount?: number
    info?: boolean
    refresh?: boolean
    input?: boolean
}

interface ListViewOptions extends DataSourceOptions {
    dataSource?: any
    pageable?: boolean
    emptyText?: string
    template?: (item: Row) => string
    onChoose?: (item: Row) => void
    onSelect?: (item: Row) => void
}

interface GridOptions extends DataSourceOptions {
    dataSource?: any
    columns: Column[]
    search?: boolean
    filterable?: boolean | 'row'
    columnMenu?: boolean
    sortable?: boolean | 'multiple'
    resizable?: boolean
    pageable?: boolean | PagerOptions
    emptyText?: string
    onChoose?: (row: Row) => void
    onSelect?: (row: Row) => void
}

interface FilterOptions {
    dataSource: any
    fields: FilterField[]
}

interface Element {
    component?: any
}

interface JQuery {
    uiButton(options?: ButtonOptions): this
    uiDropdown(options?: DropdownOptions): this
    uiPager(options?: PagerOptions): this
    uiListView(options?: ListViewOptions): this
    uiGrid(options: GridOptions): this
    uiFilter(options: FilterOptions): this
}
