import { changeOwnPassword } from '#services/user_service'
import { changePasswordValidator } from '#validators/user'
import type { HttpContext } from '@adonisjs/core/http'

export default class AccountController {
  async password({ request, response, auth }: HttpContext) {
    const data = await request.validateUsing(changePasswordValidator)
    await changeOwnPassword(auth.user!, data.currentPassword, data.newPassword)
    return response.noContent()
  }
}
