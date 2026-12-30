import test from 'node:test';
import assert from 'node:assert/strict';
import { sendEmail } from '../src/services/emailService.js';

test('Brevo email service posts through the HTTPS API', async () => {
  const originalFetch = global.fetch;
  const originalKey = process.env.BREVO_API_KEY;
  const originalFrom = process.env.EMAIL_FROM;
  process.env.BREVO_API_KEY = 'test-key';
  process.env.EMAIL_FROM = 'no-reply@example.com';
  process.env.EMAIL_FROM_NAME = 'CloudSport';

  let requestDetails;
  global.fetch = async (url, options) => {
    requestDetails = { url, options };
    return { ok: true, status: 201, text: async () => '' };
  };

  try {
    await sendEmail({
      to: 'person@example.com',
      subject: 'Verify email',
      text: 'Verification link',
    });
    assert.equal(requestDetails.url, 'https://api.brevo.com/v3/smtp/email');
    assert.equal(requestDetails.options.headers['api-key'], 'test-key');
    assert.equal(requestDetails.options.headers['content-type'], 'application/json');
  } finally {
    global.fetch = originalFetch;
    if (originalKey === undefined) delete process.env.BREVO_API_KEY;
    else process.env.BREVO_API_KEY = originalKey;
    if (originalFrom === undefined) delete process.env.EMAIL_FROM;
    else process.env.EMAIL_FROM = originalFrom;
  }
});
