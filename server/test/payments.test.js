import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/index.js';
import { pool } from '../src/db.js';
import {
  authenticateUser,
  registerUser,
  verifyEmail,
} from '../src/services/userService.js';

const testEmail = 'prediction-payments@example.com';
const originalEnvironment = {};
const originalFetch = global.fetch;
let token;
let nextVerificationOverrides = {};
let nextSportsFailure = false;
let sportsRequestCount = 0;
let initializeRequestCount = 0;

function jsonResponse(data, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    statusText: status === 200 ? 'OK' : 'Service Unavailable',
    json: async () => data,
  };
}

before(async () => {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is required for payment integration tests');
  }
  for (const key of ['PAYSTACK_SECRET_KEY', 'PREDICTION_PRICE_NGN', 'APP_BASE_URL']) {
    originalEnvironment[key] = process.env[key];
  }
  await pool.query(
    'TRUNCATE TABLE prediction_payments, login_history, sessions, tickets, users RESTART IDENTITY CASCADE'
  );
  const registration = await registerUser({
    email: testEmail,
    password: 'StrongPassword123',
    displayName: 'Payment Test',
  });
  await verifyEmail(registration.verificationToken);
  const login = await authenticateUser({ email: testEmail, password: 'StrongPassword123' });
  token = login.token;

  process.env.PAYSTACK_SECRET_KEY = 'sk_test_local_integration_key';
  process.env.PREDICTION_PRICE_NGN = '500';
  process.env.APP_BASE_URL = 'https://cloudsport.test';
  global.fetch = async (input, options = {}) => {
    const url = new URL(input);
    if (url.pathname === '/transaction/initialize') {
      assert.match(options.headers.Authorization, /^Bearer sk_test_/);
      initializeRequestCount += 1;
      const body = JSON.parse(options.body);
      return jsonResponse({
        status: true,
        data: {
          reference: body.reference,
          authorization_url: 'https://checkout.paystack.com/test-checkout',
        },
      });
    }
    if (url.pathname.startsWith('/transaction/verify/')) {
      assert.match(options.headers.Authorization, /^Bearer sk_test_/);
      const reference = decodeURIComponent(url.pathname.split('/').at(-1));
      const transaction = {
        status: 'success',
        amount: 50000,
        currency: 'NGN',
        customer: { email: testEmail },
        ...nextVerificationOverrides,
        reference,
      };
      nextVerificationOverrides = {};
      return jsonResponse({ status: true, data: transaction });
    }

    sportsRequestCount += 1;
    if (nextSportsFailure) {
      nextSportsFailure = false;
      return jsonResponse({}, 503);
    }
    await new Promise((resolve) => setTimeout(resolve, 30));
    return jsonResponse({ response: [] });
  };
});

after(async () => {
  global.fetch = originalFetch;
  for (const [key, value] of Object.entries(originalEnvironment)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  await pool.end();
});

test('Paystack payments grant one retryable prediction credit each', async () => {
  const auth = { Authorization: `Bearer ${token}` };
  const anonymousInitialize = await request(app).post('/api/payments/initialize').send({});
  assert.equal(anonymousInitialize.status, 401);

  const initialCredits = await request(app).get('/api/payments/credits').set(auth);
  assert.equal(initialCredits.status, 200);
  assert.equal(initialCredits.body.availableCredits, 0);
  assert.equal(initialCredits.body.priceNgn, 500);

  const fixture = {
    fixtureId: 123,
    homeTeam: { id: 10, name: 'Home' },
    awayTeam: { id: 20, name: 'Away' },
    league: 'Premier League',
    date: '2026-12-27',
  };
  const noCredit = await request(app)
    .post('/api/predictions')
    .set(auth)
    .send({ fixture });
  assert.equal(noCredit.status, 402);
  assert.equal(sportsRequestCount, 0);

  process.env.PAYSTACK_SECRET_KEY = 'sk_live_not-allowed';
  const liveKeyAttempt = await request(app).post('/api/payments/initialize').set(auth).send({});
  assert.equal(liveKeyAttempt.status, 503);
  const callsBeforeTestKey = initializeRequestCount;
  process.env.PAYSTACK_SECRET_KEY = 'sk_test_local_integration_key';

  async function createVerifiedPayment() {
    const initialized = await request(app)
      .post('/api/payments/initialize')
      .set(auth)
      .send({});
    assert.equal(initialized.status, 200);
    assert.match(initialized.body.authorizationUrl, /^https:\/\/checkout\.paystack\.com\//);

    const paymentRecord = await pool.query(
      'SELECT amount_kobo FROM prediction_payments WHERE reference = $1',
      [initialized.body.reference]
    );
    assert.equal(Number(paymentRecord.rows[0].amount_kobo), 50000);

    const verified = await request(app)
      .post('/api/payments/verify')
      .set(auth)
      .send({ reference: initialized.body.reference });
    return { initialized, verified };
  }

  const firstPayment = await createVerifiedPayment();
  assert.equal(firstPayment.verified.status, 200);
  assert.equal(firstPayment.verified.body.availableCredits, 1);
  assert.equal(initializeRequestCount, callsBeforeTestKey + 1);

  const repeatedVerification = await request(app)
    .post('/api/payments/verify')
    .set(auth)
    .send({ reference: firstPayment.initialized.body.reference });
  assert.equal(repeatedVerification.status, 200);
  assert.equal(repeatedVerification.body.availableCredits, 1);

  nextSportsFailure = true;
  const failedGeneration = await request(app)
    .post('/api/predictions')
    .set(auth)
    .send({ fixture });
  assert.equal(failedGeneration.status, 502);
  let credits = await request(app).get('/api/payments/credits').set(auth);
  assert.equal(credits.body.availableCredits, 1);

  const retry = await request(app)
    .post('/api/predictions')
    .set(auth)
    .send({ fixture });
  assert.equal(retry.status, 200);
  credits = await request(app).get('/api/payments/credits').set(auth);
  assert.equal(credits.body.availableCredits, 0);

  const reusedCredit = await request(app)
    .post('/api/predictions')
    .set(auth)
    .send({ fixture });
  assert.equal(reusedCredit.status, 402);

  const mismatchedPayment = await request(app)
    .post('/api/payments/initialize')
    .set(auth)
    .send({});
  assert.equal(mismatchedPayment.status, 200);
  nextVerificationOverrides = { amount: 49999 };
  const mismatchResult = await request(app)
    .post('/api/payments/verify')
    .set(auth)
    .send({ reference: mismatchedPayment.body.reference });
  assert.equal(mismatchResult.status, 400);
  credits = await request(app).get('/api/payments/credits').set(auth);
  assert.equal(credits.body.availableCredits, 0);

  const concurrentPayment = await createVerifiedPayment();
  assert.equal(concurrentPayment.verified.body.availableCredits, 1);
  const concurrentPredictions = await Promise.all([
    request(app).post('/api/predictions').set(auth).send({ fixture }),
    request(app).post('/api/predictions').set(auth).send({ fixture }),
  ]);
  assert.deepEqual(
    concurrentPredictions.map((response) => response.status).sort(),
    [200, 402]
  );
  credits = await request(app).get('/api/payments/credits').set(auth);
  assert.equal(credits.body.availableCredits, 0);
});
