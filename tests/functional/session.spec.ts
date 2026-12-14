import UserCreate from '#commands/user_create'
import { hideExistingData, createUser, PASSWORD } from '#tests/helpers'
import ace from '@adonisjs/core/services/ace'
import testUtils from '@adonisjs/core/services/test_utils'
import type { ApiClient } from '@japa/api-client'
import { test } from '@japa/runner'
import { DateTime } from 'luxon'

const logIn = (client: ApiClient, username: string, password = PASSWORD) =>
  client.post('/api/session').json({ username, password }).withCsrfToken()

test.group('Session', (group) => {
  // Nothing written by a test is kept in the database
  group.each.setup(() => testUtils.db().wrapInGlobalTransaction())
  group.each.setup(() => hideExistingData())

  test('logs in with username or email, ignoring case', async ({ client, assert }) => {
    const user = await createUser()

    for (const uid of ['testuser', ' test.user@EXAMPLE.com ']) {
      const response = await logIn(client, uid)
      response.assertStatus(200)
      response.assertBody({ name: 'Test User' })
      response.assertSession('auth_web', user.id)
    }

    await user.refresh()
    assert.isNotNull(user.lastLoginAt)
  })

  test('rejects a wrong password and an unknown user alike', async ({ client, assert }) => {
    const user = await createUser()

    for (const response of [await logIn(client, 'testuser', 'nope'), await logIn(client, 'who')]) {
      response.assertStatus(422)
      response.assertBody({ message: 'Usuario o contraseña incorrectos' })
      response.assertSessionMissing('auth_web')
    }

    await user.refresh()
    assert.equal(user.failedLoginAttempts, 1)
  })

  test('rejects a user that is not active or was deleted', async ({ client }) => {
    await createUser({ status: 'suspended' })
    await createUser({ email: 'gone@example.com', username: 'gone', deletedAt: DateTime.now() })

    for (const uid of ['testuser', 'gone']) {
      const response = await logIn(client, uid)
      response.assertStatus(422)
    }
  })

  test('locks the account at the fifth wrong password', async ({ client, assert }) => {
    const user = await createUser()

    for (let attempt = 1; attempt <= 4; attempt++) {
      const response = await logIn(client, 'testuser', 'nope')
      response.assertBody({ message: 'Usuario o contraseña incorrectos' })
    }
    const fifth = await logIn(client, 'testuser', 'nope')
    fifth.assertBody({ message: 'La cuenta está bloqueada por 15 minutos' })

    // Not even the right password gets in while it is locked
    const locked = await logIn(client, 'testuser')
    locked.assertStatus(422)

    await user.refresh()
    await user.merge({ lockedUntil: DateTime.now().minus({ minutes: 1 }) }).save()
    const later = await logIn(client, 'testuser')
    later.assertStatus(200)

    await user.refresh()
    assert.equal(user.failedLoginAttempts, 0)
    assert.isNull(user.lockedUntil)
  })

  test('rejects a request without the CSRF token', async ({ client }) => {
    await createUser()

    const response = await client
      .post('/api/session')
      .json({ username: 'testuser', password: PASSWORD })
    response.assertStatus(403)
    response.assertBodyContains({ code: 'E_BAD_CSRF_TOKEN' })
  })

  test('validates the fields', async ({ client }) => {
    const response = await logIn(client, '', '')
    response.assertStatus(422)
  })

  test('shows the user in the view and logs out', async ({ client, assert }) => {
    const user = await createUser({ firstName: '"><script>' })

    const view = await client.get('/').loginAs(user)
    assert.include(view.text(), '&quot;name&quot;:&quot;\\&quot;&gt;&lt;script&gt; User&quot;')

    const response = await client.delete('/api/session').loginAs(user).withCsrfToken()
    response.assertStatus(204)
    response.assertSessionMissing('auth_web')
  })

  test('answers 401 without a session and to a suspended user', async ({ client }) => {
    const anonymous = await client.delete('/api/session').withCsrfToken()
    anonymous.assertStatus(401)

    const user = await createUser({ status: 'suspended' })
    const suspended = await client.delete('/api/session').loginAs(user).withCsrfToken()
    suspended.assertStatus(401)
  })

  test('the command user:create makes a user that can log in', async ({ client }) => {
    ace.ui.switchMode('raw')
    const command = await ace.create(UserCreate, [])
    command.prompt.trap('Email').replyWith('new@example.com')
    command.prompt.trap('Username (optional)').replyWith('newuser')
    command.prompt.trap('First name').replyWith('New')
    command.prompt.trap('Last name').replyWith('User')
    command.prompt.trap('Password').replyWith(PASSWORD)
    command.prompt.trap('Administrator?').reject()
    await command.exec()
    command.assertSucceeded()
    ace.ui.switchMode('normal')

    const response = await logIn(client, 'newuser')
    response.assertStatus(200)
  })
})
