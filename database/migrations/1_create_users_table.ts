import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  async up() {
    // A database that already has the table is left as it is
    const { rows } = await this.db.rawQuery("SELECT to_regclass('users') IS NOT NULL AS found")
    if (rows[0].found) return

    this.schema.raw(`
      CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger LANGUAGE plpgsql AS $$
      BEGIN
        NEW.updated_at = NOW();
        RETURN NEW;
      END;
      $$
    `)

    this.schema.raw(`
      CREATE TABLE users (
        id                    bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        email                 varchar(255) NOT NULL,
        username              varchar(50),
        password_hash         text,
        first_name            varchar(100) NOT NULL,
        last_name             varchar(100) NOT NULL,
        phone                 varchar(30),
        avatar_url            text,
        status                varchar(20) NOT NULL DEFAULT 'pending',
        email_verified_at     timestamptz,
        password_changed_at   timestamptz,
        mfa_enabled           boolean NOT NULL DEFAULT false,
        failed_login_attempts smallint NOT NULL DEFAULT 0,
        locked_until          timestamptz,
        last_login_at         timestamptz,
        last_login_ip         varchar(45),
        created_at            timestamptz NOT NULL DEFAULT now(),
        updated_at            timestamptz NOT NULL DEFAULT now(),
        deleted_at            timestamptz,
        created_by            bigint REFERENCES users(id) ON DELETE SET NULL,
        updated_by            bigint REFERENCES users(id) ON DELETE SET NULL,
        CONSTRAINT users_status_check
          CHECK (status IN ('pending', 'active', 'suspended', 'inactive'))
      )
    `)

    this.schema.raw('CREATE INDEX idx_users_status ON users (status) WHERE deleted_at IS NULL')
    this.schema.raw(`
      CREATE UNIQUE INDEX uq_users_email_active ON users (lower(email::text))
      WHERE deleted_at IS NULL
    `)
    this.schema.raw(`
      CREATE UNIQUE INDEX uq_users_username_active ON users (lower(username::text))
      WHERE username IS NOT NULL AND deleted_at IS NULL
    `)
    this.schema.raw(`
      CREATE TRIGGER trg_users_updated_at BEFORE UPDATE ON users
      FOR EACH ROW EXECUTE FUNCTION set_updated_at()
    `)
  }

  // On purpose it does not drop the table: a rollback must not delete the users
  async down() {}
}
