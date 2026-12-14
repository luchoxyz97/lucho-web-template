import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'

/**
 * The APIs always answer in JSON, errors included.
 */
export default class ForceJsonResponseMiddleware {
  handle({ request }: HttpContext, next: NextFn) {
    if (request.url().startsWith('/api/')) request.request.headers.accept = 'application/json'
    return next()
  }
}
