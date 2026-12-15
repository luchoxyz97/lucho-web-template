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

### Cómo viaja una petición

Todo módulo recorre el mismo camino, y cada paso es un archivo distinto:

```
ventana (screens/*.ts)         api.get / api.send / DataSource
   ↓  HTTP + JSON
start/routes.ts                la ruta, con su middleware: auth (sesión) y can (permiso)
   ↓
app/controllers/*.ts           recibe la petición y arma la respuesta
   ↓                           valida con app/validators/*.ts
app/models/*.ts                el modelo Lucid habla con PostgreSQL
   ↓
JSON de vuelta a la ventana
```

El controlador es corto a propósito: recibe, valida, usa el modelo y responde. Si una regla de negocio crece, va a `app/services/`.

### Comandos de consola

`node ace` es la consola de Adonis, como `dotnet` o `php artisan`. Los que vas a usar:

| Comando | Para qué |
|---|---|
| `node ace make:migration nombre` | crea un cambio de la base (una tabla nueva, una columna) |
| `node ace migration:run` | aplica las migraciones pendientes |
| `node ace migration:rollback` | deshace la última tanda |
| `node ace migration:status` | muestra cuáles están aplicadas |
| `node ace make:model nombre` | crea un modelo (hay que reemplazar su contenido, ver el tutorial) |
| `node ace make:controller nombres` | crea un controlador |
| `node ace make:validator nombre` | crea un validador |
| `node ace make:service nombre` | crea un servicio para la lógica |
| `node ace make:test nombre --suite=functional` | crea un test |
| `node ace list:routes` | lista todas las rutas, con su middleware |
| `node ace list` | lista todos los comandos |

Los nombres de archivo van en inglés y en `snake_case`; los de clase, en `PascalCase`. Adonis los arma solo a partir del nombre que le pases.

## 4. Tutorial: un módulo completo

Vamos a agregar **Clientes** de punta a punta: tabla, modelo, validación, API, permisos, pantalla, menú y test. Las pantallas de usuarios y roles están hechas igual y sirven de referencia. Después, el capítulo 5 muestra cómo relacionar este módulo con otro.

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
  customers: crud('Clientes'),
```

Con eso el módulo ya aparece en la pantalla de roles:

![El módulo nuevo en la pantalla de roles](docs/manual/tutorial-role.png)

En `start/routes.ts` agregá el import arriba, junto a los otros:

```ts
import { crudRoutes } from '#services/crud_routes'
```

y dentro del grupo que tiene el prefijo `/api`, después de las rutas de roles:

```ts
    crudRoutes('customers', controllers.Customers)
```

Esa línea registra las cuatro rutas del módulo, cada una con su permiso:

| Ruta | Método | Permiso |
|---|---|---|
| `GET /api/customers` | `index` | `customers.view` |
| `POST /api/customers` | `store` | `customers.create` |
| `PUT /api/customers/:id` | `update` | `customers.edit` |
| `DELETE /api/customers/:id` | `destroy` | `customers.delete` |

(`node ace list:routes` las muestra; también aparece un `PATCH` que va al mismo `update`.) El nombre tiene que ser un módulo de `permissions.ts`: si no, el compilador avisa. Si necesitás una ruta que no sea de estas, la escribís a mano al lado, con `can('...')`.

El grupo ya exige sesión (`middleware.auth()`, el `[Authorize]`), y `crudRoutes` exige el permiso de cada ruta. **Ponelos en toda API que no sea pública:** ocultar un botón no protege nada.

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

## 5. Relacionar modelos: Pedidos de un cliente

Casi ningún módulo vive solo. Acá agregamos **Pedidos**, donde cada pedido pertenece a un cliente, y cada cliente tiene muchos pedidos. Seguí el tutorial anterior primero: este capítulo parte de que **Clientes** ya existe, y sigue el mismo orden.

![El módulo de pedidos](docs/manual/tutorial-orders.png)

### Paso 1: la tabla, con su clave foránea

```bash
node ace make:migration orders
```

```ts
import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'orders'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.increments('id')
      table
        .integer('customer_id')
        .notNullable()
        .references('id')
        .inTable('customers')
        .onDelete('RESTRICT')
      table.string('description', 200).notNullable()
      table.decimal('total', 12, 2).notNullable().defaultTo(0)
      table.timestamp('created_at', { useTz: true }).notNullable()
      table.timestamp('updated_at', { useTz: true }).notNullable()
    })
  }

  async down() {
    this.schema.dropTable(this.tableName)
  }
}
```

`references('id').inTable('customers')` es la clave foránea. `RESTRICT` hace que la base se niegue a borrar un cliente que tenga pedidos. Aplicala con `node ace migration:run`.

### Paso 2: los dos modelos, anclados entre sí

La relación se declara en **los dos lados**. `app/models/order.ts`:

```ts
import Customer from '#models/customer'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import type { DateTime } from 'luxon'

export default class Order extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare customerId: number

  @column()
  declare description: string

  // PostgreSQL sends "decimal" as text
  @column({ consume: (value: string) => Number(value) })
  declare total: number

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime

  @belongsTo(() => Customer)
  declare customer: BelongsTo<typeof Customer>
}
```

`@belongsTo` usa la columna `customerId` (`customer_id`) como clave. El `consume` es porque PostgreSQL entrega los `decimal` como texto: sin él, `total` llegaría como `"150.50"` y no como número.

Y en `app/models/customer.ts` agregá los imports y la relación inversa:

```ts
import Order from '#models/order'
import { BaseModel, column, hasMany } from '@adonisjs/lucid/orm'
import type { HasMany } from '@adonisjs/lucid/types/relations'
```

```ts
  // dentro de la clase, después de updatedAt
  @hasMany(() => Order)
  declare orders: HasMany<typeof Order>
```

Que los dos modelos se importen entre sí no es problema: la relación se escribe como una función (`() => Customer`) que Adonis llama más tarde.

Hay una relación más que vas a necesitar: **muchos a muchos** (`@manyToMany`, con una tabla intermedia). El ejemplo está en `app/models/user.ts`: un usuario tiene varios roles, a través de `user_roles`.

### Paso 3: la validación

`node ace make:validator order`, y en `app/validators/order.ts`:

```ts
import '#validators/messages'
import vine from '@vinejs/vine'

export const orderValidator = vine.create({
  customerId: vine.number().withoutDecimals().positive(),
  description: vine.string().trim().maxLength(200),
  total: vine.number().min(0),
})
```

Y los nombres para los mensajes de error, en `app/validators/messages.ts` (en el segundo objeto):

```ts
    customerId: 'Cliente',
    total: 'Total',
```

### Paso 4: el controlador

Es el mismo de Clientes, con tres diferencias, marcadas en el código. `node ace make:controller orders`, y en `app/controllers/orders_controller.ts`:

```ts
import BusinessError from '#exceptions/business_error'
import Customer from '#models/customer'
import Order from '#models/order'
import { paginate, type ListField } from '#services/data_source'
import { orderValidator } from '#validators/order'
import type { HttpContext } from '@adonisjs/core/http'

const FIELDS: Record<string, ListField> = {
  description: { column: 'description', search: true },
  total: { column: 'total', type: 'number' },
  createdAt: { column: 'created_at', type: 'date' },
}

const toJson = (order: Order) => ({
  id: order.id,
  customerId: order.customerId,
  customerName: order.customer.name,
  description: order.description,
  total: order.total,
  createdAt: order.createdAt.toFormat('yyyy-MM-dd'),
})

// The customer has to exist and be active
async function checkCustomer(id: number) {
  const customer = await Customer.find(id)
  if (!customer || !customer.active) throw new BusinessError('El cliente no existe o está inactivo')
}

export default class OrdersController {
  async index({ request }: HttpContext) {
    // preload() brings each order's customer in one extra query, not one per row
    const query = Order.query().preload('customer')
    const { rows, total } = await paginate(query, request.qs(), FIELDS, 'createdAt')
    return { data: rows.map(toJson), total }
  }

  // The customers to choose from in the form
  async customers() {
    const rows = await Customer.query().where('active', true).orderBy('name')
    return { data: rows.map((customer) => ({ value: customer.id, text: customer.name })) }
  }

  async store({ request, response }: HttpContext) {
    const data = await request.validateUsing(orderValidator)
    await checkCustomer(data.customerId)
    const order = await Order.create(data)
    return response.created({ id: order.id })
  }

  async update({ request, response, params }: HttpContext) {
    const data = await request.validateUsing(orderValidator)
    await checkCustomer(data.customerId)
    const order = await Order.findOrFail(params.id)
    await order.merge(data).save()
    return response.noContent()
  }

  async destroy({ response, params }: HttpContext) {
    const order = await Order.findOrFail(params.id)
    await order.delete()
    return response.noContent()
  }
}
```

1. **`preload('customer')`** trae los clientes de todos los pedidos de la página con **una** consulta más. Sin él, `order.customer` no estaría cargado, y si lo cargaras pedido por pedido serían N consultas.
2. **`customers()`** es la lista para el desplegable del formulario: `{ value, text }`, que es lo que entiende un `select`. Va en este controlador y con permiso de pedidos, para que quien carga pedidos no necesite además ver el módulo Clientes.
3. **`checkCustomer`** es una regla de negocio. Un `BusinessError` le muestra al usuario su mensaje tal cual, con estado 422. Lo que el validador no puede saber (que el cliente exista y esté activo) se comprueba acá.

Para que Clientes no deje borrar a quien tiene pedidos, en `app/controllers/customers_controller.ts` agregá el import de `BusinessError` (`import BusinessError from '#exceptions/business_error'`) y cambiá `destroy`:

```ts
  async destroy({ response, params }: HttpContext) {
    const customer = await Customer.findOrFail(params.id)
    const order = await customer.related('orders').query().first()
    if (order) throw new BusinessError('No se puede eliminar: el cliente tiene pedidos')
    await customer.delete()
    return response.noContent()
  }
```

`customer.related('orders')` es la relación `hasMany` en uso: una consulta ya filtrada por ese cliente. La clave foránea del Paso 1 ya lo impedía, pero con un error de base de datos que el usuario no entendería; esto le da un mensaje claro.

**La receta del controlador.** No hay una clase base: cada módulo trae los suyos, y son los mismos cuatro métodos con el mismo contrato.

| Método | Ruta | Responde |
|---|---|---|
| `index` | `GET /api/cosas` | `{ data: [...], total }` (lo usa `DataSource`) |
| `store` | `POST /api/cosas` | `201` con `{ id }` |
| `update` | `PUT /api/cosas/:id` | `204` |
| `destroy` | `DELETE /api/cosas/:id` | `204` |

Para un módulo nuevo, copiá el de Clientes y cambiá el modelo, el validador, `FIELDS` y `toJson`. Los errores de validación y los `BusinessError` los muestra el cliente solos.

### Paso 5: permisos y rutas

En `app/services/permissions.ts`, dentro de `MODULES`:

```ts
  orders: crud('Pedidos'),
```

En `start/routes.ts`, junto a las de clientes:

```ts
    // The customers to choose from in the form
    router.get('orders/customers', [controllers.Orders, 'customers']).use(can('orders.view'))
    crudRoutes('orders', controllers.Orders)
```

`crudRoutes` cubre las cuatro rutas de siempre; la del desplegable es distinta, así que va a mano, con su `can`. (`node ace list:routes` muestra cómo quedó todo.) Con `npm run dev` corriendo, el controlador nuevo se registra solo.

### Paso 6: la ventana, con el desplegable de clientes

`resources/client/screens/orders.ts`:

```ts
// Orders: list, create, edit and delete.

function ordersScreen() {
    const dataSource = new DataSource({ url: '/api/orders', pageSize: 20 });
    const reload = () => dataSource.reload();

    gridWindow({
        title: 'Pedidos',
        icon: 'cart',
        width: 800,
        dataSource,
        filterable: true,
        columns: [
            { field: 'customerName', title: 'Cliente', sortable: false, filterable: false },
            { field: 'description', title: 'Descripción' },
            { field: 'total', title: 'Total', type: 'number', format: total => Number(total).toFixed(2) },
            { field: 'createdAt', title: 'Fecha', type: 'date' },
        ],
        toolbar: [
            { text: 'Nuevo', icon: 'plus', permission: 'orders.create', action: () => orderForm(null, reload) },
            {
                text: 'Editar', icon: 'pencil', permission: 'orders.edit', needsRow: true, isDefault: true,
                action: order => orderForm(order, reload),
            },
            {
                text: 'Eliminar', icon: 'trash', permission: 'orders.delete', needsRow: true,
                action: async order => {
                    const ok = await Message.confirm(`¿Eliminar el pedido "${order.description}"?`, { button: 'Eliminar', danger: true });
                    if (ok && await api.send('DELETE', `/api/orders/${order.id}`)) reload();
                },
            },
        ],
    });
}

// "order" null: a new one.
async function orderForm(order: Row | null, onSaved: () => unknown) {
    // The customers for the combo come from the server
    const customers = await api.get<{ data: { value: number; text: string }[] }>('/api/orders/customers');
    if (!customers) return;

    formWindow({
        title: order ? 'Editar pedido' : 'Nuevo pedido',
        icon: 'cart',
        data: order ?? {},
        okText: 'Guardar',
        fields: [
            { name: 'customerId', label: 'Cliente', type: 'select', required: true, options: customers.data },
            { name: 'description', label: 'Descripción', required: true },
            { name: 'total', label: 'Total', type: 'number', required: true },
        ],
        onAccept: async values => {
            const saved = order
                ? await api.send('PUT', `/api/orders/${order.id}`, values)
                : await api.send('POST', '/api/orders', values);
            if (saved) onSaved();
            return saved;
        },
    });
}
```

Lo nuevo respecto de Clientes: el formulario pide primero los clientes al servidor (`api.get`) y recién después abre la ventana, con la lista como `options` del `select`. El valor elegido (`customerId`) viaja como texto y el validador lo convierte en número.

La columna `customerName` se muestra pero no se ordena ni se filtra (`sortable: false`, `filterable: false`): `paginate` trabaja con las columnas de la tabla del propio modelo, y el nombre del cliente está en otra tabla.

Cargala en `resources/views/app.edge`, antes de `base.js`, y agregala al menú en `resources/client/base.ts`:

```html
<script src="/js/screens/orders.js"></script>
```

```js
        { text: '&Pedidos', icon: 'cart', help: 'Administra los pedidos', permission: 'orders.view', action: ordersScreen },
```

(dentro de las opciones del menú Ventas, debajo de Clientes).

![El formulario, con el desplegable de clientes](docs/manual/tutorial-order-form.png)

### Paso 7: el test

`node ace make:test orders --suite=functional`, y en `tests/functional/orders.spec.ts`:

```ts
import Customer from '#models/customer'
import { createWithPermissions, hideExistingData } from '#tests/helpers'
import testUtils from '@adonisjs/core/services/test_utils'
import { test } from '@japa/runner'

test.group('Orders', (group) => {
  // Everything the test writes is undone at the end
  group.each.setup(() => testUtils.db().wrapInGlobalTransaction())
  group.each.setup(() => hideExistingData())

  test('creates an order and lists it with its customer', async ({ client }) => {
    const { user } = await createWithPermissions('zzorders', ['orders.view', 'orders.create'])
    const customer = await Customer.create({ name: 'zz Ana', active: true })

    const created = await client
      .post('/api/orders')
      .loginAs(user)
      .withCsrfToken()
      .json({ customerId: customer.id, description: 'zz Chairs', total: 150.5 })
    created.assertStatus(201)

    const list = await client.get('/api/orders').qs({ search: 'zz chairs' }).loginAs(user)
    list.assertBodyContains({ data: [{ customerName: 'zz Ana', total: 150.5 }], total: 1 })
  })

  test('rejects an inactive customer', async ({ client }) => {
    const { user } = await createWithPermissions('zzorders', ['orders.create'])
    const customer = await Customer.create({ name: 'zz Off', active: false })

    const response = await client
      .post('/api/orders')
      .loginAs(user)
      .withCsrfToken()
      .json({ customerId: customer.id, description: 'zz', total: 1 })
    response.assertStatus(422)
  })

  test('a customer with orders cannot be deleted', async ({ client }) => {
    const { user } = await createWithPermissions('zzdel', ['customers.delete'])
    const customer = await Customer.create({ name: 'zz Ana', active: true })
    await customer.related('orders').create({ description: 'zz', total: 1 })

    const response = await client
      .delete(`/api/customers/${customer.id}`)
      .loginAs(user)
      .withCsrfToken()
    response.assertStatus(422)
  })
})
```

Notá que el test crea el pedido con `customer.related('orders').create(...)`: la relación completa sola el `customerId`. Para terminar: `npm test && npm run typecheck && npm run lint`.

## 6. Pantallas y APIs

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

## 7. Menú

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

## 8. Íconos del escritorio

```js
createDesktopIcons([
    { text: 'Clientes', icon: 'users', help: 'Alta de clientes', action: customersScreen },
]);
```

Con mouse se abren con doble clic; con el dedo o con `Enter`, directamente. Aceptan `requiresSession` y `permission`.

![Íconos del escritorio](docs/manual/desktop-icons.png)

## 9. Mensajes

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

## 10. Tipos de ventana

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

Tipos: `text`, `password`, `number`, `date`, `tel`, `email`, `textarea`, `select`, `checkbox` y `dropdown` (con `component: { ... }`, las opciones del desplegable). Los obligatorios y los formatos se validan solos. Los `number` aceptan decimales; con `step: 1` solo enteros.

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

## 11. Componentes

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

## 12. Login, usuarios y permisos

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

### Agregar permisos

`app/services/permissions.ts` es el **maestro de permisos**: ahí está todo lo que se puede permitir o negar. Lo declarás una vez y el resto sale de ahí: la lista de permisos de la pantalla de roles se arma sola, y el rol **Administrador** los recibe todos automáticamente, sin tocar la base. Un permiso se escribe `módulo.acción`, por ejemplo `customers.view`.

**Un módulo nuevo (por ejemplo, Clientes), en cuatro pasos:**

1. **Declararlo** en `app/services/permissions.ts`, dentro de `MODULES`:

   ```ts
     customers: crud('Clientes'),                          // ver, crear, editar y eliminar
     reports: { label: 'Informes', actions: ['view'] },    // o solo algunas acciones
   ```

   Con esto ya aparece en **Seguridad > Roles**, y el Administrador ya lo puede todo:

   ![El módulo nuevo en la pantalla de roles](docs/manual/tutorial-role.png)

2. **Proteger las rutas** con `crudRoutes('customers', controllers.Customers)` (ver el tutorial), que pide el permiso correcto en cada una. Para una ruta suelta: `.use(can('customers.view'))`.
3. **Ocultar lo que no puede usar**: `permission: 'customers.view'` en la opción del menú, y `permission: 'customers.create'` (o `edit`, `delete`) en cada botón.
4. **Dárselo a los demás roles**, tildándolo en **Seguridad > Roles**. Un rol nuevo no tiene nada hasta que se lo des.

**Una acción nueva** (por ejemplo, aprobar) son dos cosas: agregarla a `ACTIONS`, que son las columnas de la pantalla de roles, y listarla en los módulos que la usan:

```ts
export const ACTIONS = { view: 'Ver', create: 'Crear', edit: 'Editar', delete: 'Eliminar', approve: 'Aprobar' }

  orders: crud('Pedidos', ['approve']),
```

Y se usa como cualquier otro, en la ruta y en el botón:

```ts
router.post('orders/:id/approve', [controllers.Orders, 'approve']).where('id', id).use(can('orders.approve'))
```

```js
{ text: 'Aprobar', icon: 'check', permission: 'orders.approve', needsRow: true, action: order => approve(order) }
```

**Los errores de tipeo no pasan:** un permiso mal escrito en una ruta lo marca el compilador. En el menú o en un botón del navegador el compilador no lo ve, y el botón quedaría oculto para todos sin avisar; por eso un test (`tests/functional/permissions.spec.ts`) revisa las rutas y el cliente y te dice cuál no existe.

Lo que se le da a cada rol se guarda como texto (`orders.approve`). Si **sacás** un módulo o una acción, lo que ya estaba guardado queda en la base pero se ignora.

### Recuperar el acceso

Si alguien se olvida la contraseña, un administrador se la cambia con **Restablecer contraseña**.

Si se la olvidó el único administrador, desde la consola del servidor:

1. `node ace user:create`, con **otro** email, y contestá `yes` a `Administrator?`.
2. Entrá con ese usuario y restablecé la contraseña del anterior.
3. Si el nuevo era solo para salir del paso, eliminalo desde la cuenta recuperada.

`node ace user:admin <usuario o email>` convierte en administrador a un usuario que ya existe.

## 13. Apariencia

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
