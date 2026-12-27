import test from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/index.js';
import { hashPassword, verifyPassword } from '../src/services/userService.js';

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
    .send({ email: 'person@example.com', password: 'weak' });
  assert.equal(response.status, 400);
  assert.match(response.body.error, /12 characters/);
});

test('private ticket routes require authentication', async () => {
  const response = await request(app).get('/api/tickets');
  assert.equal(response.status, 401);
});
