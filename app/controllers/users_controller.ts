import User from '#models/user'
import Role from '#models/role'
import { paginate, type ListField } from '#services/data_source'
import * as users from '#services/user_service'
import { createUserValidator, resetPasswordValidator, updateUserValidator } from '#validators/user'
import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'

// What the grid can sort and filter. "values" translates what the list filter shows
const FIELDS: Record<string, ListField> = {
  username: { column: 'username', search: true },
  firstName: { column: 'first_name', search: true },
  lastName: { column: 'last_name', search: true },
  email: { column: 'email', search: true },
  status: {
    column: 'status',
    values: {
      Pendiente: 'pending',
      Activo: 'active',
      Suspendido: 'suspended',
      Inactivo: 'inactive',
    },
  },
  lastLoginAt: { column: 'last_login_at', type: 'date' },
}

const toJson = (user: User) => ({
  id: user.id,
  email: user.email,
  username: user.username,
  firstName: user.firstName,
  lastName: user.lastName,
  phone: user.phone,
  status: user.status,
  locked: !!user.lockedUntil && user.lockedUntil > DateTime.now(),
  lastLoginAt: user.lastLoginAt?.toFormat('yyyy-MM-dd HH:mm') ?? null,
  roleIds: user.roles.map((role) => role.id),
  roles: user.roles
    .map((role) => role.name)
    .sort()
    .join(', '),
})

export default class UsersController {
  async index({ request }: HttpContext) {
    const query = User.query().whereNull('deleted_at').preload('roles')
    const { rows, total } = await paginate(query, request.qs(), FIELDS, 'lastName')
    return { data: rows.map(toJson), total }
  }

  // The roles to choose from, for whoever manages users without seeing the roles screen
  async roles() {
    const roles = await Role.query().orderBy('name')
    return { data: roles.map(({ id, name }) => ({ id, name })) }
  }

  async show({ params }: HttpContext) {
    return toJson(await users.findUser(params.id))
  }

  async store({ request, response, actor }: HttpContext) {
    const data = await request.validateUsing(createUserValidator)
    const user = await users.createUser(actor, data)
    return response.created({ id: user.id })
  }

  async update({ request, response, params, actor }: HttpContext) {
    await users.updateUser(actor, params.id, await request.validateUsing(updateUserValidator))
    return response.noContent()
  }

  async password({ request, response, params, actor }: HttpContext) {
    const { password } = await request.validateUsing(resetPasswordValidator)
    await users.resetPassword(actor, params.id, password)
    return response.noContent()
  }

  async unlock({ response, params, actor }: HttpContext) {
    await users.unlockUser(actor, params.id)
    return response.noContent()
  }

  async destroy({ response, params, actor }: HttpContext) {
    await users.deleteUser(actor, params.id)
    return response.noContent()
  }
}
