/*
| The permissions master: everything that can be allowed or denied, in one place.
|
| ACTIONS are the columns of the roles screen. To add one (for example `approve: 'Aprobar'`)
| write it here and list it in the modules that use it.
|
| MODULES are its rows. `crud('Label')` gives view, create, edit and delete; `crud('Label',
| ['approve'])` adds more. For something else, list the actions by hand.
|
| A permission is "module.action". Use it in the routes with `middleware.can('module.action')`
| and in the menu and buttons with `permission: 'module.action'`. A test checks that all of
| them exist.
*/
export const ACTIONS = { view: 'Ver', create: 'Crear', edit: 'Editar', delete: 'Eliminar' }

export type Action = keyof typeof ACTIONS

const crud = (label: string, extra: Action[] = []) => ({
  label,
  actions: ['view', 'create', 'edit', 'delete', ...extra] as Action[],
})

export const MODULES = {
  users: crud('Usuarios'),
  roles: crud('Roles'),
  // customers: crud('Clientes'),
} satisfies Record<string, { label: string; actions: Action[] }>

export type Permission = `${keyof typeof MODULES}.${Action}`

export const PERMISSIONS = Object.entries(MODULES).flatMap(([module, { actions }]) =>
  actions.map((action) => `${module}.${action}` as Permission)
)
