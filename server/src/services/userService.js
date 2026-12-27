import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../db.js';

const JWT_SECRET = () => process.env.JWT_SECRET || 'development-only-secret-change-me';
const TOKEN_TTL = process.env.JWT_EXPIRES_IN || '7d';

export function hashPassword(password) {
  return bcrypt.hash(password, 12);
}

export function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

function randomToken() {
  return crypto.randomBytes(32).toString('hex');
}

function passwordError(password) {
  if (typeof password !== 'string' || password.length < 12) {
    return 'Password must be at least 12 characters';
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password) ||
      !/[0-9]/.test(password)) {
    return 'Password must contain uppercase, lowercase, and numeric characters';
  }
  return null;
}

export async function registerUser({ email, password, displayName }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
    throw Object.assign(new Error('A valid email address is required'), { status: 400 });
  }
  const validationError = passwordError(password);
  if (validationError) throw Object.assign(new Error(validationError), { status: 400 });

  const existing = await query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
  if (existing.rowCount) throw Object.assign(new Error('Email is already registered'), { status: 409 });

  const passwordHash = await hashPassword(password);
  const verificationToken = randomToken();
  const verificationHash = crypto.createHash('sha256').update(verificationToken).digest('hex');
  const created = await query(
    `INSERT INTO users (email, password_hash, display_name, email_verification_token_hash,
                        email_verification_expires_at)
     VALUES ($1, $2, $3, $4, NOW() + INTERVAL '24 hours')
     RETURNING id, email, display_name, email_verified, account_status, created_at`,
    [normalizedEmail, passwordHash, displayName || null, verificationHash]
  );

  return { user: created.rows[0], verificationToken };
}

export async function authenticateUser({ email, password, ipAddress, userAgent }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const found = await query(
    'SELECT * FROM users WHERE email = $1',
    [normalizedEmail]
  );
  if (!found.rowCount || !(await verifyPassword(password, found.rows[0].password_hash))) {
    await recordLoginHistory(normalizedEmail, false, ipAddress, userAgent);
    throw Object.assign(new Error('Invalid email or password'), { status: 401 });
  }

  const user = found.rows[0];
  if (user.account_status !== 'active') {
    throw Object.assign(new Error('Account is not active'), { status: 403 });
  }
  if (!user.email_verified) {
    throw Object.assign(new Error('Email verification is required'), { status: 403 });
  }

  await recordLoginHistory(normalizedEmail, true, ipAddress, userAgent);
  const sessionToken = randomToken();
  const sessionHash = crypto.createHash('sha256').update(sessionToken).digest('hex');
  await query(
    `INSERT INTO sessions (user_id, token_hash, ip_address, user_agent, expires_at)
     VALUES ($1, $2, $3, $4, NOW() + INTERVAL '7 days')`,
    [user.id, sessionHash, ipAddress || null, userAgent || null]
  );

  await query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [user.id]);
  const token = jwt.sign(
    { sub: String(user.id), sid: sessionHash },
    JWT_SECRET(),
    { expiresIn: TOKEN_TTL }
  );
  return { token, user: publicUser(user) };
}

export async function getUserById(id) {
  const found = await query(
    'SELECT id, email, display_name, email_verified, account_status, created_at, last_login_at FROM users WHERE id = $1',
    [id]
  );
  return found.rowCount ? found.rows[0] : null;
}

export async function verifyEmail(token) {
  const tokenHash = crypto.createHash('sha256').update(String(token)).digest('hex');
  const found = await query(
    `UPDATE users
     SET email_verified = TRUE,
         email_verification_token_hash = NULL,
         email_verification_expires_at = NULL
     WHERE email_verification_token_hash = $1
       AND email_verification_expires_at > NOW()
     RETURNING id, email, display_name, email_verified, account_status, created_at, last_login_at`
  , [tokenHash]);
  if (!found.rowCount) throw Object.assign(new Error('Verification link is invalid or expired'), { status: 400 });
  return found.rows[0];
}

export async function requestPasswordReset(email) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const found = await query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
  if (!found.rowCount) return { resetToken: null };

  const token = randomToken();
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  await query(
    `UPDATE users
     SET password_reset_token_hash = $1,
         password_reset_expires_at = NOW() + INTERVAL '1 hour'
     WHERE id = $2`,
    [tokenHash, found.rows[0].id]
  );
  return { resetToken: token };
}

export async function resetPassword(token, password) {
  const validationError = passwordError(password);
  if (validationError) throw Object.assign(new Error(validationError), { status: 400 });
  const tokenHash = crypto.createHash('sha256').update(String(token)).digest('hex');
  const found = await query(
    'SELECT id FROM users WHERE password_reset_token_hash = $1 AND password_reset_expires_at > NOW()',
    [tokenHash]
  );
  if (!found.rowCount) throw Object.assign(new Error('Reset link is invalid or expired'), { status: 400 });

  const passwordHash = await hashPassword(password);
  await query(
    `UPDATE users
     SET password_hash = $1,
         password_reset_token_hash = NULL,
         password_reset_expires_at = NULL
     WHERE id = $2`,
    [passwordHash, found.rows[0].id]
  );
  await revokeAllSessions(found.rows[0].id);
}

export async function changePassword(userId, currentPassword, newPassword) {
  const validationError = passwordError(newPassword);
  if (validationError) throw Object.assign(new Error(validationError), { status: 400 });
  const found = await query('SELECT password_hash FROM users WHERE id = $1', [userId]);
  if (!found.rowCount) throw Object.assign(new Error('User not found'), { status: 404 });
  if (!(await verifyPassword(currentPassword, found.rows[0].password_hash))) {
    throw Object.assign(new Error('Current password is incorrect'), { status: 400 });
  }

  const passwordHash = await hashPassword(newPassword);
  await query(
    'UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2',
    [passwordHash, userId]
  );
}

async function recordLoginHistory(email, success, ipAddress, userAgent) {
  await query(
    `INSERT INTO login_history (email, success, ip_address, user_agent)
     VALUES ($1, $2, $3, $4)`,
    [email, success, ipAddress || null, userAgent || null]
  ).catch(() => {});
}

export async function revokeSession(token) {
  try {
    const decoded = jwt.verify(token, JWT_SECRET());
    await query('UPDATE sessions SET revoked_at = NOW() WHERE token_hash = $1', [decoded.sid]);
  } catch {
    return;
  }
}

export async function revokeAllSessions(userId) {
  await query('UPDATE sessions SET revoked_at = NOW() WHERE user_id = $1', [userId]);
}

export async function authenticateToken(token) {
  const decoded = jwt.verify(token, JWT_SECRET());
  const session = await query(
    `SELECT 1 FROM sessions
     WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > NOW()`,
    [decoded.sid]
  );
  if (!session.rowCount) throw Object.assign(new Error('Session is invalid'), { status: 401 });
  return getUserById(decoded.sub);
}

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    display_name: user.display_name,
    email_verified: user.email_verified,
    account_status: user.account_status,
    created_at: user.created_at,
  };
}
