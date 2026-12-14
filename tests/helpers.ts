import Role from '#models/role'
import User from '#models/user'
import type { Permission } from '#services/permissions'
import hash from '@adonisjs/core/services/hash'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'

export const PASSWORD = 'secret-1234'

/**
 * To call inside the transaction of each test: it puts aside the users and roles that the database
 * already has, so that the result does not depend on them. The rollback brings them back.
 */
export async function hideExistingData() {
  await db.from('users').whereNull('deleted_at').update({ deleted_at: DateTime.now().toSQL() })
  await db.from('user_roles').delete()
  await db.from('roles').where('is_admin', false).delete()
}

export async function createUser(values: Partial<User> = {}) {
  return User.create({
    email: 'Test.User@example.com',
    username: 'TestUser',
    firstName: 'Test',
    lastName: 'User',
    passwordHash: await hash.make(PASSWORD),
    passwordChangedAt: DateTime.now(),
    status: 'active',
    ...values,
  })
}

export const createNamed = (name: string, values: Partial<User> = {}) =>
  createUser({ email: `${name}@zz.example.com`, username: name, firstName: name, ...values })

export async function createRole(name: string, permissions: Permission[]) {
  const role = await Role.create({ name, isAdmin: false })
  if (permissions.length) {
    const rows = permissions.map((permission) => ({ role_id: role.id, permission }))
    await db.table('role_permissions').multiInsert(rows)
  }
  return role
}

export async function createWithPermissions(name: string, permissions: Permission[]) {
  const user = await createNamed(name)
  const role = await createRole(`zz ${name}`, permissions)
  await user.related('roles').attach([role.id])
  return { user, role }
}

export async function adminRole() {
  return Role.findByOrFail('is_admin', true)
}

export async function createOnlyAdmin() {
  const user = await createNamed('zzadmin')
  const role = await adminRole()
  await user.related('roles').attach([role.id])
  return user
}
