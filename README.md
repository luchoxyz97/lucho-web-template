# Desktop-style web template (AdonisJS + TypeScript)

A single-page application that looks and behaves like a Windows program: title bar, menu, windows, status bar.
The server is [AdonisJS 7](https://docs.adonisjs.com) (MVC, TypeScript): **one view**, and the rest of the
controllers are APIs that return JSON. The browser side is jQuery 4, UIkit, SweetAlert2 and ECharts, with our
own code in TypeScript. No Angular, React or Vue, and no bundler.

It comes with the login and the management of users, roles and permissions, on PostgreSQL. Everything else is yours to add.

Code, file names and comments are in English. The texts the user sees are in Spanish.

## Running it

Needs Node.js 24 or newer and PostgreSQL. Create an empty database and a user that owns it.

```bash
npm install
cp .env.example .env
node ace generate:key    # and fill in the DB_* values in .env
node ace migration:run   # creates the tables ("users" only if it does not exist)
node ace user:create     # your first user: answer "yes" to "Administrator?"
npm run dev              # http://localhost:3333
```

| Command | What it does |
|---|---|
| `npm run dev` | Server and client compiler, both reloading on changes (refresh the browser) |
| `npm test` | Tests. They use the database of `.env` and undo what they write |
| `npm run typecheck` | Type errors, server and client |
| `npm run lint` | Server code style |
| `npm run build` | Production version in `build/` |

To run the production version: `cd build && npm ci --omit=dev`, set the environment variables of
`.env.example` (with `NODE_ENV=production`) and `node bin/server.js`.

## 1. Where everything is

```
app/controllers/        controllers (home_controller.ts serves the view)
app/models/             database tables (Lucid)
app/services/           logic (login_service.ts)
app/validators/         input validation
commands/               console commands (user:create, user:admin)
database/migrations/    database changes
start/routes.ts         routes
resources/views/app.edge   the only view
resources/client/       browser code, in TypeScript
    config.ts           system name and options
    core/               the engine: menu, windows, messages (no need to touch it)
    ui/                 the components
    screens/            login, logout, users, roles, password, about, keyboard help
    base.ts             your code
    globals.d.ts        types shared by the client
public/                 css, img, vendor (libraries) and js (generated: do not edit, not in git)
tests/                  tests
```

Coming from ASP.NET MVC: the `.edge` view is the `.cshtml`, `start/routes.ts` is `RouteConfig`, `public/`
is `Content/` and `Scripts/`, and Lucid does the job of Entity Framework.

### Client code: no modules

Each `.ts` in `resources/client/` becomes a `.js` in `public/js/` with its own `<script>` tag. There is no
`import` or `export`: what a file declares at the top level is global. **Do not add `import` or `export`**, or
the file stops working in the browser.

### Adding a screen

Create a file, for example `resources/client/screens/customers.ts`:

```ts
function customers() {
    formWindow({
        title: 'Nuevo cliente',
        fields: [{ name: 'name', label: 'Nombre', required: true }],
        onAccept: async data => {
            await $.post('/api/customers', data);
            Message.notify('Cliente guardado');
        },
    });
}
```

Load it in `resources/views/app.edge`, **before** `base.js`:

```html
<script src="/js/screens/customers.js"></script>
```

And add it to the menu in `resources/client/base.ts`. A test fails if a script is not loaded by the view.

### Adding an API

```bash
node ace make:controller customers
```

In `app/controllers/customers_controller.ts`:

```ts
import type { HttpContext } from '@adonisjs/core/http'

export default class CustomersController {
  index() {
    return { data: [{ name: 'Ana' }], total: 1 }
  }

  store({ request }: HttpContext) {
    return request.only(['name'])
  }
}
```

In `start/routes.ts` (the `controllers` list updates itself while `npm run dev` is running):

```ts
router.get('/api/customers', [controllers.Customers, 'index']).use(middleware.auth())
router.post('/api/customers', [controllers.Customers, 'store']).use(middleware.auth())
```

`middleware.auth()` is the `[Authorize]`: without a session the API answers 401. **Add it to every API that
is not public.** To also ask for a permission, see "Roles and permissions".

Call the APIs with `api.get` and `api.send` (they show the reason when the server rejects something), or with
`$.ajax`, `$.get` and `$.post`. All of them send the CSRF token, which every `POST`, `PUT`, `PATCH`
and `DELETE` needs, and report an expired session (`core/ajax.ts`). `fetch` does neither.

A new folder in `public/` also has to be listed in `config/static.ts`.

## 2. Menu

The template comes with one menu, **Inicio**, and the login button. It is defined in `resources/client/base.ts`: add your menus there.

```js
createMenu('#menu', [
    { title: '&Archivo', options: [
        { text: '&Clientes', icon: 'users', shortcut: 'Alt+C', help: 'Alta de clientes', action: customers },
        '-',
        { text: 'E&xportar', options: [ { text: '&PDF', action: exportPdf } ] },
        sessionMenuItem(),       // log in / log out
    ] },
    userMenu(),                  // button or user, on the right
]);
```

| Property | What it does |
|---|---|
| `text` / `title` | The `&` marks the underlined letter (`Alt` + letter) |
| `icon` | Name of a [UIkit icon](https://getuikit.com/docs/icon) |
| `shortcut` | `Alt+X`, `Ctrl+X` or `F1`. Listed in the help |
| `help` | Status bar text |
| `action` | The function to run |
| `options` | Submenu |
| `disabled` | Shown greyed out |
| `requiresSession` | Hidden while there is no session |
| `permission` | Hidden without that permission, for example `'users.view'` |
| `isPublic` | Available even when login is required (on an option or a menu) |

Two things to watch when choosing shortcuts: the browser keeps some for itself (`Ctrl+N`, `Ctrl+T`, `Ctrl+W`), and if a menu uses the letter `N`, `Alt+N` opens the menu instead of running the shortcut.

## 3. Desktop icons

```js
createDesktopIcons([
    { text: 'Clientes', icon: 'users', help: 'Alta de clientes', action: customers },
]);
```

With a mouse they open on double click; with a finger or `Enter`, at once. They accept `requiresSession`.

## 4. Messages

To ask or tell something short (the `MsgBox`).

```js
Message.info('Título', 'Texto');
Message.success('Guardado');
Message.warning('Atención', 'Revise los datos');
Message.error('No se pudo guardar', error.message);

if (await Message.confirm('¿Eliminar?', { button: 'Eliminar', danger: true })) { /* ... */ }

const name = await Message.prompt('Nombre');          // null if cancelled
Message.notify('Listo', 'success');                   // success, info, warning, error
const data = await Message.wait('Cargando', () => fetch('data.json').then(r => r.json()));
```

`Message.fire({...})` accepts any SweetAlert2 option.

## 5. Window types

| Function | Use | Maximizes | Only one at a time |
|---|---|---|---|
| `openWindow` | Free content | optional | if it does not maximize |
| `formWindow` | Create or edit | yes | no |
| `tabsWindow` | Settings, properties | no | yes |
| `wizardWindow` | Step by step | no | yes |
| `gridWindow` | Search and choose | yes | yes |
| `chartWindow` | Charts | yes | yes |
| `progressWindow` | Long process | no | yes |

"Only one" is decided by the title. It can be changed with `unique: true` or `false`, and `maximizable` likewise.

All of them accept `title`, `icon`, `width`, `height`, `onOpen` and `onClose`, and return an object to handle the window (`progressWindow` returns a promise instead):

```js
const win = openWindow({ title: 'Detalle' });
win.$el;            // the element, with jQuery
win.close();        // also minimize(), maximize() and restore() if it is maximizable
win.isNew;          // false if it was unique and already open: do not build it again
```

In `onAccept`, returning `false` keeps the window open. It may be `async`; the window closes when it finishes.

### Free window

```js
openWindow({
    title: 'Detalle',
    icon: 'info',
    width: 360,
    content: `<p>Hola ${escapeHtml(name)}</p>`,
    okText: 'Imprimir',                  // without onAccept only "Cerrar" appears
    onAccept: () => window.print(),
});
```

**Always use `escapeHtml()`** when putting into `content` text typed by a user or coming from a database.

### Form and fields

```js
formWindow({
    title: 'Editar cliente',
    data: { name: 'Ana', active: true },           // initial values
    okText: 'Guardar',
    fields: [
        { name: 'name', label: 'Nombre', icon: 'user', required: true },
        { name: 'email', label: 'Email', type: 'email', width: '1-2' },
        { name: 'age', label: 'Edad', type: 'number', width: '1-2' },
        { name: 'zone', label: 'Zona', type: 'select', options: ['Norte', { value: 's', text: 'Sur' }] },
        { name: 'notes', label: 'Notas', type: 'textarea' },
        { name: 'active', label: 'Activo', type: 'checkbox' },
    ],
    onAccept: data => console.log(data),
});
```

Types: `text`, `password`, `number`, `date`, `tel`, `email`, `textarea`, `select`, `checkbox` and `dropdown` (with `component: { ... }`, the dropdown options). Required fields and formats are checked automatically.

### Tabs and wizard

```js
tabsWindow({
    title: 'Configuración',
    data: {},
    tabs: [
        { label: 'General', fields: [ /* fields */ ] },
        { label: 'Avanzado', fields: [ /* fields */ ] },
    ],
    onAccept: data => {},
});

wizardWindow({
    title: 'Alta',
    steps: [
        { title: 'Datos', fields: [{ name: 'name', label: 'Nombre', required: true }] },
        { title: 'Confirmar', content: d => `<p>Se creará ${escapeHtml(d.name)}</p>` },
    ],
    onFinish: data => {},
});
```

### Grid window

```js
gridWindow({
    title: 'Buscar producto',
    columns: [
        { field: 'name', title: 'Nombre' },
        { field: 'price', title: 'Precio', type: 'number', format: v => `$ ${v}` },
    ],
    rows: products,            // or dataSource: new DataSource({ url: '/api/products' })
    filterable: true,          // a funnel on every column (see "Grid and filters")
    onChoose: product => openProduct(product),       // without it, it is read-only
});
```

It is a window with the `grid` component inside (see below), pager included (`pageable: false` removes it).

### Chart

```js
chartWindow({
    title: 'Ventas',
    selectors: [
        { name: 'year', label: 'Año', options: [{ value: 2026, text: '2026' }, { value: 2025, text: '2025' }] },
    ],
    render: ({ year }) => ({                  // values arrive as strings
        tooltip: { trigger: 'axis' },
        xAxis: { type: 'category', data: ['Ene', 'Feb', 'Mar'] },
        yAxis: { type: 'value' },
        series: [{ type: 'bar', data: salesOf(year) }],
    }),
});
```

`render` returns an [ECharts option](https://echarts.apache.org/en/option.html), or an HTML string to show a table. 

### Progress

```js
const finished = await progressWindow({
    title: 'Importando',
    task: async (report, signal) => {
        for (let i = 0; i < items.length && !signal.aborted; i++) {
            await importItem(items[i]);
            report((i + 1) / items.length * 100, `${i + 1} de ${items.length}`);
        }
    },
});
```

Cancelling or closing sets `signal.aborted` to `true`; your task has to check it.

## 6. Components

They are in `resources/client/ui/`. They work like Kendo's: a jQuery plugin (prefixed with `ui`), or a `data-role` in the HTML that starts by itself.

```js
$('#customers').uiGrid({ columns, dataSource });
const grid = $('#customers').data('ui');       // the instance, to call its methods
```

```html
<button data-role="button" data-icon="check" data-style="primary" data-action="save">Guardar</button>
<div data-role="dropdown" data-source="branches" data-name="branch"></div>
```

`data-role` elements start as soon as they appear on the page, and are destroyed when removed. `data-action` is the name of a global function and `data-source` that of a data source stored in `ui.dataSources`.

| Component | What it is | Main options |
|---|---|---|
| `uiButton` | Button with icon and busy state | `text`, `icon`, `style` (normal, primary, success, danger, link), `action`, `disabled` |
| `uiDropdown` | Drop-down list with search | `data`/`dataSource`/`url`, `textField`, `valueField`, `name`, `value`, `text`, `searchable`, `filter` (contains, startswith), `optionLabel`, `onChange` |
| `uiListView` | List with template and paging | `template`, `pageSize`, `pageable`, `onChoose`, `onSelect` |
| `uiGrid` | Table with sorting, search and filters | `columns`, `search`, `filterable`, `columnMenu`, `sortable`, `resizable`, `pageable`, `pageSize`, `onChoose`, `onSelect` |
| `uiPager` | Standalone pager | `dataSource`, `pageSizes`, `buttonCount`, `info`, `refresh`, `input` |
| `uiFilter` | Conditions and groups (and / or) | `dataSource`, `fields` |

Grid columns: `field`, `title`, `type` (`text`, `number`, `date`, `list` with `options`), `format(value)`, `template(row)`, `align`, `width`, `hidden`, `sortable`, `filterable`, `multi`, `operator`. Dates go as `'2026-12-31'`.

**Templates return HTML:** pass everything that comes from the data through `escapeHtml()`.

Useful methods: `selectedItem()` (list view and grid), `value()` and `value(newValue)` (dropdown), `enable(false)` (button and dropdown), `showColumn(index, false)` (grid).

Dropdown keyboard, as in Kendo: with the list closed, the arrows or the first letters change the value; `Alt+↓`, `Enter` or `Space` open it.

### uiButton

```html
<button data-role="button" data-icon="check" data-style="primary">Guardar</button>
<button data-role="button" data-icon="plus" data-style="success">Nuevo</button>
<button data-role="button" data-icon="trash" data-style="danger">Eliminar</button>
<button data-role="button">Normal</button>
<button data-role="button" data-style="link">Link</button>
<button data-role="button" data-disabled="true">Sin permiso</button>
```

### uiDropdown

```js
$('#branch').uiDropdown({ data: ['Centro', 'Norte', 'Sur'], optionLabel: '(ninguna)', value: 'Norte' });
```

### uiListView

```js
$('#customers').uiListView({
    data: customers,
    pageSize: 5,
    template: c => `<strong>${escapeHtml(c.name)}</strong><br>${escapeHtml(c.city)}`,
});
```

In narrow spaces the pager shows only the current page number.

### uiGrid

The pager is part of the grid: there is nothing to add. `pageSize` sets the rows per page, `pageable: { ... }`
changes the pager options and `pageable: false` removes it.

```js
$('#customers').uiGrid({
    data: customers,
    pageSize: 8,
    columns: [
        { field: 'name', title: 'Nombre' },
        { field: 'city', title: 'Ciudad' },
        { field: 'balance', title: 'Saldo', type: 'number', format: v => `$ ${v.toLocaleString('es-AR')}` },
        { field: 'created', title: 'Alta', type: 'date' },
    ],
});
```

### uiPager

`uiGrid` and `uiListView` already include it. Use `uiPager` on its own only to page something else.

```js
const dataSource = new DataSource({ data: customers, pageSize: 8 });
$('#pager').uiPager({ dataSource });
```

### uiFilter

```js
const dataSource = new DataSource({ data: customers, pageSize: 8 });   // shared with a grid or a list
$('#filter').uiFilter({
    dataSource,
    fields: [
        { field: 'city', title: 'Ciudad' },
        { field: 'balance', title: 'Saldo', type: 'number' },
    ],
});
```

### Grid and filters

| Option | What you see |
|---|---|
| `filterable: true` | A funnel on every column, opening a menu with two conditions joined by and / or |
| `filterable: 'row'` | A row under the titles, with an editor and a condition button per column |
| `multi: true` (on a column) | The menu shows checkboxes with the values. Against a server you must give `options` |
| `columnMenu: true` | A ⋮ button with sorting, visible columns and filter |
| `sortable: 'multiple'` | Sorting by several columns, numbered |
| `resizable: true` | Width changes by dragging the edge of the title (`gridWindow` already has it) |
| `pageable: { ... }` | Pager options, for example `{ pageSizes: [10, 50], refresh: false }` |

One click on a title sorts ascending, the second descending and the third removes the sorting.

```js
$('#products').uiGrid({
    url: '/api/products',
    filterable: true,
    columns: [
        { field: 'name', title: 'Nombre' },
        { field: 'category', title: 'Rubro', multi: true, options: ['Almacén', 'Limpieza'] },
        { field: 'created', title: 'Alta', type: 'date' },
    ],
});
```

### DataSource

It decides where the records come from and how they are filtered, sorted and paged. Several components can share one (a grid and a filter, for example).

```js
new DataSource({ data: products, pageSize: 10 });             // everything in the browser
new DataSource({ url: '/products.json', server: false });      // fetched once, handled in the browser
new DataSource({ url: '/api/products', pageSize: 20 });       // the server does everything
```

Methods: `read()`, `reload()`, `goToPage(page)`, `pageSize(n)`, `sort(field, 'asc')`, `search(text)`, `filter([...])`, `filterField(field, operator, value)`, `subscribe('change', fn)`. The records of the page are in `items` and the count in `total`.

Each filter is `{ field, operator, value }`, or a group `{ logic: 'and' | 'or', filters: [...] }`. All those in the list must match.

Operators: `contains`, `doesnotcontain`, `startswith`, `endswith`, `eq`, `neq`, `isempty`, `isnotempty`, `gt`, `gte`, `lt`, `lte`.

### What your server has to do

It receives a `GET` like this:

```
/api/products?page=2&pageSize=20&sort=name&dir=asc&search=ana
             &filters=[{"field":"price","operator":"gt","value":"100"}]
```

With multiple sorting it gets `sort=category,name&dir=asc,desc`. `filters` may contain groups (`{"logic":"or","filters":[...]}`), so the server has to walk them.

It answers:

```json
{ "data": [ { "name": "..." } ], "total": 500 }
```

`total` is the count matching the filters, not that of the page. If your server uses other names, adapt them with `params` and `transform`. On the server, validate field names and operators before building an SQL query: they come from the browser.

That is done by `paginate` (`app/services/data_source.ts`). You list the fields that can be sorted and filtered,
and everything else is rejected:

```ts
async index({ request }: HttpContext) {
  const { rows, total } = await paginate(Customer.query(), request.qs(), {
    name: { column: 'name', search: true },
    created: { column: 'created_at', type: 'date' },
  }, 'name')
  return { data: rows, total }
}
```

The search box and text filters ignore case and accents. A page has at most 200 records.

### Toolbar

`gridWindow` accepts `toolbar`: buttons above the grid that act on the selected row. The one with `isDefault`
also runs on double click and `Enter`. See `resources/client/screens/users.ts`.

```js
toolbar: [
    { text: 'Nuevo', icon: 'plus', permission: 'customers.create', action: () => customerForm(null) },
    { text: 'Editar', icon: 'pencil', needsRow: true, isDefault: true, action: row => customerForm(row) },
],
```

## 7. Login

In `resources/client/config.ts`:

| `requireLogin` | Without a session |
|---|---|
| `false` (default) | Everything works, except what is marked `requiresSession` |
| `true` | Everything that is not `isPublic` is hidden, and the login opens at start |

People log in with their username or email. Only users with status `active` can log in. They are managed in
**Seguridad > Usuarios**; from the console there are `node ace user:create` and `node ace user:admin <user>`
(gives the administrator role to an existing user).

- Five wrong passwords lock the account for 15 minutes (`app/services/login_service.ts`).
- The session ends after 2 hours without requests or when the browser is closed (`config/session.ts`). It is
  kept in an encrypted cookie, so there is no way to close other people's sessions from the server; suspending
  or deleting the user does stop them.
- Passwords are stored with scrypt. Hashes from another system are not recognised.

Hiding options protects nothing: anything running in the browser can be bypassed. Protect the APIs.

In the browser, `session.user` has the full name of the user, or is empty.

### Password changes

Whoever receives a password from an administrator (new user or reset) has to choose their own before doing
anything else. To turn that off set `forcePasswordChange: false` in `config/security.ts`; the minimum length is
there too. Anyone can change their password from the menu with their name.

### Roles and permissions

A user can have several roles and their permissions add up. Roles are edited in **Seguridad > Roles**. The
**Administrador** role can do everything and cannot be edited. Nobody can grant permissions they do not have,
nor manage a user who has more than they do, and there is always one active administrator.

To protect a new module:

1. Add it to `app/services/permissions.ts`. It appears by itself in the roles screen.

   ```ts
   customers: { label: 'Clientes', actions: ['view', 'create', 'edit', 'delete'] },
   ```

2. Ask for the permission in `start/routes.ts`:

   ```ts
   router
     .get('/api/customers', [controllers.Customers, 'index'])
     .use([middleware.auth(), middleware.can('customers.view')])
   ```

3. In the client, `permission: 'customers.view'` on the menu option, or `can('customers.view')` in your code.
   This only hides things: what protects is step 2. A menu left without options is hidden too.

A change of roles applies at once in the server; the menu of who is logged in updates on reload.

## 8. Look

- `public/css/theme.css`: colors, gradients, shadows and rounding. Safe to change.
- `public/css/styles.css`: layout and behaviour.
- `public/css/components.css`: the components.

The color is chosen in **Ver > Color** (blue, green, violet or graphite) and remembered in the browser. To add another, add its five colors in `public/css/theme.css` and its name in `resources/client/core/theme.ts`. To put that menu in your system, include `themeMenuItem()` among the options.

On screens narrower than 640 px the menu becomes a side panel and maximizable windows take all the space.

For performance there are no decorative animations (windows, menus, messages and charts appear at once). Only the loading spinners move, plus the little that UIkit does on its own (side menu on phones, notifications).

`F1` shows the keyboard help:

## Known limits

- No password recovery by email, no MFA, no audit log beyond who created and last changed each user.
- A password reset does not close the sessions already open (suspending or deleting the user does).
- There is no limit of login attempts per address, only per account.
- Set `TZ` in `.env` to your time zone: dates are shown and filtered with it.
- The grid does not edit cells, group, reorder columns by dragging or export to Excel.
- There are no equivalents of Kendo's `ComboBox`, `AutoComplete`, `MultiSelect` or `DatePicker`.
- Tested on Firefox on Linux, with desktop and narrow windows. Still to be tried on Chrome, Edge and a real phone.
- Minimized windows stay visible even when another one is maximized (Windows would cover them).
- Messages block the screen; windows do not, so the menu can be used with windows open.
