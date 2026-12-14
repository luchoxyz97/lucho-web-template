import { Exception } from '@adonisjs/core/exceptions'
import type { HttpContext } from '@adonisjs/core/http'

/**
 * A rule that was not met. The message is shown to the user as it is.
 */
export default class BusinessError extends Exception {
  constructor(message: string, status = 422) {
    super(message, { status })
  }

  handle(error: this, { response }: HttpContext) {
    response.status(error.status).send({ message: error.message })
  }
}
