export async function up(pgm) {
  pgm.sql(`
    CREATE TABLE IF NOT EXISTS users (
      id BIGSERIAL PRIMARY KEY,
      email VARCHAR(255),
      password_hash TEXT,
      display_name VARCHAR(100),
      email_verified BOOLEAN NOT NULL DEFAULT FALSE,
      email_verification_token_hash CHAR(64),
      email_verification_expires_at TIMESTAMPTZ,
      password_reset_token_hash CHAR(64),
      password_reset_expires_at TIMESTAMPTZ,
      account_status VARCHAR(32) NOT NULL DEFAULT 'active',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_login_at TIMESTAMPTZ
    );

    ALTER TABLE users ADD COLUMN IF NOT EXISTS email VARCHAR(255);
    ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS display_name VARCHAR(100);
    ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verification_token_hash CHAR(64);
    ALTER TABLE users ADD COLUMN IF NOT EXISTS email_verification_expires_at TIMESTAMPTZ;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS password_reset_token_hash CHAR(64);
    ALTER TABLE users ADD COLUMN IF NOT EXISTS password_reset_expires_at TIMESTAMPTZ;
    ALTER TABLE users ADD COLUMN IF NOT EXISTS account_status VARCHAR(32) NOT NULL DEFAULT 'active';
    ALTER TABLE users ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE users ADD COLUMN IF NOT EXISTS last_login_at TIMESTAMPTZ;
    UPDATE users
    SET email_verified = TRUE
    WHERE email_verified IS NULL OR email_verified = FALSE;
    CREATE UNIQUE INDEX IF NOT EXISTS ix_users_email ON users(email);

    CREATE TABLE IF NOT EXISTS sessions (
      id BIGSERIAL PRIMARY KEY,
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      token_hash CHAR(64) NOT NULL,
      ip_address VARCHAR(45),
      user_agent TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      expires_at TIMESTAMPTZ NOT NULL,
      revoked_at TIMESTAMPTZ
    );
    ALTER TABLE sessions ADD COLUMN IF NOT EXISTS user_id BIGINT;
    ALTER TABLE sessions ADD COLUMN IF NOT EXISTS token_hash CHAR(64);
    ALTER TABLE sessions ADD COLUMN IF NOT EXISTS ip_address VARCHAR(45);
    ALTER TABLE sessions ADD COLUMN IF NOT EXISTS user_agent TEXT;
    ALTER TABLE sessions ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE sessions ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ;
    ALTER TABLE sessions ADD COLUMN IF NOT EXISTS revoked_at TIMESTAMPTZ;
    CREATE UNIQUE INDEX IF NOT EXISTS ix_sessions_token_hash ON sessions(token_hash);
    CREATE INDEX IF NOT EXISTS ix_sessions_user_id ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS login_history (
      id BIGSERIAL PRIMARY KEY,
      email VARCHAR(255) NOT NULL,
      success BOOLEAN NOT NULL,
      ip_address VARCHAR(45),
      user_agent TEXT,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS ix_login_history_email ON login_history(email);

    CREATE TABLE IF NOT EXISTS tickets (
      id BIGSERIAL PRIMARY KEY,
      user_id BIGINT,
      status VARCHAR(32) NOT NULL DEFAULT 'draft',
      selections JSONB NOT NULL DEFAULT '[]'::jsonb,
      combined_probability NUMERIC(5,2),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    ALTER TABLE tickets ADD COLUMN IF NOT EXISTS user_id BIGINT;
    ALTER TABLE tickets ADD COLUMN IF NOT EXISTS status VARCHAR(32) NOT NULL DEFAULT 'draft';
    ALTER TABLE tickets ADD COLUMN IF NOT EXISTS selections JSONB NOT NULL DEFAULT '[]'::jsonb;
    ALTER TABLE tickets ADD COLUMN IF NOT EXISTS combined_probability NUMERIC(5,2);
    ALTER TABLE tickets ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE tickets ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    CREATE INDEX IF NOT EXISTS ix_tickets_user_id ON tickets(user_id);
  `);
}

export async function down(pgm) {
  throw new Error(
    'This data-preserving migration intentionally has no destructive down operation.'
  );
}
