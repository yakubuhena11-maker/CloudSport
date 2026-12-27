export async function up(pgm) {
  pgm.createTable('users', {
    id: 'bigserial',
    email: { type: 'varchar(255)', notNull: true, unique: true },
    password_hash: { type: 'text', notNull: true },
    display_name: { type: 'varchar(100)' },
    email_verified: { type: 'boolean', notNull: true, default: false },
    email_verification_token_hash: { type: 'char(64)' },
    email_verification_expires_at: { type: 'timestamptz' },
    password_reset_token_hash: { type: 'char(64)' },
    password_reset_expires_at: { type: 'timestamptz' },
    account_status: { type: 'varchar(32)', notNull: true, default: 'active' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('NOW()') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('NOW()') },
    last_login_at: { type: 'timestamptz' },
  });

  pgm.createTable('sessions', {
    id: 'bigserial',
    user_id: {
      type: 'bigint',
      notNull: true,
      references: 'users',
      onDelete: 'CASCADE',
    },
    token_hash: { type: 'char(64)', notNull: true, unique: true },
    ip_address: { type: 'varchar(45)' },
    user_agent: { type: 'text' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('NOW()') },
    expires_at: { type: 'timestamptz', notNull: true },
    revoked_at: { type: 'timestamptz' },
  });

  pgm.createTable('login_history', {
    id: 'bigserial',
    email: { type: 'varchar(255)', notNull: true },
    success: { type: 'boolean', notNull: true },
    ip_address: { type: 'varchar(45)' },
    user_agent: { type: 'text' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('NOW()') },
  });

  pgm.createTable('tickets', {
    id: 'bigserial',
    user_id: {
      type: 'bigint',
      notNull: true,
      references: 'users',
      onDelete: 'CASCADE',
    },
    status: { type: 'varchar(32)', notNull: true, default: 'draft' },
    selections: { type: 'jsonb', notNull: true, default: '[]' },
    combined_probability: { type: 'numeric(5,2)' },
    created_at: { type: 'timestamptz', notNull: true, default: pgm.func('NOW()') },
    updated_at: { type: 'timestamptz', notNull: true, default: pgm.func('NOW()') },
  });

  pgm.createIndex('sessions', 'user_id');
  pgm.createIndex('login_history', 'email');
  pgm.createIndex('tickets', 'user_id');
}

export async function down(pgm) {
  pgm.dropTable('tickets');
  pgm.dropTable('login_history');
  pgm.dropTable('sessions');
  pgm.dropTable('users');
}
