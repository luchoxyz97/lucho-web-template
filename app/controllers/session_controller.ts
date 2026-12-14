import { verifyLogin } from '#services/login_service'
import { loginValidator } from '#validators/session'
import type { HttpContext } from '@adonisjs/core/http'

const MESSAGES = {
  invalid: 'Usuario o contraseña incorrectos',
  locked: 'La cuenta está bloqueada por 15 minutos',
}

export default class SessionController {
  async store({ request, response, auth }: HttpContext) {
    const { username, password } = await request.validateUsing(loginValidator)
    const result = await verifyLogin(username, password, request.ip())

    if ('error' in result) {
      return response.unprocessableEntity({ message: MESSAGES[result.error] })
    }

    await auth.use('web').login(result.user)
    return { name: result.user.fullName }
  }

  async destroy({ response, auth }: HttpContext) {
    await auth.use('web').logout()
    return response.noContent()
  }
}
