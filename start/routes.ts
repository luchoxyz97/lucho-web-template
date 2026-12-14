/*
| The application has a single view, served at "/".
| Every other route is an API that returns JSON: add them under "/api".
*/

import { controllers } from '#generated/controllers'
import { middleware } from '#start/kernel'
import router from '@adonisjs/core/services/router'

router.get('/', [controllers.Home, 'index'])

router.post('/api/session', [controllers.Session, 'store'])
router
  .delete('/api/session', [controllers.Session, 'destroy'])
  .use(middleware.auth({ allowPendingPassword: true }))

router
  .put('/api/account/password', [controllers.Account, 'password'])
  .use(middleware.auth({ allowPendingPassword: true }))

// Each route asks for a permission of app/services/permissions.ts
router
  .group(() => {
    const { can } = middleware
    const id = router.matchers.number()

    router.get('users', [controllers.Users, 'index']).use(can('users.view'))
    router.get('users/roles', [controllers.Users, 'roles']).use(can('users.view'))
    router.get('users/:id', [controllers.Users, 'show']).where('id', id).use(can('users.view'))
    router.post('users', [controllers.Users, 'store']).use(can('users.create'))
    router.put('users/:id', [controllers.Users, 'update']).where('id', id).use(can('users.edit'))
    router
      .put('users/:id/password', [controllers.Users, 'password'])
      .where('id', id)
      .use(can('users.edit'))
    router
      .post('users/:id/unlock', [controllers.Users, 'unlock'])
      .where('id', id)
      .use(can('users.edit'))
    router
      .delete('users/:id', [controllers.Users, 'destroy'])
      .where('id', id)
      .use(can('users.delete'))

    router.get('roles', [controllers.Roles, 'index']).use(can('roles.view'))
    router.get('roles/catalog', [controllers.Roles, 'catalog']).use(can('roles.view'))
    router.get('roles/:id', [controllers.Roles, 'show']).where('id', id).use(can('roles.view'))
    router.post('roles', [controllers.Roles, 'store']).use(can('roles.create'))
    router.put('roles/:id', [controllers.Roles, 'update']).where('id', id).use(can('roles.edit'))
    router
      .delete('roles/:id', [controllers.Roles, 'destroy'])
      .where('id', id)
      .use(can('roles.delete'))
  })
  .prefix('/api')
  .use(middleware.auth())
