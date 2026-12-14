import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    this.schema.raw(`
      CREATE TABLE roles (
        id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        name        varchar(50) NOT NULL,
        description varchar(255),
        is_admin    boolean NOT NULL DEFAULT false,
        created_at  timestamptz NOT NULL DEFAULT now(),
        updated_at  timestamptz NOT NULL DEFAULT now()
      )
    `)
    this.schema.raw('CREATE UNIQUE INDEX uq_roles_name ON roles (lower(name::text))')
    this.schema.raw(`
      CREATE TABLE role_permissions (
        role_id    integer NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
        permission varchar(100) NOT NULL,
        PRIMARY KEY (role_id, permission)
      )
    `)
    this.schema.raw(`
      CREATE TABLE user_roles (
        user_id bigint NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role_id integer NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
        PRIMARY KEY (user_id, role_id)
      )
    `)

    // It can do everything and cannot be edited or deleted
    this.schema.raw(`
      INSERT INTO roles (name, description, is_admin)
      VALUES ('Administrador', 'Acceso total al sistema', true)
    `)

    // Those who already had a password chose it themselves
    this.schema.raw(`
      UPDATE users SET password_changed_at = now()
      WHERE password_hash IS NOT NULL AND password_changed_at IS NULL
    `)
  }

  async down() {
    this.schema.raw('DROP TABLE user_roles, role_permissions, roles')
  }
}
