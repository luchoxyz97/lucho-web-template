import securityConfig from '#config/security'
import BusinessError from '#exceptions/business_error'
import Role from '#models/role'
import User from '#models/user'
import {
  accessOfRoles,
  accessOfUser,
  assertAnotherAdmin,
  assertWithin,
  type Access,
} from '#services/access_service'
import { registerFailure } from '#services/login_service'
import hash from '@adonisjs/core/services/hash'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'

export interface Actor {
  id: string
  access: Access
}

export interface UserData {
  email: string
  username?: string | null
  firstName: string
  lastName: string
  phone?: string | null
  status: User['status']
  roleIds: number[]
}

// A password that someone else chose is pending of change (see config/security.ts)
export const mustChangePassword = (user: User) =>
  securityConfig.forcePasswordChange && !user.passwordChangedAt

export async function findUser(id: string | number) {
  const user = await User.query().where('id', id).whereNull('deleted_at').preload('roles').first()
  if (!user) throw new BusinessError('El usuario no existe', 404)
  return user
}

// The user, only if the actor is allowed to change it
async function findManageable(actor: Actor, id: string) {
  const user = await findUser(id)
  assertWithin(actor.access, await accessOfUser(user.id))
  return user
}

async function assertRolesExist(roleIds: number[]) {
  if (!roleIds.length) return
  const found = await Role.query().whereIn('id', roleIds)
  if (found.length !== roleIds.length) throw new BusinessError('Alguno de los roles no existe')
}

async function uniqueOrFail<T>(work: () => Promise<T>) {
  try {
    return await work()
  } catch (error) {
    if ((error as { code?: string }).code !== '23505') throw error // unique_violation
    throw new BusinessError('Ya hay un usuario con ese email o nombre de usuario')
  }
}

export async function createUser(actor: Actor, data: UserData & { password: string }) {
  const { roleIds, password, ...values } = data
  await assertRolesExist(roleIds)
  assertWithin(actor.access, await accessOfRoles(roleIds))
  const passwordHash = await hash.make(password)

  return uniqueOrFail(() =>
    db.transaction(async (trx) => {
      const user = await User.create(
        {
          ...values,
          username: values.username || null,
          passwordHash,
          passwordChangedAt: null,
          createdBy: actor.id,
          updatedBy: actor.id,
        },
        { client: trx }
      )
      await user.related('roles').attach(roleIds, trx)
      return user
    })
  )
}

export async function updateUser(actor: Actor, id: string, data: UserData) {
  const user = await findManageable(actor, id)
  const { roleIds, ...values } = data
  await assertRolesExist(roleIds)

  const current = user.roles.map((role) => role.id).sort()
  const rolesChange = String(current) !== String([...roleIds].sort())

  if (user.id === actor.id && (rolesChange || values.status !== user.status)) {
    throw new BusinessError('No puede cambiar sus propios roles ni su estado')
  }
  const next = await accessOfRoles(roleIds)
  assertWithin(actor.access, next)

  await uniqueOrFail(() =>
    db.transaction(async (trx) => {
      if (values.status !== 'active' || !next.isAdmin) await assertAnotherAdmin(user.id, trx)

      user.useTransaction(trx)
      user.merge({ ...values, username: values.username || null, updatedBy: actor.id })
      await user.save()
      await user.related('roles').sync(roleIds, true, trx)
    })
  )
}

export async function resetPassword(actor: Actor, id: string, password: string) {
  const user = await findManageable(actor, id)
  if (user.id === actor.id) throw new BusinessError('Use "Cambiar contraseña" en su menú')

  user.merge({
    passwordHash: await hash.make(password),
    passwordChangedAt: null,
    failedLoginAttempts: 0,
    lockedUntil: null,
    updatedBy: actor.id,
  })
  await user.save()
}

export async function unlockUser(actor: Actor, id: string) {
  const user = await findManageable(actor, id)
  user.merge({ failedLoginAttempts: 0, lockedUntil: null, updatedBy: actor.id })
  await user.save()
}

// The row stays, marked as deleted: its email and username can be used again
export async function deleteUser(actor: Actor, id: string) {
  const user = await findManageable(actor, id)
  if (user.id === actor.id) throw new BusinessError('No puede eliminar su propio usuario')

  await db.transaction(async (trx) => {
    await assertAnotherAdmin(user.id, trx)
    user.useTransaction(trx)
    user.merge({ deletedAt: DateTime.now(), updatedBy: actor.id })
    await user.save()
  })
}

export async function changeOwnPassword(user: User, current: string, next: string) {
  const locked = 'La cuenta está bloqueada por 15 minutos'
  if (user.lockedUntil && user.lockedUntil > DateTime.now()) throw new BusinessError(locked)

  if (!user.passwordHash || !(await hash.verify(user.passwordHash, current))) {
    // Counts like a failed login, so that an open session cannot be used to guess it
    if (await registerFailure(user)) throw new BusinessError(locked)
    throw new BusinessError('La contraseña actual no es correcta')
  }
  if (current === next) throw new BusinessError('La contraseña nueva tiene que ser distinta')

  user.merge({
    passwordHash: await hash.make(next),
    passwordChangedAt: DateTime.now(),
    failedLoginAttempts: 0,
  })
  await user.save()
}
