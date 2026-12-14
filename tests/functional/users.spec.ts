import securityConfig from '#config/security'
import User from '#models/user'
import {
  hideExistingData,
  adminRole,
  createNamed,
  createOnlyAdmin,
  createRole,
  createWithPermissions,
  PASSWORD,
} from '#tests/helpers'
import testUtils from '@adonisjs/core/services/test_utils'
import type { ApiClient } from '@japa/api-client'
import { test } from '@japa/runner'
import { DateTime } from 'luxon'

const newUser = (values: object = {}) => ({
  email: 'zznew@zz.example.com',
  username: 'zznew',
  firstName: 'New',
  lastName: 'User',
  status: 'active',
  roleIds: [],
  password: 'temporary-123',
  ...values,
})

const create = (client: ApiClient, actor: User, values: object = {}) =>
  client.post('/api/users').loginAs(actor).withCsrfToken().json(newUser(values))

const edit = (client: ApiClient, actor: User, target: User, values: object) =>
  client
    .put(`/api/users/${target.id}`)
    .loginAs(actor)
    .withCsrfToken()
    .json({
      email: target.email,
      username: target.username,
      firstName: target.firstName,
      lastName: target.lastName,
      status: target.status,
      roleIds: [],
      ...values,
    })

test.group('Users', (group) => {
  group.each.setup(() => testUtils.db().wrapInGlobalTransaction())
  group.each.setup(() => hideExistingData())

  test('needs a session and the permission of each action', async ({ client }) => {
    const anonymous = await client.get('/api/users')
    anonymous.assertStatus(401)

    const { user } = await createWithPermissions('zzviewer', ['users.view'])
    const list = await client.get('/api/users').loginAs(user)
    list.assertStatus(200)

    const denied = await create(client, user)
    denied.assertStatus(403)

    const roles = await client.get('/api/roles').loginAs(user)
    roles.assertStatus(403)
  })

  test('creates, edits and deletes', async ({ client, assert }) => {
    const admin = await createOnlyAdmin()
    const role = await createRole('zz sales', ['users.view'])

    const created = await create(client, admin, { roleIds: [role.id] })
    created.assertStatus(201)
    const user = await User.findOrFail(created.body().id)
    assert.isNull(user.passwordChangedAt)
    assert.equal(user.createdBy, admin.id)

    const shown = await client.get(`/api/users/${user.id}`).loginAs(admin)
    shown.assertBodyContains({ roles: 'zz sales', roleIds: [role.id] })
    assert.notProperty(shown.body(), 'passwordHash')

    const edited = await edit(client, admin, user, { lastName: 'Edited', username: null })
    edited.assertStatus(204)
    await user.refresh()
    assert.equal(user.lastName, 'Edited')
    assert.isNull(user.username)

    const deleted = await client.delete(`/api/users/${user.id}`).loginAs(admin).withCsrfToken()
    deleted.assertStatus(204)
    await user.refresh()
    assert.isNotNull(user.deletedAt)

    // The email is free again
    const again = await create(client, admin)
    again.assertStatus(201)
  })

  test('rejects repeated or wrong data with a message', async ({ client, assert }) => {
    const admin = await createOnlyAdmin()

    const repeated = await create(client, admin, { email: 'ZZADMIN@zz.example.com' })
    repeated.assertStatus(422)
    repeated.assertBody({ message: 'Ya hay un usuario con ese email o nombre de usuario' })

    const wrong = await create(client, admin, { username: 'a@b', password: 'short' })
    wrong.assertStatus(422)
    const messages = wrong.body().errors.map((error: { message: string }) => error.message)
    assert.include(messages, 'El usuario no puede tener espacios ni "@"')
    assert.include(messages, 'El campo "Contraseña" necesita al menos 8 caracteres')
  })

  test('cannot manage who has more permissions, nor grant them', async ({ client }) => {
    const admin = await createOnlyAdmin()
    const admins = await adminRole()
    const { user: manager } = await createWithPermissions('zzmanager', [
      'users.view',
      'users.create',
      'users.edit',
      'users.delete',
    ])
    const { user: stronger, role: strongerRole } = await createWithPermissions('zzroles', [
      'roles.view',
    ])

    for (const roleId of [admins.id, strongerRole.id]) {
      const response = await create(client, manager, { roleIds: [roleId] })
      response.assertStatus(403)
    }

    for (const target of [admin, stronger]) {
      const reset = await client
        .put(`/api/users/${target.id}/password`)
        .loginAs(manager)
        .withCsrfToken()
        .json({ password: 'another-123' })
      reset.assertStatus(403)

      const edited = await edit(client, manager, target, { firstName: 'Changed' })
      edited.assertStatus(403)

      const deleted = await client
        .delete(`/api/users/${target.id}`)
        .loginAs(manager)
        .withCsrfToken()
      deleted.assertStatus(403)
    }

    const allowed = await create(client, manager)
    allowed.assertStatus(201)
  })

  test('nobody deletes, suspends or changes the roles of themselves', async ({ client }) => {
    const admin = await createOnlyAdmin()
    const admins = await adminRole()

    const deleted = await client.delete(`/api/users/${admin.id}`).loginAs(admin).withCsrfToken()
    deleted.assertStatus(422)

    for (const values of [{ status: 'suspended', roleIds: [admins.id] }, { roleIds: [] }]) {
      const response = await edit(client, admin, admin, values)
      response.assertStatus(422)
    }

    const renamed = await edit(client, admin, admin, { firstName: 'Me', roleIds: [admins.id] })
    renamed.assertStatus(204)
  })

  test('always keeps an active administrator', async ({ assert }) => {
    const admin = await createOnlyAdmin()
    const { assertAnotherAdmin } = await import('#services/access_service')
    const { default: db } = await import('@adonisjs/lucid/services/db')

    await assert.rejects(
      () => db.transaction((trx) => assertAnotherAdmin(admin.id, trx)),
      'Tiene que quedar al menos un administrador activo'
    )

    const second = await createNamed('zzsecond')
    const admins = await adminRole()
    await second.related('roles').attach([admins.id])
    await db.transaction((trx) => assertAnotherAdmin(admin.id, trx))
  })

  test('resets the password and unlocks', async ({ client, assert }) => {
    const admin = await createOnlyAdmin()
    const user = await createNamed('zzlocked', { failedLoginAttempts: 3 })

    const reset = await client
      .put(`/api/users/${user.id}/password`)
      .loginAs(admin)
      .withCsrfToken()
      .json({ password: 'another-123' })
    reset.assertStatus(204)
    await user.refresh()
    assert.isNull(user.passwordChangedAt)
    assert.equal(user.failedLoginAttempts, 0)

    await user.merge({ failedLoginAttempts: 4 }).save()
    const unlocked = await client
      .post(`/api/users/${user.id}/unlock`)
      .loginAs(admin)
      .withCsrfToken()
    unlocked.assertStatus(204)
    await user.refresh()
    assert.equal(user.failedLoginAttempts, 0)
  })

  test('searches, filters, sorts and pages in the server', async ({ client, assert }) => {
    const admin = await createOnlyAdmin()
    await createNamed('zzana', { firstName: 'Ána', lastName: 'Zzz Alvarez' })
    await createNamed('zzbeto', { lastName: 'Zzz Benitez', status: 'suspended' })
    await createNamed('zz_c', { lastName: 'Zzz Castro' })

    const get = async (query: Record<string, unknown>) => {
      const response = await client
        .get('/api/users')
        .qs({ search: 'zzz ', ...query })
        .loginAs(admin)
      response.assertStatus(200)
      return {
        total: response.body().total,
        names: response.body().data.map((row: { lastName: string }) => row.lastName.slice(4)),
      }
    }
    const filters = (...list: object[]) => ({ filters: JSON.stringify(list) })

    const sorted = await get({ sort: 'lastName', dir: 'desc', pageSize: 2 })
    assert.deepEqual(sorted.names, ['Castro', 'Benitez'])
    assert.deepEqual(await get({ pageSize: 2, page: 2 }), { total: 3, names: ['Castro'] })

    // Accents and case do not matter
    const accents = await get(filters({ field: 'firstName', operator: 'eq', value: 'ana' }))
    assert.deepEqual(accents.names, ['Alvarez'])
    // "_" is a letter, not a wildcard
    const wildcard = await get(filters({ field: 'username', operator: 'startswith', value: 'zz_' }))
    assert.deepEqual(wildcard.names, ['Castro'])
    const listed = await get(filters({ field: 'status', operator: 'eq', value: 'Suspendido' }))
    assert.deepEqual(listed.names, ['Benitez'])

    const either = {
      logic: 'or',
      filters: [
        { field: 'firstName', operator: 'contains', value: 'an' },
        { field: 'lastLoginAt', operator: 'gte', value: '2000-01-01' },
        { field: 'username', operator: 'endswith', value: 'beto' },
      ],
    }
    const grouped = await get(filters(either))
    assert.equal(grouped.total, 2)

    for (const operator of ['doesnotcontain', 'neq', 'isempty', 'isnotempty']) {
      await get(filters({ field: 'username', operator, value: 'x' }))
    }
  })

  test('shows and filters dates in the time zone of the application', async ({
    client,
    assert,
  }) => {
    const admin = await createOnlyAdmin()
    // Late at night: in UTC it is already the next day
    const night = DateTime.fromISO('2026-03-10T23:30:00')
    await createNamed('zznight', { lastLoginAt: night })

    const response = await client
      .get('/api/users')
      .qs({ filters: '[{"field":"lastLoginAt","operator":"eq","value":"2026-03-10"}]' })
      .loginAs(admin)
    assert.equal(response.body().data[0].lastLoginAt, '2026-03-10 23:30')
  })

  test('rejects fields that are not listed', async ({ client }) => {
    const admin = await createOnlyAdmin()

    for (const query of [
      { sort: 'passwordHash' },
      { filters: '[{"field":"passwordHash","operator":"contains","value":"a"}]' },
      { filters: '[{"field":"toString","operator":"eq","value":"a"}]' },
      { filters: '[{"field":"email","operator":"; drop table users","value":"a"}]' },
      { filters: 'not json' },
    ]) {
      const response = await client.get('/api/users').qs(query).loginAs(admin)
      response.assertStatus(422)
    }
  })

  test('asks to change a password chosen by someone else', async ({ client, assert }) => {
    const user = await createNamed('zzfresh', { passwordChangedAt: null })
    const role = await createRole('zz fresh', ['users.view'])
    await user.related('roles').attach([role.id])

    const blocked = await client.get('/api/users').loginAs(user)
    blocked.assertStatus(403)
    blocked.assertBodyContains({ code: 'PASSWORD_CHANGE_REQUIRED' })

    const change = (currentPassword: string, newPassword: string) =>
      client
        .put('/api/account/password')
        .loginAs(user)
        .withCsrfToken()
        .json({ currentPassword, newPassword })

    const wrong = await change('nope', 'my-own-123')
    wrong.assertBody({ message: 'La contraseña actual no es correcta' })
    const same = await change(PASSWORD, PASSWORD)
    same.assertStatus(422)
    const changed = await change(PASSWORD, 'my-own-123')
    changed.assertStatus(204)

    await user.refresh()
    assert.isNotNull(user.passwordChangedAt)
    const allowed = await client.get('/api/users').loginAs(user)
    allowed.assertStatus(200)
  })

  test('the change can be turned off in the configuration', async ({ client, cleanup }) => {
    securityConfig.forcePasswordChange = false
    cleanup(() => {
      securityConfig.forcePasswordChange = true
    })
    const user = await createNamed('zzfresh', { passwordChangedAt: null })
    const role = await createRole('zz fresh', ['users.view'])
    await user.related('roles').attach([role.id])

    const response = await client.get('/api/users').loginAs(user)
    response.assertStatus(200)
  })
})
