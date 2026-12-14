import Role from '#models/role'
import { accessOfRoles } from '#services/access_service'
import { ACTIONS, MODULES } from '#services/permissions'
import * as roles from '#services/role_service'
import { roleValidator } from '#validators/role'
import type { HttpContext } from '@adonisjs/core/http'
import db from '@adonisjs/lucid/services/db'

export default class RolesController {
  async index() {
    const counts = await db
      .from('user_roles')
      .join('users', 'users.id', 'user_roles.user_id')
      .whereNull('users.deleted_at')
      .groupBy('user_roles.role_id')
      .select('user_roles.role_id')
      .count('* as total')
    const users = new Map(counts.map((row) => [row.role_id, Number(row.total)]))

    const rows = await Role.query().orderBy('name')
    return {
      data: rows.map((role) => ({
        id: role.id,
        name: role.name,
        description: role.description,
        isAdmin: role.isAdmin,
        users: users.get(role.id) ?? 0,
      })),
      total: rows.length,
    }
  }

  // What can be checked in the roles screen
  catalog() {
    return {
      actions: ACTIONS,
      modules: Object.entries(MODULES).map(([key, module]) => ({ key, ...module })),
    }
  }

  async show({ params }: HttpContext) {
    const role = await roles.findRole(params.id)
    const { permissions } = await accessOfRoles([role.id])
    return {
      id: role.id,
      name: role.name,
      description: role.description,
      isAdmin: role.isAdmin,
      permissions: [...permissions],
    }
  }

  async store({ request, response, actor }: HttpContext) {
    const data = await request.validateUsing(roleValidator)
    const role = await roles.createRole(actor.access, data)
    return response.created({ id: role.id })
  }

  async update({ request, response, params, actor }: HttpContext) {
    const data = await request.validateUsing(roleValidator)
    await roles.updateRole(actor.access, params.id, data)
    return response.noContent()
  }

  async destroy({ response, params, actor }: HttpContext) {
    await roles.deleteRole(actor.access, params.id)
    return response.noContent()
  }
}
