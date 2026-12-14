import User from '#models/user'
import hash from '@adonisjs/core/services/hash'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'

const MAX_ATTEMPTS = 5
const LOCK_MINUTES = 15

export type LoginResult = { user: User } | { error: 'invalid' | 'locked' }

/**
 * Checks the credentials and keeps the failed attempts. It does not open the session.
 */
export async function verifyLogin(uid: string, password: string, ip: string): Promise<LoginResult> {
  const user = await findByUid(uid)

  if (!user?.passwordHash) {
    await hash.make(password) // takes as long as a real check, so as not to reveal who exists
    return { error: 'invalid' }
  }

  if (user.lockedUntil && user.lockedUntil > DateTime.now()) return { error: 'locked' }

  if (!(await hash.verify(user.passwordHash, password))) {
    return { error: (await registerFailure(user)) ? 'locked' : 'invalid' }
  }

  if (!user.isActive) return { error: 'invalid' }

  user.merge({
    failedLoginAttempts: 0,
    lockedUntil: null,
    lastLoginAt: DateTime.now(),
    lastLoginIp: ip,
  })
  await user.save()
  return { user }
}

// By email or username, ignoring upper and lower case
function findByUid(uid: string) {
  return User.query()
    .whereNull('deleted_at')
    .where((query) => {
      query
        .whereRaw('lower(email) = lower(?)', [uid])
        .orWhereRaw('lower(username) = lower(?)', [uid])
    })
    .first()
}

// Counts in the database, so that simultaneous attempts are not lost. Returns true if it locks
export async function registerFailure(user: User) {
  const { rows } = await db.rawQuery(
    `UPDATE users SET
       failed_login_attempts =
         CASE WHEN failed_login_attempts + 1 >= :max THEN 0 ELSE failed_login_attempts + 1 END,
       locked_until =
         CASE WHEN failed_login_attempts + 1 >= :max
              THEN now() + make_interval(mins => :minutes) ELSE locked_until END
     WHERE id = :id
     RETURNING locked_until > now() AS locked`,
    { max: MAX_ATTEMPTS, minutes: LOCK_MINUTES, id: user.id }
  )
  return rows[0].locked === true
}
