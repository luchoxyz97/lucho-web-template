import { accessOfUser } from '#services/access_service'
import { mustChangePassword } from '#services/user_service'
import type { HttpContext } from '@adonisjs/core/http'

export default class HomeController {
  async index({ view, auth }: HttpContext) {
    // A suspended or deleted user stops being logged in
    if ((await auth.check()) && !auth.user!.isActive) await auth.use('web').logout()

    // What the client needs to draw the menu (resources/client/core/session.ts)
    const user = auth.user?.isActive ? auth.user : null
    const access = user && (await accessOfUser(user.id))
    const session = user && {
      name: user.fullName,
      permissions: [...access!.permissions],
      mustChangePassword: mustChangePassword(user),
    }

    return view.render('app', { session: JSON.stringify(session ?? {}) })
  }
}
