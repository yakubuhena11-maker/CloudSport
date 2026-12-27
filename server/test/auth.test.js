import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/index.js';
import { pool } from '../src/db.js';
import { hashPassword, verifyPassword } from '../src/services/userService.js';
import { predictMatchResult } from '../src/services/aiEngine.js';

const testEmail = 'account-flow@example.com';

before(async () => {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required for account integration tests');
  }
  await pool.query(
    'TRUNCATE TABLE login_history, sessions, tickets, users RESTART IDENTITY CASCADE'
  );
});

after(async () => {
  await pool.end();
});

test('health endpoint responds successfully', async () => {
  const response = await request(app).get('/health');
  assert.equal(response.status, 200);
  assert.equal(response.body.status, 'ok');
});

test('passwords are hashed and verify correctly', async () => {
  const hash = await hashPassword('StrongPassword123');
  assert.notEqual(hash, 'StrongPassword123');
  assert.equal(await verifyPassword('StrongPassword123', hash), true);
  assert.equal(await verifyPassword('WrongPassword123', hash), false);
});

test('registration rejects weak passwords', async () => {
  const response = await request(app)
    .post('/api/auth/register')
    .send({ email: 'weak@example.com', password: 'weak' });
  assert.equal(response.status, 400);
  assert.match(response.body.error, /12 characters/);
});

test('registration, email verification, login, protected routes and logout work', async () => {
  const register = await request(app)
    .post('/api/auth/register')
    .send({ email: testEmail, password: 'StrongPassword123', displayName: 'Test User' });
  assert.equal(register.status, 201);
  assert.equal(register.body.user.email, testEmail);
  assert.ok(register.body.verificationToken);

  const unverifiedLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: testEmail, password: 'StrongPassword123' });
  assert.equal(unverifiedLogin.status, 403);

  const verify = await request(app)
    .post('/api/auth/verify-email')
    .send({ token: register.body.verificationToken });
  assert.equal(verify.status, 200);
  assert.equal(verify.body.user.email_verified, true);

  const login = await request(app)
    .post('/api/auth/login')
    .send({ email: testEmail, password: 'StrongPassword123' });
  assert.equal(login.status, 200);
  assert.ok(login.body.token);

  const me = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${login.body.token}`);
  assert.equal(me.status, 200);
  assert.equal(me.body.user.email, testEmail);

  const protectedTicket = await request(app)
    .get('/api/tickets')
    .set('Authorization', `Bearer ${login.body.token}`);
  assert.equal(protectedTicket.status, 200);

  const logout = await request(app)
    .post('/api/auth/logout')
    .set('Authorization', `Bearer ${login.body.token}`);
  assert.equal(logout.status, 204);

  const revokedMe = await request(app)
    .get('/api/auth/me')
    .set('Authorization', `Bearer ${login.body.token}`);
  assert.equal(revokedMe.status, 401);
});

test('password reset and change password work', async () => {
  const loginBeforeReset = await request(app)
    .post('/api/auth/login')
    .send({ email: testEmail, password: 'StrongPassword123' });
  assert.equal(loginBeforeReset.status, 200);

  const resetRequest = await request(app)
    .post('/api/auth/password-reset/request')
    .send({ email: testEmail });
  assert.equal(resetRequest.status, 200);
  assert.ok(resetRequest.body.resetToken);

  const resetConfirm = await request(app)
    .post('/api/auth/password-reset/confirm')
    .send({ token: resetRequest.body.resetToken, password: 'ResetPassword456' });
  assert.equal(resetConfirm.status, 204);

  const oldLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: testEmail, password: 'StrongPassword123' });
  assert.equal(oldLogin.status, 401);

  const loginAfterReset = await request(app)
    .post('/api/auth/login')
    .send({ email: testEmail, password: 'ResetPassword456' });
  assert.equal(loginAfterReset.status, 200);

  const change = await request(app)
    .post('/api/auth/change-password')
    .set('Authorization', `Bearer ${loginAfterReset.body.token}`)
    .send({ currentPassword: 'ResetPassword456', newPassword: 'ChangedPassword789' });
  assert.equal(change.status, 204);

  const resetLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: testEmail, password: 'ResetPassword456' });
  assert.equal(resetLogin.status, 401);

  const changedLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: testEmail, password: 'ChangedPassword789' });
  assert.equal(changedLogin.status, 200);
});

test('private account and ticket routes require authentication', async () => {
  const account = await request(app).get('/api/auth/me');
  const tickets = await request(app).get('/api/tickets');
  const createTicket = await request(app).post('/api/tickets').send({ selections: [] });
  assert.equal(account.status, 401);
  assert.equal(tickets.status, 401);
  assert.equal(createTicket.status, 401);
});

test('prediction fallback still returns a complete analytical result', async () => {
  const prediction = await predictMatchResult({
    fixture: {
      fixtureId: 1,
      homeTeam: { id: 10, name: 'Home' },
      awayTeam: { id: 20, name: 'Away' },
      league: 'Premier League',
      date: '2026-12-27',
    },
    homeForm: { goalsForAvg: 1.8, goalsAgainstAvg: 1.0 },
    awayForm: { goalsForAvg: 1.0, goalsAgainstAvg: 1.5 },
    headToHead: [],
  });
  assert.equal(prediction.model_version, 'rule-based-fallback-v1');
  assert.equal(
    prediction.probabilities.home_win +
      prediction.probabilities.draw +
      prediction.probabilities.away_win,
    100
  );
  assert.ok(prediction.uncertainty);
});
