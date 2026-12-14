/*
| The application has a single view, served at "/".
| Every other route is an API that returns JSON: add them under "/api".
*/

import { controllers } from '#generated/controllers'
import router from '@adonisjs/core/services/router'

router.get('/', [controllers.Home, 'index'])
