import { accessOfUser } from '#services/access_service'
import type { Permission } from '#services/permissions'
import type { Actor } from '#services/user_service'
import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

declare module '@adonisjs/core/http' {
  interface HttpContext {
    actor: Actor // set by this middleware
  }
}

/**
 * Only with a permission. Goes after "auth".
 */
export default class CanMiddleware {
  async handle(ctx: HttpContext, next: NextFn, permission: Permission) {
    const id = ctx.auth.user!.id
    const access = await accessOfUser(id)

    if (!access.permissions.has(permission)) {
      return ctx.response.forbidden({ message: 'No tiene permiso para esta operación' })
    }

    ctx.actor = { id, access }
    return next()
  }
}
