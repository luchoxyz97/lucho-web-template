import { args, BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'

export default class UserAdmin extends BaseCommand {
  static commandName = 'user:admin'
  static description = 'Give the administrator role to an existing user'
  static options: CommandOptions = { startApp: true }

  @args.string({ description: 'Username or email' })
  declare uid: string

  async run() {
    const { default: User } = await import('#models/user')
    const { makeAdmin } = await import('#services/access_service')

    const user = await User.query()
      .whereNull('deleted_at')
      .where((query) => {
        query
          .whereRaw('lower(email) = lower(?)', [this.uid])
          .orWhereRaw('lower(username) = lower(?)', [this.uid])
      })
      .first()

    if (!user) {
      this.logger.error('There is no user with that username or email')
      this.exitCode = 1
      return
    }
    await makeAdmin(user.id)
    this.logger.success(`User ${user.id} is now an administrator`)
  }
}
