import { mustChangePassword } from '#services/user_service'
import { errors } from '@adonisjs/auth'
import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

/**
 * Only for logged in users: answers 401 to the rest.
 */
export default class AuthMiddleware {
  async handle(
    { auth, response }: HttpContext,
    next: NextFn,
    options: { allowPendingPassword?: boolean } = {}
  ) {
    const user = await auth.authenticate()

    if (!user.isActive) {
      await auth.use('web').logout()
      throw new errors.E_UNAUTHORIZED_ACCESS('Unauthorized access', { guardDriverName: 'session' })
    }

    if (mustChangePassword(user) && !options.allowPendingPassword) {
      return response.forbidden({
        code: 'PASSWORD_CHANGE_REQUIRED',
        message: 'Tiene que cambiar su contraseña',
      })
    }

    return next()
  }
}
