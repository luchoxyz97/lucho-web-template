import app from '@adonisjs/core/services/app'
import { ExceptionHandler, type HttpContext } from '@adonisjs/core/http'
import { errors } from '@adonisjs/shield'

export default class HttpExceptionHandler extends ExceptionHandler {
  // Detailed errors outside production
  protected debug = !app.inProduction

  async handle(error: unknown, ctx: HttpContext) {
    // By default an invalid token redirects back: an API has to say what happened
    if (error instanceof errors.E_BAD_CSRF_TOKEN && ctx.request.url().startsWith('/api/')) {
      return ctx.response.forbidden({ code: error.code, message: error.message })
    }

    return super.handle(error, ctx)
  }
}
