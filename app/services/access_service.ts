/*
| Who can do what, and the rules so that nobody gains permissions they were not given.
*/
import BusinessError from '#exceptions/business_error'
import { PERMISSIONS } from '#services/permissions'
import db from '@adonisjs/lucid/services/db'
import type { TransactionClientContract } from '@adonisjs/lucid/types/database'

export interface Access {
  isAdmin: boolean
  permissions: Set<string>
}

function toAccess(isAdmin: boolean, permissions: string[]): Access {
  // Permissions of modules that no longer exist are ignored
  const current = isAdmin ? PERMISSIONS : PERMISSIONS.filter((p) => permissions.includes(p))
  return { isAdmin, permissions: new Set(current) }
}

export async function accessOfRoles(roleIds: number[]): Promise<Access> {
  if (!roleIds.length) return toAccess(false, [])
  const admin = await db.from('roles').whereIn('id', roleIds).where('is_admin', true).first()
  const rows = await db.from('role_permissions').whereIn('role_id', roleIds).select('permission')
  return toAccess(
    !!admin,
    rows.map((row) => row.permission)
  )
}

export async function accessOfUser(userId: string): Promise<Access> {
  const rows = await db.from('user_roles').where('user_id', userId).select('role_id')
  return accessOfRoles(rows.map((row) => row.role_id))
}

// The actor can only manage, and grant, what they have themselves
export function assertWithin(actor: Access, other: Access) {
  const exceeds =
    (other.isAdmin && !actor.isAdmin) ||
    [...other.permissions].some((p) => !actor.permissions.has(p))
  if (exceeds) throw new BusinessError('No puede administrar permisos que usted no tiene', 403)
}

/**
 * To call, inside the transaction, before a user stops being an active administrator.
 */
export async function assertAnotherAdmin(userId: string, trx: TransactionClientContract) {
  // Locking the role makes simultaneous changes wait for each other
  await trx.from('roles').where('is_admin', true).forUpdate()

  const admins = await trx
    .from('users')
    .join('user_roles', 'user_roles.user_id', 'users.id')
    .join('roles', 'roles.id', 'user_roles.role_id')
    .where('roles.is_admin', true)
    .where('users.status', 'active')
    .whereNull('users.deleted_at')
    .select('users.id')

  const ids = admins.map((row) => String(row.id))
  if (ids.includes(userId) && ids.every((id) => id === userId)) {
    throw new BusinessError('Tiene que quedar al menos un administrador activo')
  }
}

export async function makeAdmin(userId: string) {
  await db.rawQuery(
    `INSERT INTO user_roles (user_id, role_id)
     SELECT ?, id FROM roles WHERE is_admin
     ON CONFLICT DO NOTHING`,
    [userId]
  )
}
