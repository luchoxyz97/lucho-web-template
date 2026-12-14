import { BaseCommand } from '@adonisjs/core/ace'
import type { CommandOptions } from '@adonisjs/core/types/ace'

export default class UserCreate extends BaseCommand {
  static commandName = 'user:create'
  static description = 'Create an active user that can log in'
  static options: CommandOptions = { startApp: true }

  async run() {
    const { default: User } = await import('#models/user')
    const { default: hash } = await import('@adonisjs/core/services/hash')
    const { makeAdmin } = await import('#services/access_service')
    const { DateTime } = await import('luxon')

    const required = (value: string) => value.trim().length > 0 || 'Required'

    const email = await this.prompt.ask('Email', {
      validate: (value) => /^\S+@\S+\.\S+$/.test(value.trim()) || 'Invalid email',
    })
    const username = await this.prompt.ask('Username (optional)', {
      // Without "@", so that it can never be mistaken for someone's email
      validate: (value) => !value.includes('@') || 'It cannot contain "@"',
    })
    const firstName = await this.prompt.ask('First name', { validate: required })
    const lastName = await this.prompt.ask('Last name', { validate: required })
    const password = await this.prompt.secure('Password', {
      validate: (value) => value.length >= 8 || 'At least 8 characters',
    })
    const isAdmin = await this.prompt.confirm('Administrator?')

    try {
      const user = await User.create({
        email: email.trim(),
        username: username.trim() || null,
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        passwordHash: await hash.make(password),
        status: 'active',
        // Chosen by the person at the terminal: no change is asked for
        passwordChangedAt: DateTime.now(),
      })
      if (isAdmin) await makeAdmin(user.id)
      this.logger.success(`User ${user.id} created`)
    } catch (error) {
      if ((error as { code?: string }).code !== '23505') throw error // unique_violation
      this.logger.error('That email or username is already taken')
      this.exitCode = 1
    }
  }
}
