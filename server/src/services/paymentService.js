const PAYSTACK_API = 'https://api.paystack.co';

function configurationError(message) {
  return Object.assign(new Error(message), { status: 503 });
}

export function getPredictionPriceKobo() {
  const value = process.env.PREDICTION_PRICE_NGN || '';
  const match = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.exec(value);
  if (!match) {
    throw configurationError('PREDICTION_PRICE_NGN must be a positive NGN amount');
  }

  const fractionalKobo = (match[2] || '').padEnd(2, '0');
  const amountKobo = BigInt(match[1]) * 100n + BigInt(fractionalKobo || '0');
  if (amountKobo <= 0n || amountKobo > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw configurationError('PREDICTION_PRICE_NGN must be a positive NGN amount');
  }
  return Number(amountKobo);
}

function getTestSecretKey() {
  const secretKey = process.env.PAYSTACK_SECRET_KEY;
  if (!secretKey?.startsWith('sk_test_')) {
    throw configurationError('PAYSTACK_SECRET_KEY must be a Paystack TEST secret key');
  }
  return secretKey;
}

async function paystackRequest(path, options = {}) {
  const response = await fetch(`${PAYSTACK_API}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${getTestSecretKey()}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
    signal: AbortSignal.timeout(10000),
  });
  const payload = await response.json();
  if (!response.ok || payload.status !== true) {
    throw Object.assign(new Error('Paystack payment request failed'), { status: 502 });
  }
  return payload.data;
}

export async function initializePaystackTransaction({ email, reference, amountKobo, callbackUrl }) {
  const data = await paystackRequest('/transaction/initialize', {
    method: 'POST',
    body: JSON.stringify({
      email,
      reference,
      amount: amountKobo,
      currency: 'NGN',
      callback_url: callbackUrl,
    }),
  });

  let authorizationUrl;
  try {
    authorizationUrl = new URL(data.authorization_url);
  } catch {
    throw Object.assign(new Error('Paystack returned an invalid checkout URL'), { status: 502 });
  }
  if (
    data.reference !== reference ||
    authorizationUrl.origin !== 'https://checkout.paystack.com'
  ) {
    throw Object.assign(new Error('Paystack returned invalid checkout details'), { status: 502 });
  }
  return { authorizationUrl: authorizationUrl.toString() };
}

export function verifyPaystackTransaction(reference) {
  return paystackRequest(`/transaction/verify/${encodeURIComponent(reference)}`);
}
