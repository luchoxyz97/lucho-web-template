# Plantilla web estilo escritorio (AdonisJS + TypeScript)

Una aplicación de una sola página que se ve y se maneja como un programa de Windows: barra de título, menú, ventanas y barra de estado. El servidor es [AdonisJS 7](https://docs.adonisjs.com) (MVC en TypeScript): **una sola vista**, y el resto de los controladores son APIs que devuelven JSON. Del lado del navegador hay jQuery 4, UIkit, SweetAlert2 y ECharts, con nuestro código en TypeScript. No usa Angular, React ni Vue, ni empaquetador.

Trae el login y la administración de usuarios, roles y permisos sobre PostgreSQL. Todo lo demás lo agregás vos.

El código, los nombres de archivo y los comentarios están en inglés. Lo que ve el usuario está en español.

Este manual es el `README.md`. `manual.html` es el mismo texto como página web: se abre con doble clic.

![La plantilla recién instalada](docs/manual/starter.png)

## 1. Puesta en marcha

Necesitás Node.js 24 o más nuevo y PostgreSQL. Primero creá una base vacía y un usuario que sea su dueño:

```sql
CREATE USER miapp WITH PASSWORD 'una-clave';
CREATE DATABASE miapp OWNER miapp;
```

Después, en la carpeta del proyecto:

```bash
npm install
cp .env.example .env
node ace generate:key    # y completá los valores DB_* en .env
node ace migration:run   # crea las tablas ("users" solo si no existe)
node ace user:create     # tu primer usuario: contestá "yes" a "Administrator?"
npm run dev              # http://localhost:3333
```

Poné en `TZ` del `.env` tu zona horaria (por ejemplo `America/Argentina/Buenos_Aires`): con esa zona se muestran y se filtran las fechas.

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor y compilador del cliente, los dos recargan ante cambios (refrescá el navegador) |
| `npm test` | Tests. Usan la base del `.env` y deshacen lo que escriben |
| `npm run typecheck` | Errores de tipos, servidor y cliente |
| `npm run lint` | Estilo del código del servidor |
| `npm run build` | Versión de producción en `build/` |
| `npm run manual` | Genera `manual.html` desde este archivo |

Para correr la versión de producción: copiá `build/` al servidor, ejecutá adentro `npm ci --omit=dev`, definí las variables de `.env.example` (con `NODE_ENV=production`), aplicá las migraciones con `node ace migration:run --force` y arrancá con `node bin/server.js`. En producción la cookie de sesión exige HTTPS.

## 2. Arrancar un sistema nuevo

1. Copiá la carpeta **sin** `.git`, `node_modules`, `build`, `tmp` ni `.env`, y ejecutá `git init` en la copia.
2. Poné el nombre y la versión del sistema en `resources/client/config.ts`, el `<title>` de `resources/views/app.edge` y el `name` de `package.json`.
3. Creá una base y un usuario propios para ese sistema.
4. Seguí los pasos de "Puesta en marcha". Cada sistema tiene su propia `APP_KEY`.
5. Agregá tus menús en `resources/client/base.ts`.

El fondo es `public/img/banner.webp` (la imagen trae escrito "Mi Sistema": cambiala) y el ícono de la pestaña, `public/img/favicon.svg`.

## 3. Dónde está cada cosa

```
app/controllers/        controladores (home_controller.ts sirve la vista)
app/models/             tablas de la base (Lucid)
app/services/           lógica
app/validators/         validación de lo que llega
commands/               comandos de consola (user:create, user:admin)
database/migrations/    cambios en la base
start/routes.ts         rutas
resources/views/app.edge   la única vista
resources/client/       código del navegador, en TypeScript
    config.ts           nombre del sistema y opciones
    core/               el motor: menú, ventanas, mensajes (no hace falta tocarlo)
    ui/                 los componentes
    screens/            login, logout, usuarios, roles, contraseña, acerca de, ayuda
    base.ts             tu código
    globals.d.ts        tipos compartidos por el cliente
public/                 css, img, vendor (librerías) y js (generado: no se edita ni va a git)
tests/                  tests
```

Si venís de ASP.NET MVC: la vista `.edge` es el `.cshtml`, `start/routes.ts` es el `RouteConfig`, `public/` son `Content/` y `Scripts/`, y Lucid hace el trabajo de Entity Framework.

Una carpeta nueva dentro de `public/` también hay que agregarla en `config/static.ts`.

### El cliente no usa módulos

Cada `.ts` de `resources/client/` se convierte en un `.js` en `public/js/` con su propia etiqueta `<script>`. No hay `import` ni `export`: lo que un archivo declara en el nivel superior es global. **No agregues `import` ni `export`**, o el archivo deja de funcionar en el navegador.

## 4. Tutorial: un módulo completo

Vamos a agregar **Clientes** de punta a punta: tabla, modelo, validación, API, permisos, pantalla, menú y test. Las pantallas de usuarios y roles están hechas igual y sirven de referencia.

![El módulo terminado](docs/manual/tutorial-grid.png)

Antes de empezar dejá `npm run dev` corriendo en otra terminal. Es quien registra los controladores nuevos: sin él, `start/routes.ts` no encuentra `controllers.Customers`.

### Paso 1: la tabla

```bash
node ace make:migration customers
```

Crea un archivo en `database/migrations/` con la fecha adelante. Reemplazá su contenido:

```ts
import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'customers'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table.string('name', 100).notNullable()
      table.string('email', 255)
      table.string('city', 100)
      table.boolean('active').notNullable().defaultTo(true)
      table.timestamp('created_at', { useTz: true }).notNullable()
      table.timestamp('updated_at', { useTz: true }).notNullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
```

Y aplicala:

```bash
node ace migration:run
```

`node ace migration:rollback` deshace la última tanda.

### Paso 2: el modelo

```bash
node ace make:model customer
```

El archivo generado importa `#database/schema`, que este proyecto no usa: **reemplazá todo su contenido**. Las columnas se declaran a mano, con los nombres en camelCase (`createdAt` es la columna `created_at`).

`app/models/customer.ts`:

```ts
import { BaseModel, column } from '@adonisjs/lucid/orm'
import type { DateTime } from 'luxon'

export default class Customer extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare name: string

  @column()
  declare email: string | null

  @column()
  declare city: string | null

  @column()
  declare active: boolean

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime
}
```

### Paso 3: la validación

```bash
node ace make:validator customer
```

`app/validators/customer.ts`:

```ts
import '#validators/messages'
import vine from '@vinejs/vine'

export const customerValidator = vine.create({
  name: vine.string().trim().maxLength(100),
  email: vine.string().trim().email().maxLength(255).nullable().optional(),
  city: vine.string().trim().maxLength(100).nullable().optional(),
  active: vine.boolean(),
})
```

El `import '#validators/messages'` hace que los errores salgan en español. Agregá ahí los nombres de los campos nuevos, para que el usuario lea "Ciudad" y no `city`. En `app/validators/messages.ts`, dentro del segundo objeto:

```ts
    city: 'Ciudad',
    active: 'Activo',
```

### Paso 4: el controlador

```bash
node ace make:controller customers
```

`app/controllers/customers_controller.ts`:

```ts
import Customer from '#models/customer'
import { paginate, type ListField } from '#services/data_source'
import { customerValidator } from '#validators/customer'
import type { HttpContext } from '@adonisjs/core/http'

// What the grid can sort and filter
const FIELDS: Record<string, ListField> = {
  name: { column: 'name', search: true },
  email: { column: 'email', search: true },
  city: { column: 'city', search: true },
  createdAt: { column: 'created_at', type: 'date' },
}

const toJson = (customer: Customer) => ({
  id: customer.id,
  name: customer.name,
  email: customer.email,
  city: customer.city,
  active: customer.active,
  createdAt: customer.createdAt.toFormat('yyyy-MM-dd'),
})

export default class CustomersController {
  async index({ request }: HttpContext) {
    const { rows, total } = await paginate(Customer.query(), request.qs(), FIELDS, 'name')
    return { data: rows.map(toJson), total }
  }

  async store({ request, response }: HttpContext) {
    const data = await request.validateUsing(customerValidator)
    const customer = await Customer.create(data)
    return response.created({ id: customer.id })
  }

  async update({ request, response, params }: HttpContext) {
    const data = await request.validateUsing(customerValidator)
    const customer = await Customer.findOrFail(params.id)
    await customer.merge(data).save()
    return response.noContent()
  }

  async destroy({ response, params }: HttpContext) {
    const customer = await Customer.findOrFail(params.id)
    await customer.delete()
    return response.noContent()
  }
}
```

`paginate` resuelve la paginación, el orden, el buscador y los filtros de la grilla. Solo se pueden ordenar y filtrar los campos que figuran en `FIELDS` (ver "Lo que tiene que hacer el servidor").

### Paso 5: permisos y rutas

En `app/services/permissions.ts`, dentro de `MODULES`:

```ts
  customers: { label: 'Clientes', actions: ['view', 'create', 'edit', 'delete'] },
```

Con eso el módulo ya aparece en la pantalla de roles:

![El módulo nuevo en la pantalla de roles](docs/manual/tutorial-role.png)

En `start/routes.ts`, dentro del grupo que tiene el prefijo `/api`, después de las rutas de roles:

```ts
    router.get('customers', [controllers.Customers, 'index']).use(can('customers.view'))
    router.post('customers', [controllers.Customers, 'store']).use(can('customers.create'))
    router
      .put('customers/:id', [controllers.Customers, 'update'])
      .where('id', id)
      .use(can('customers.edit'))
    router
      .delete('customers/:id', [controllers.Customers, 'destroy'])
      .where('id', id)
      .use(can('customers.delete'))
```

El grupo ya exige sesión (`middleware.auth()`, el `[Authorize]`), y `can(...)` exige el permiso. **Ponelos en toda API que no sea pública:** ocultar un botón no protege nada.

### Paso 6: la pantalla

Creá `resources/client/screens/customers.ts`:

```ts
// Customers: list, create, edit and delete.

function customersScreen() {
    const dataSource = new DataSource({ url: '/api/customers', pageSize: 20 });
    const reload = () => dataSource.reload();

    gridWindow({
        title: 'Clientes',
        icon: 'users',
        width: 800,
        dataSource,
        filterable: true,
        columns: [
            { field: 'name', title: 'Nombre' },
            { field: 'email', title: 'Email' },
            { field: 'city', title: 'Ciudad' },
            {
                field: 'active', title: 'Activo', sortable: false, filterable: false,
                format: active => active ? 'Sí' : 'No',
            },
            { field: 'createdAt', title: 'Alta', type: 'date' },
        ],
        toolbar: [
            { text: 'Nuevo', icon: 'plus', permission: 'customers.create', action: () => customerForm(null, reload) },
            {
                text: 'Editar', icon: 'pencil', permission: 'customers.edit', needsRow: true, isDefault: true,
                action: customer => customerForm(customer, reload),
            },
            {
                text: 'Eliminar', icon: 'trash', permission: 'customers.delete', needsRow: true,
                action: async customer => {
                    const ok = await Message.confirm(`¿Eliminar a ${customer.name}?`, { button: 'Eliminar', danger: true });
                    if (ok && await api.send('DELETE', `/api/customers/${customer.id}`)) reload();
                },
            },
        ],
    });
}

// "customer" null: a new one.
function customerForm(customer: Row | null, onSaved: () => unknown) {
    formWindow({
        title: customer ? `Cliente: ${customer.name}` : 'Nuevo cliente',
        icon: 'user',
        data: customer ?? { active: true },
        okText: 'Guardar',
        fields: [
            { name: 'name', label: 'Nombre', required: true },
            { name: 'email', label: 'Email', type: 'email', width: '1-2' },
            { name: 'city', label: 'Ciudad', width: '1-2' },
            { name: 'active', label: 'Activo', type: 'checkbox' },
        ],
        onAccept: async values => {
            const saved = customer
                ? await api.send('PUT', `/api/customers/${customer.id}`, values)
                : await api.send('POST', '/api/customers', values);
            if (saved) onSaved();
            return saved;
        },
    });
}
```

Cargala en `resources/views/app.edge`, **antes** de `base.js`:

```html
<script src="/js/screens/customers.js"></script>
```

![El formulario de edición](docs/manual/tutorial-form.png)

### Paso 7: el menú

En `resources/client/base.ts`, antes del menú Seguridad:

```js
    { title: '&Ventas', options: [
        { text: '&Clientes', icon: 'users', help: 'Administra los clientes', permission: 'customers.view', action: customersScreen },
    ] },
```

Refrescá el navegador, entrá con tu administrador y ya está en **Ventas > Clientes**.

### Paso 8: el test

```bash
node ace make:test customers --suite=functional
```

`tests/functional/customers.spec.ts`:

```ts
import { createWithPermissions, hideExistingData } from '#tests/helpers'
import testUtils from '@adonisjs/core/services/test_utils'
import { test } from '@japa/runner'

test.group('Customers', (group) => {
  // Everything the test writes is undone at the end
  group.each.setup(() => testUtils.db().wrapInGlobalTransaction())
  group.each.setup(() => hideExistingData())

  test('creates and lists', async ({ client }) => {
    const { user } = await createWithPermissions('zzsales', ['customers.view', 'customers.create'])

    const created = await client
      .post('/api/customers')
      .loginAs(user)
      .withCsrfToken()
      .json({ name: 'zz Ana', active: true })
    created.assertStatus(201)

    const list = await client.get('/api/customers').qs({ search: 'zz ana' }).loginAs(user)
    list.assertBodyContains({ data: [{ name: 'zz Ana' }], total: 1 })
  })

  test('asks for the permission', async ({ client }) => {
    const { user } = await createWithPermissions('zzview', ['customers.view'])

    const response = await client
      .post('/api/customers')
      .loginAs(user)
      .withCsrfToken()
      .json({ name: 'zz', active: true })
    response.assertStatus(403)
  })
})
```

`hideExistingData` aparta, solo durante el test, los usuarios y roles que ya tenga la base (no toca tus otras tablas). Para terminar:

```bash
npm test && npm run typecheck && npm run lint
```

## 5. Pantallas y APIs

Desde el navegador llamá a las APIs con `api.get` y `api.send` (muestran el motivo cuando el servidor rechaza algo), o con `$.ajax`, `$.get` y `$.post`. Todos mandan el token CSRF, que necesitan todos los `POST`, `PUT`, `PATCH` y `DELETE`, y avisan si venció la sesión (`core/ajax.ts`). `fetch` no hace ninguna de las dos cosas.

```js
const customer = await api.get('/api/customers/5');          // null si falló
if (await api.send('DELETE', '/api/customers/5')) reload();  // false si el servidor lo rechazó
```

Para rechazar algo por una regla de negocio, en el servidor:

```ts
import BusinessError from '#exceptions/business_error'

throw new BusinessError('El cliente tiene facturas: no se puede eliminar')
```

El usuario ve ese mensaje tal cual.

## 6. Menú

La plantilla viene con dos menús, **Inicio** y **Seguridad**, y el botón para iniciar sesión. Se definen en `resources/client/base.ts`.

```js
createMenu('#menu', [
    { title: '&Archivo', options: [
        { text: '&Clientes', icon: 'users', shortcut: 'Alt+C', help: 'Alta de clientes', action: customersScreen },
        '-',
        { text: 'E&xportar', options: [ { text: '&PDF', action: exportPdf } ] },
        sessionMenuItem(),       // iniciar o cerrar sesión
    ] },
    userMenu(),                  // botón o usuario, a la derecha
]);
```

![El menú de arriba, con el submenú abierto](docs/manual/menu.png)

| Propiedad | Qué hace |
|---|---|
| `text` / `title` | El `&` marca la letra subrayada (`Alt` + letra) |
| `icon` | Nombre de un [ícono de UIkit](https://getuikit.com/docs/icon) |
| `shortcut` | `Alt+X`, `Ctrl+X` o `F1`. Aparece en la ayuda |
| `help` | Texto de la barra de estado |
| `action` | La función que se ejecuta |
| `options` | Submenú |
| `disabled` | Se ve en gris |
| `requiresSession` | Oculto mientras no hay sesión |
| `permission` | Oculto sin ese permiso, por ejemplo `'users.view'` |
| `isPublic` | Disponible aunque se exija login (en una opción o un menú) |

Un menú que se queda sin opciones también se oculta.

Dos cuidados al elegir atajos: el navegador se reserva algunos (`Ctrl+N`, `Ctrl+T`, `Ctrl+W`), y si un menú usa la letra `N`, `Alt+N` abre el menú en lugar de ejecutar el atajo.

## 7. Íconos del escritorio

```js
createDesktopIcons([
    { text: 'Clientes', icon: 'users', help: 'Alta de clientes', action: customersScreen },
]);
```

Con mouse se abren con doble clic; con el dedo o con `Enter`, directamente. Aceptan `requiresSession` y `permission`.

![Íconos del escritorio](docs/manual/desktop-icons.png)

## 8. Mensajes

Para preguntar o avisar algo corto (el `MsgBox`).

```js
Message.info('Título', 'Texto');
Message.success('Guardado');
Message.warning('Atención', 'Revise los datos');
Message.error('No se pudo guardar', error.message);

if (await Message.confirm('¿Eliminar?', { button: 'Eliminar', danger: true })) { /* ... */ }

const name = await Message.prompt('Nombre');          // null si se cancela
Message.notify('Listo', 'success');                   // success, info, warning, error
const data = await Message.wait('Cargando', () => fetch('data.json').then(r => r.json()));
```

`Message.fire({...})` acepta cualquier opción de SweetAlert2.

![Todos los tipos de mensaje](docs/manual/messages.png)

## 9. Tipos de ventana

| Función | Para qué | Se maximiza | Una sola a la vez |
|---|---|---|---|
| `openWindow` | Contenido libre | opcional | si no se maximiza |
| `formWindow` | Alta o edición | sí | no |
| `tabsWindow` | Configuración, propiedades | no | sí |
| `wizardWindow` | Paso a paso | no | sí |
| `gridWindow` | Buscar y elegir | sí | sí |
| `chartWindow` | Gráficos | sí | sí |
| `progressWindow` | Proceso largo | no | sí |

"Una sola" se decide por el título. Se cambia con `unique: true` o `false`, igual que `maximizable`.

Todas aceptan `title`, `icon`, `width`, `height`, `onOpen` y `onClose`, y devuelven un objeto para manejar la ventana (`progressWindow` devuelve una promesa):

```js
const win = openWindow({ title: 'Detalle' });
win.$el;            // el elemento, con jQuery
win.close();        // también minimize(), maximize() y restore() si es maximizable
win.isNew;          // false si era única y ya estaba abierta: no hay que armarla de nuevo
```

En `onAccept`, devolver `false` deja la ventana abierta. Puede ser `async`; la ventana se cierra cuando termina.

### Ventana libre

```js
openWindow({
    title: 'Detalle',
    icon: 'info',
    width: 360,
    content: `<p>Hola ${escapeHtml(name)}</p>`,
    okText: 'Imprimir',                  // sin onAccept solo aparece "Cerrar"
    onAccept: () => window.print(),
});
```

**Usá siempre `escapeHtml()`** al poner en `content` texto escrito por un usuario o que venga de la base.

![Ventana libre](docs/manual/window-free.png)

### Formulario y campos

```js
formWindow({
    title: 'Editar cliente',
    data: { name: 'Ana', active: true },           // valores iniciales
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

Tipos: `text`, `password`, `number`, `date`, `tel`, `email`, `textarea`, `select`, `checkbox` y `dropdown` (con `component: { ... }`, las opciones del desplegable). Los obligatorios y los formatos se validan solos.

![Ventana de formulario](docs/manual/window-form.png)

### Solapas y asistente

```js
tabsWindow({
    title: 'Configuración',
    data: {},
    tabs: [
        { label: 'General', fields: [ /* campos */ ] },
        { label: 'Avanzado', fields: [ /* campos */ ] },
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

`tabsWindow`:

![Ventana con solapas](docs/manual/window-tabs.png)

`wizardWindow`, primer y segundo paso:

![Asistente](docs/manual/window-wizard.png)

### Ventana de grilla

```js
gridWindow({
    title: 'Buscar producto',
    columns: [
        { field: 'name', title: 'Nombre' },
        { field: 'price', title: 'Precio', type: 'number', format: v => `$ ${v}` },
    ],
    rows: products,            // o dataSource: new DataSource({ url: '/api/products' })
    filterable: true,          // un embudo en cada columna (ver "Grilla y filtros")
    onChoose: product => openProduct(product),       // sin esto es de solo lectura
});
```

Es una ventana con el componente `grid` adentro (ver más abajo), paginador incluido (`pageable: false` lo saca).

![Ventana de grilla](docs/manual/window-grid.png)

#### Barra de botones

`gridWindow` acepta `toolbar`: botones sobre la grilla que actúan sobre la fila elegida. El que tiene `isDefault` también se ejecuta con doble clic y con `Enter`. Los que piden un permiso que el usuario no tiene no aparecen.

```js
toolbar: [
    { text: 'Nuevo', icon: 'plus', permission: 'customers.create', action: () => customerForm(null) },
    { text: 'Editar', icon: 'pencil', needsRow: true, isDefault: true, action: row => customerForm(row) },
],
```

### Gráfico

```js
chartWindow({
    title: 'Ventas',
    selectors: [
        { name: 'year', label: 'Año', options: [{ value: 2026, text: '2026' }, { value: 2025, text: '2025' }] },
    ],
    render: ({ year }) => ({                  // los valores llegan como texto
        tooltip: { trigger: 'axis' },
        xAxis: { type: 'category', data: ['Ene', 'Feb', 'Mar'] },
        yAxis: { type: 'value' },
        series: [{ type: 'bar', data: salesOf(year) }],
    }),
});
```

`render` devuelve una [opción de ECharts](https://echarts.apache.org/en/option.html), o un texto HTML para mostrar una tabla. ECharts pesa alrededor de 1 MB: si no usás gráficos, sacá su `<script>` de la vista.

![Ventana de gráfico](docs/manual/window-chart.png)

### Progreso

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

Cancelar o cerrar pone `signal.aborted` en `true`; tu tarea tiene que revisarlo.

![Ventana de progreso](docs/manual/window-progress.png)

## 10. Componentes

Están en `resources/client/ui/`. Funcionan como los de Kendo: un plugin de jQuery (con el prefijo `ui`), o un `data-role` en el HTML que arranca solo.

```js
$('#customers').uiGrid({ columns, dataSource });
const grid = $('#customers').data('ui');       // la instancia, para llamar a sus métodos
```

```html
<button data-role="button" data-icon="check" data-style="primary" data-action="save">Guardar</button>
<div data-role="dropdown" data-source="branches" data-name="branch"></div>
```

Los elementos con `data-role` arrancan apenas aparecen en la página y se destruyen al sacarlos. `data-action` es el nombre de una función global y `data-source`, el de un origen de datos guardado en `ui.dataSources`.

| Componente | Qué es | Opciones principales |
|---|---|---|
| `uiButton` | Botón con ícono y estado ocupado | `text`, `icon`, `style` (normal, primary, success, danger, link), `action`, `disabled` |
| `uiDropdown` | Lista desplegable con buscador | `data`/`dataSource`/`url`, `textField`, `valueField`, `name`, `value`, `text`, `searchable`, `filter` (contains, startswith), `optionLabel`, `onChange` |
| `uiListView` | Lista con plantilla y paginado | `template`, `pageSize`, `pageable`, `onChoose`, `onSelect` |
| `uiGrid` | Tabla con orden, búsqueda y filtros | `columns`, `search`, `filterable`, `columnMenu`, `sortable`, `resizable`, `pageable`, `pageSize`, `onChoose`, `onSelect` |
| `uiPager` | Paginador suelto | `dataSource`, `pageSizes`, `buttonCount`, `info`, `refresh`, `input` |
| `uiFilter` | Condiciones y grupos (y / o) | `dataSource`, `fields` |

Columnas de la grilla: `field`, `title`, `type` (`text`, `number`, `date`, `list` con `options`), `format(value)`, `template(row)`, `align`, `width`, `hidden`, `sortable`, `filterable`, `multi`, `operator`. Las fechas van como `'2026-12-31'`.

**Las plantillas devuelven HTML:** pasá por `escapeHtml()` todo lo que venga de los datos.

Métodos útiles: `selectedItem()` (lista y grilla), `value()` y `value(nuevo)` (desplegable), `enable(false)` (botón y desplegable), `showColumn(indice, false)` (grilla).

Teclado del desplegable, como en Kendo: con la lista cerrada, las flechas o las primeras letras cambian el valor; `Alt+↓`, `Enter` o `Espacio` la abren.

### uiButton

![Estilos de botón](docs/manual/c-button.png)

```html
<button data-role="button" data-icon="check" data-style="primary">Guardar</button>
<button data-role="button" data-icon="plus" data-style="success">Nuevo</button>
<button data-role="button" data-icon="trash" data-style="danger">Eliminar</button>
<button data-role="button">Normal</button>
<button data-role="button" data-style="link">Link</button>
<button data-role="button" data-disabled="true">Sin permiso</button>
```

### uiDropdown

![Lista desplegable abierta](docs/manual/c-dropdown.png)

```js
$('#branch').uiDropdown({ data: ['Centro', 'Norte', 'Sur'], optionLabel: '(ninguna)', value: 'Norte' });
```

### uiListView

![Lista con paginado](docs/manual/c-listview.png)

```js
$('#customers').uiListView({
    data: customers,
    pageSize: 5,
    template: c => `<strong>${escapeHtml(c.name)}</strong><br>${escapeHtml(c.city)}`,
});
```

En espacios angostos el paginador muestra solo el número de la página actual.

### uiGrid

![Grilla](docs/manual/c-grid.png)

El paginador es parte de la grilla: no hay que agregar nada. `pageSize` define las filas por página, `pageable: { ... }` cambia las opciones del paginador y `pageable: false` lo saca.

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

![Paginador](docs/manual/c-pager.png)

`uiGrid` y `uiListView` ya lo incluyen. `uiPager` suelto sirve para paginar otra cosa.

```js
const dataSource = new DataSource({ data: customers, pageSize: 8 });
$('#pager').uiPager({ dataSource });
```

### uiFilter

![Filtro avanzado con un grupo anidado](docs/manual/c-filter.png)

```js
const dataSource = new DataSource({ data: customers, pageSize: 8 });   // compartido con una grilla o lista
$('#filter').uiFilter({
    dataSource,
    fields: [
        { field: 'city', title: 'Ciudad' },
        { field: 'balance', title: 'Saldo', type: 'number' },
    ],
});
```

### Grilla y filtros

| Opción | Qué se ve |
|---|---|
| `filterable: true` | Un embudo en cada columna, que abre un menú con dos condiciones unidas por y / o |
| `filterable: 'row'` | Una fila bajo los títulos, con un editor y un botón de condición por columna |
| `multi: true` (en una columna) | El menú muestra casillas con los valores. Contra un servidor hay que dar `options` |
| `columnMenu: true` | Un botón ⋮ con orden, columnas visibles y filtro |
| `sortable: 'multiple'` | Orden por varias columnas, numeradas |
| `resizable: true` | El ancho se cambia arrastrando el borde del título (`gridWindow` ya lo trae) |
| `pageable: { ... }` | Opciones del paginador, por ejemplo `{ pageSizes: [10, 50], refresh: false }` |

Un clic en un título ordena de menor a mayor, el segundo al revés y el tercero saca el orden.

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

`filterable: true`:

![Menú de filtro de una columna](docs/manual/f-menu.png)

`multi: true`:

![Filtro con casillas](docs/manual/f-multi.png)

`filterable: 'row'`, con la lista de condiciones abierta:

![Fila de filtros](docs/manual/f-row.png)

`columnMenu: true`:

![Menú de columna](docs/manual/f-column-menu.png)

`sortable: 'multiple'`:

![Orden por dos columnas](docs/manual/f-sort.png)

### DataSource

Decide de dónde salen los registros y cómo se filtran, ordenan y paginan. Varios componentes pueden compartir uno (una grilla y un filtro, por ejemplo).

```js
new DataSource({ data: products, pageSize: 10 });             // todo en el navegador
new DataSource({ url: '/products.json', server: false });      // se trae una vez y se maneja en el navegador
new DataSource({ url: '/api/products', pageSize: 20 });       // todo lo hace el servidor
```

Métodos: `read()`, `reload()`, `goToPage(page)`, `pageSize(n)`, `sort(field, 'asc')`, `search(text)`, `filter([...])`, `filterField(field, operator, value)`, `subscribe('change', fn)`. Los registros de la página están en `items` y la cantidad en `total`.

Cada filtro es `{ field, operator, value }`, o un grupo `{ logic: 'and' | 'or', filters: [...] }`. Tienen que cumplirse todos los de la lista.

Operadores: `contains`, `doesnotcontain`, `startswith`, `endswith`, `eq`, `neq`, `isempty`, `isnotempty`, `gt`, `gte`, `lt`, `lte`.

### Lo que tiene que hacer el servidor

Recibe un `GET` así:

```
/api/products?page=2&pageSize=20&sort=name&dir=asc&search=ana
             &filters=[{"field":"price","operator":"gt","value":"100"}]
```

Con orden múltiple llega `sort=category,name&dir=asc,desc`. `filters` puede traer grupos (`{"logic":"or","filters":[...]}`).

Contesta:

```json
{ "data": [ { "name": "..." } ], "total": 500 }
```

`total` es la cantidad que cumple los filtros, no la de la página. Si tu servidor usa otros nombres, adaptalos con `params` y `transform`.

De todo eso se encarga `paginate` (`app/services/data_source.ts`): le pasás la consulta, los parámetros, la lista de campos y el orden inicial.

```ts
const FIELDS: Record<string, ListField> = {
  name: { column: 'name', search: true },          // entra en el buscador
  price: { column: 'price', type: 'number' },
  created: { column: 'created_at', type: 'date' },
  // "values" traduce lo que muestra el filtro de lista a lo que se guarda
  status: { column: 'status', values: { Activo: 'active', Suspendido: 'suspended' } },
}

const { rows, total } = await paginate(Product.query(), request.qs(), FIELDS, 'name')
```

Lo que no está en la lista se rechaza, porque los nombres de campo llegan del navegador. El buscador y los filtros de texto ignoran mayúsculas y acentos. Una página trae como máximo 200 registros.

## 11. Login, usuarios y permisos

![La ventana de inicio de sesión](docs/manual/login.png)

En `resources/client/config.ts`:

| `requireLogin` | Sin sesión |
|---|---|
| `false` (por defecto) | Todo funciona, salvo lo marcado con `requiresSession` o `permission` |
| `true` | Se oculta todo lo que no sea `isPublic` y el login se abre al entrar |

Se entra con el nombre de usuario o el email. Solo pueden entrar los usuarios en estado **Activo**. Se administran en **Seguridad > Usuarios**:

![Administración de usuarios](docs/manual/users.png)

- Cinco contraseñas equivocadas bloquean la cuenta 15 minutos (`app/services/login_service.ts`). Se destraba antes con **Desbloquear**.
- La sesión termina tras 2 horas sin pedidos o al cerrar el navegador (`config/session.ts`). Va en una cookie cifrada, así que no se pueden cerrar desde el servidor las sesiones de otros; suspender o eliminar al usuario sí las corta.
- Las contraseñas se guardan con scrypt. No reconoce hashes de otro sistema.

En el navegador, `session.user` tiene el nombre completo del usuario, o está vacío.

### Cambio de contraseña

Quien recibe una contraseña de un administrador (usuario nuevo o restablecida) tiene que elegir la suya antes de hacer cualquier otra cosa. Para desactivarlo poné `forcePasswordChange: false` en `config/security.ts`; ahí está también el largo mínimo. Cualquiera puede cambiar su contraseña desde el menú con su nombre.

### Roles y permisos

Un usuario puede tener varios roles y sus permisos se suman. Los roles se editan en **Seguridad > Roles**:

![Los permisos de un rol](docs/manual/roles.png)

El rol **Administrador** puede todo y no se edita. Nadie puede dar permisos que no tiene, ni administrar a un usuario que tenga más que él, y siempre queda al menos un administrador activo.

Para proteger un módulo hacen falta tres cosas, explicadas en el tutorial: declararlo en `app/services/permissions.ts`, pedir el permiso en las rutas y poner `permission` en el menú y los botones. En tu código podés preguntar con `can('customers.view')`. Lo del cliente solo oculta: **lo que protege es la ruta**.

Un cambio de roles se aplica en el acto en el servidor; el menú de quien está conectado se actualiza al recargar.

### Recuperar el acceso

Si alguien se olvida la contraseña, un administrador se la cambia con **Restablecer contraseña**.

Si se la olvidó el único administrador, desde la consola del servidor:

1. `node ace user:create`, con **otro** email, y contestá `yes` a `Administrator?`.
2. Entrá con ese usuario y restablecé la contraseña del anterior.
3. Si el nuevo era solo para salir del paso, eliminalo desde la cuenta recuperada.

`node ace user:admin <usuario o email>` convierte en administrador a un usuario que ya existe.

## 12. Apariencia

- `public/css/theme.css`: colores, degradados, sombras y redondeos. Se puede cambiar sin riesgo.
- `public/css/styles.css`: disposición y comportamiento.
- `public/css/components.css`: los componentes.

El color se elige con `themeMenuItem()`, un submenú **Color** (azul, verde, violeta o grafito) que podés poner entre las opciones de cualquier menú; la elección se recuerda en el navegador. Para agregar otro, sumá sus cinco colores en `public/css/theme.css` y su nombre en `resources/client/core/theme.ts`.

![Los cuatro colores](docs/manual/colors.png)

En pantallas de menos de 640 px el menú pasa a ser un panel lateral y las ventanas maximizables ocupan todo el espacio.

![Menú en pantalla angosta](docs/manual/mobile.png)

Por rendimiento no hay animaciones decorativas (ventanas, menús, mensajes y gráficos aparecen de una). Solo se mueven los indicadores de carga, más lo poco que hace UIkit por su cuenta (menú lateral en celulares, notificaciones).

`F1` muestra la ayuda de teclado:

![Ayuda de teclado](docs/manual/key-help.png)

## Límites conocidos

- No hay recuperación de contraseña por email, segundo factor ni auditoría más allá de quién creó y modificó por última vez cada usuario.
- Restablecer una contraseña no cierra las sesiones ya abiertas (suspender o eliminar al usuario sí).
- No hay límite de intentos de login por dirección, solo por cuenta.
- La grilla no edita celdas, no agrupa, no reordena columnas arrastrando ni exporta a Excel.
- No hay equivalentes de `ComboBox`, `AutoComplete`, `MultiSelect` ni `DatePicker` de Kendo.
- Probado en Firefox sobre Linux, con ventanas de escritorio y angostas. Falta probar en Chrome, Edge y un celular real.
- Las ventanas minimizadas se siguen viendo aunque otra esté maximizada (en Windows quedarían tapadas).
- Los mensajes bloquean la pantalla; las ventanas no, así que se puede usar el menú con ventanas abiertas.
