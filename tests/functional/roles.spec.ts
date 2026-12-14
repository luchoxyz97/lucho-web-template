import { PERMISSIONS } from '#services/permissions'
import { accessOfUser } from '#services/access_service'
import {
  hideExistingData,
  adminRole,
  createNamed,
  createOnlyAdmin,
  createRole,
  createWithPermissions,
} from '#tests/helpers'
import testUtils from '@adonisjs/core/services/test_utils'
import { test } from '@japa/runner'

test.group('Roles', (group) => {
  group.each.setup(() => testUtils.db().wrapInGlobalTransaction())
  group.each.setup(() => hideExistingData())

  test('creates, edits and deletes, adding "view" when needed', async ({ client }) => {
    const admin = await createOnlyAdmin()

    const created = await client
      .post('/api/roles')
      .loginAs(admin)
      .withCsrfToken()
      .json({ name: 'zz ventas', permissions: ['users.edit'] })
    created.assertStatus(201)
    const url = `/api/roles/${created.body().id}`

    const shown = await client.get(url).loginAs(admin)
    shown.assertBodyContains({ permissions: ['users.view', 'users.edit'] })

    const edited = await client
      .put(url)
      .loginAs(admin)
      .withCsrfToken()
      .json({ name: 'zz compras', description: 'Compras', permissions: [] })
    edited.assertStatus(204)

    const list = await client.get('/api/roles').loginAs(admin)
    list.assertBodyContains({ data: [{ name: 'zz compras', users: 0 }] })

    const repeated = await client
      .post('/api/roles')
      .loginAs(admin)
      .withCsrfToken()
      .json({ name: 'ZZ Compras', permissions: [] })
    repeated.assertBody({ message: 'Ya hay un rol con ese nombre' })

    const deleted = await client.delete(url).loginAs(admin).withCsrfToken()
    deleted.assertStatus(204)
  })

  test('the permissions of several roles add up, and the administrator has all', async ({
    assert,
  }) => {
    const admin = await createOnlyAdmin()
    const user = await createNamed('zztwo')
    const first = await createRole('zz one', ['users.view'])
    const second = await createRole('zz two', ['roles.view'])
    await user.related('roles').attach([first.id, second.id])

    const access = await accessOfUser(user.id)
    assert.sameMembers([...access.permissions], ['users.view', 'roles.view'])
    const all = await accessOfUser(admin.id)
    assert.sameMembers([...all.permissions], PERMISSIONS)
  })

  test('protects the administrator role and the roles in use', async ({ client }) => {
    const admin = await createOnlyAdmin()
    const admins = await adminRole()

    const deleted = await client.delete(`/api/roles/${admins.id}`).loginAs(admin).withCsrfToken()
    deleted.assertStatus(422)

    const { role } = await createWithPermissions('zzused', [])
    const used = await client.delete(`/api/roles/${role.id}`).loginAs(admin).withCsrfToken()
    used.assertBody({ message: 'El rol está asignado a usuarios: quíteselo primero' })
  })

  test('only grants what one has', async ({ client }) => {
    const { user } = await createWithPermissions('zzroles', [
      'roles.view',
      'roles.create',
      'roles.edit',
    ])
    const stronger = await createRole('zz stronger', ['users.delete'])

    const created = await client
      .post('/api/roles')
      .loginAs(user)
      .withCsrfToken()
      .json({ name: 'zz escalate', permissions: ['users.view'] })
    created.assertStatus(403)

    const emptied = await client
      .put(`/api/roles/${stronger.id}`)
      .loginAs(user)
      .withCsrfToken()
      .json({ name: 'zz stronger', permissions: [] })
    emptied.assertStatus(403)
  })
})
