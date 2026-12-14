import env from '#start/env'
import { defineConfig } from '@adonisjs/lucid'

export default defineConfig({
  connection: 'postgres',
  connections: {
    postgres: {
      client: 'pg',
      connection: {
        host: env.get('DB_HOST'),
        port: env.get('DB_PORT'),
        user: env.get('DB_USER'),
        password: env.get('DB_PASSWORD'),
        database: env.get('DB_DATABASE'),
      },
      // The database works in the same time zone as the application: dates are compared alike
      pool: {
        afterCreate(connection: any, done: (error: Error | null) => void) {
          connection.query("SELECT set_config('TimeZone', $1, false)", [env.get('TZ')], done)
        },
      },
      migrations: {
        naturalSort: true,
        paths: ['database/migrations'],
      },
      // The columns are declared by hand in each model
      schemaGeneration: { enabled: false },
    },
  },
})
