/*
| Everything that can be allowed or denied. To protect a new module add it here: it appears by
| itself in the roles screen. Then use `middleware.can('module.action')` on its routes.
*/
export const ACTIONS = { view: 'Ver', create: 'Crear', edit: 'Editar', delete: 'Eliminar' }

export type Action = keyof typeof ACTIONS

export const MODULES = {
  users: { label: 'Usuarios', actions: ['view', 'create', 'edit', 'delete'] },
  roles: { label: 'Roles', actions: ['view', 'create', 'edit', 'delete'] },
} satisfies Record<string, { label: string; actions: Action[] }>

export type Permission = `${keyof typeof MODULES}.${Action}`

export const PERMISSIONS = Object.entries(MODULES).flatMap(([module, { actions }]) =>
  actions.map((action) => `${module}.${action}` as Permission)
)
