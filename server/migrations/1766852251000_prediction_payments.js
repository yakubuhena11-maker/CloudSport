export async function up(pgm) {
  pgm.sql(`
    CREATE TABLE IF NOT EXISTS prediction_payments (
      id BIGSERIAL PRIMARY KEY,
      user_id BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      reference VARCHAR(128) NOT NULL UNIQUE,
      amount_kobo BIGINT NOT NULL CHECK (amount_kobo > 0),
      paid_amount_kobo BIGINT,
      currency VARCHAR(3) NOT NULL DEFAULT 'NGN' CHECK (currency = 'NGN'),
      status VARCHAR(16) NOT NULL DEFAULT 'pending'
        CHECK (status IN ('pending', 'paid', 'failed')),
      verified_at TIMESTAMPTZ,
      consumed_at TIMESTAMPTZ,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS ix_prediction_payments_available
      ON prediction_payments(user_id, status, consumed_at, verified_at);
  `);
}

export async function down(pgm) {
  throw new Error(
    'This data-preserving migration intentionally has no destructive down operation.'
  );
}
