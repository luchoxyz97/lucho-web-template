/*
| The four routes every module has, each one asking for its permission:
|
|   crudRoutes('customers', controllers.Customers)
|
|   GET    /customers      index    customers.view
|   POST   /customers      store    customers.create
|   PUT    /customers/:id  update   customers.edit
|   DELETE /customers/:id  destroy  customers.delete
|
| "customers" has to be a module of app/services/permissions.ts: the compiler checks it. Call it
| inside the "/api" group of start/routes.ts. Routes that are not these (a lookup, an
| "approve") are written by hand, next to it.
*/
import type { MODULES } from '#services/permissions'
import { middleware } from '#start/kernel'
import router from '@adonisjs/core/services/router'
import type { Constructor, LazyImport } from '@poppinss/utils/types'

export function crudRoutes<Module extends keyof typeof MODULES>(
  module: Module,
  controller: LazyImport<Constructor<any>>
) {
  const { can } = middleware
  return router
    .resource(module, controller)
    .only(['index', 'store', 'update', 'destroy'])
    .where('id', router.matchers.number())
    .use('index', can(`${module}.view`))
    .use('store', can(`${module}.create`))
    .use('update', can(`${module}.edit`))
    .use('destroy', can(`${module}.delete`))
}
