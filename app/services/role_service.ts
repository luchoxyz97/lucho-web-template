import BusinessError from '#exceptions/business_error'
import Role from '#models/role'
import { accessOfRoles, assertWithin, type Access } from '#services/access_service'
import { type MODULES, type Permission } from '#services/permissions'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'

export interface RoleData {
  name: string
  description?: string | null
  permissions: Permission[]
}

export async function findRole(id: string | number) {
  const role = await Role.find(id)
  if (!role) throw new BusinessError('El rol no existe', 404)
  return role
}

// The role, only if the actor is allowed to change it
async function findEditable(actor: Access, id: string) {
  const role = await findRole(id)
  if (role.isAdmin) throw new BusinessError('El rol Administrador no se puede modificar')
  assertWithin(actor, await accessOfRoles([role.id]))
  return role
}

// Creating, editing or deleting is of no use without seeing: "view" is added
function withView(permissions: Permission[]) {
  const views = permissions.map((p) => p.split('.')[0] as keyof typeof MODULES)
  return [...new Set([...permissions, ...views.map((module): Permission => `${module}.view`)])]
}

async function save(role: Role, data: RoleData, permissions: Permission[]) {
  try {
    await db.transaction(async (trx: TransactionClientContract) => {
      role.useTransaction(trx)
      role.merge({ name: data.name, description: data.description ?? null })
      await role.save()

      await trx.from('role_permissions').where('role_id', role.id).delete()
      if (permissions.length) {
        await trx
          .insertQuery()
          .table('role_permissions')
          .multiInsert(permissions.map((permission) => ({ role_id: role.id, permission })))
      }
    })
  } catch (error) {
    if ((error as { code?: string }).code !== '23505') throw error // unique_violation
    throw new BusinessError('Ya hay un rol con ese nombre')
  }
}

export async function createRole(actor: Access, data: RoleData) {
  const permissions = withView(data.permissions)
  assertWithin(actor, { isAdmin: false, permissions: new Set(permissions) })

  const role = new Role().fill({ isAdmin: false })
  await save(role, data, permissions)
  return role
}

export async function updateRole(actor: Access, id: string, data: RoleData) {
  const role = await findEditable(actor, id)
  const permissions = withView(data.permissions)
  assertWithin(actor, { isAdmin: false, permissions: new Set(permissions) })
  await save(role, data, permissions)
}

export async function deleteRole(actor: Access, id: string) {
  const role = await findEditable(actor, id)

  const assigned = await db
    .from('user_roles')
    .join('users', 'users.id', 'user_roles.user_id')
    .where('user_roles.role_id', role.id)
    .whereNull('users.deleted_at')
    .first()
  if (assigned) throw new BusinessError('El rol está asignado a usuarios: quíteselo primero')

  await role.delete()
}
