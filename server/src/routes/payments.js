import { randomUUID } from 'node:crypto';
import { Router } from 'express';
import { pool, query } from '../db.js';
import { requireVerifiedAuth } from '../middleware/auth.js';
import {
  getPredictionPriceKobo,
  initializePaystackTransaction,
  verifyPaystackTransaction,
} from '../services/paymentService.js';

const router = Router();

router.get('/credits', requireVerifiedAuth, async (req, res) => {
  try {
    const priceKobo = getPredictionPriceKobo();
    const result = await query(
      `SELECT COUNT(*)::INTEGER AS available
       FROM prediction_payments
       WHERE user_id = $1 AND status = 'paid' AND consumed_at IS NULL`,
      [req.user.id]
    );
    res.json({
      availableCredits: result.rows[0].available,
      priceNgn: priceKobo / 100,
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message || 'Could not load payment details' });
  }
});

router.post('/initialize', requireVerifiedAuth, async (req, res) => {
  const reference = `cloudsport_${randomUUID()}`;
  let paymentCreated = false;

  try {
    const amountKobo = getPredictionPriceKobo();
    if (!process.env.APP_BASE_URL) {
      throw Object.assign(new Error('APP_BASE_URL is required for Paystack checkout'), { status: 503 });
    }
    const callbackUrl = new URL(process.env.APP_BASE_URL);
    callbackUrl.searchParams.set('payment', 'return');
    callbackUrl.hash = '';

    await query(
      `INSERT INTO prediction_payments (user_id, reference, amount_kobo)
       VALUES ($1, $2, $3)`,
      [req.user.id, reference, amountKobo]
    );
    paymentCreated = true;

    const checkout = await initializePaystackTransaction({
      email: req.user.email,
      reference,
      amountKobo,
      callbackUrl: callbackUrl.toString(),
    });
    res.json({
      reference,
      authorizationUrl: checkout.authorizationUrl,
      priceNgn: amountKobo / 100,
    });
  } catch (err) {
    if (paymentCreated) {
      try {
        await query(
          `UPDATE prediction_payments
           SET status = 'failed'
           WHERE reference = $1 AND status = 'pending'`,
          [reference]
        );
      } catch {
        return res.status(500).json({ error: 'Could not record payment initialization failure' });
      }
    }
    res.status(err.status || 502).json({ error: err.message || 'Could not initialize payment' });
  }
});

router.post('/verify', requireVerifiedAuth, async (req, res) => {
  const { reference } = req.body || {};
  if (typeof reference !== 'string' || reference.length < 1 || reference.length > 128) {
    return res.status(400).json({ error: 'A valid payment reference is required' });
  }

  let client;
  let inTransaction = false;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    inTransaction = true;

    const result = await client.query(
      `SELECT id, reference, amount_kobo, status
       FROM prediction_payments
       WHERE user_id = $1 AND reference = $2
       FOR UPDATE`,
      [req.user.id, reference]
    );
    if (!result.rowCount) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(404).json({ error: 'Payment reference not found' });
    }

    const payment = result.rows[0];
    if (payment.status === 'failed') {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(409).json({ error: 'Payment could not be verified' });
    }

    const transaction = await verifyPaystackTransaction(reference);
    if (transaction.status !== 'success') {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(409).json({ error: 'Paystack has not confirmed this payment' });
    }

    const paymentMatches =
      transaction.reference === payment.reference &&
      Number(transaction.amount) === Number(payment.amount_kobo) &&
      transaction.currency === 'NGN' &&
      transaction.customer?.email?.trim().toLowerCase() === req.user.email.toLowerCase();
    if (!paymentMatches) {
      if (payment.status === 'pending') {
        await client.query(
          `UPDATE prediction_payments SET status = 'failed'
           WHERE id = $1 AND status = 'pending'`,
          [payment.id]
        );
      }
      await client.query('COMMIT');
      inTransaction = false;
      return res.status(400).json({ error: 'Paystack payment details did not match' });
    }

    if (payment.status === 'pending') {
      await client.query(
        `UPDATE prediction_payments
         SET status = 'paid', paid_amount_kobo = $1, verified_at = NOW()
         WHERE id = $2 AND status = 'pending'`,
        [transaction.amount, payment.id]
      );
    }
    await client.query('COMMIT');
    inTransaction = false;

    const credits = await query(
      `SELECT COUNT(*)::INTEGER AS available
       FROM prediction_payments
       WHERE user_id = $1 AND status = 'paid' AND consumed_at IS NULL`,
      [req.user.id]
    );
    res.json({
      status: 'paid',
      availableCredits: credits.rows[0].available,
      priceNgn: getPredictionPriceKobo() / 100,
    });
  } catch (err) {
    if (inTransaction) await client.query('ROLLBACK');
    res.status(err.status || 502).json({ error: err.message || 'Could not verify payment' });
  } finally {
    client?.release();
  }
});

export default router;
