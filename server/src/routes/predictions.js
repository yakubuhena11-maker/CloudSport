import { Router } from 'express';
import { getMatchContext } from '../services/dataProvider.js';
import { predictMatchResult } from '../services/aiEngine.js';
import { requireVerifiedAuth } from '../middleware/auth.js';
import { pool } from '../db.js';

const router = Router();

// POST /api/predictions  { fixture: {...} }
// fixture must include fixtureId, homeTeam:{id,name}, awayTeam:{id,name}, league, date
router.post('/', requireVerifiedAuth, async (req, res) => {
  if (!req.body?.fixture?.homeTeam?.id || !req.body?.fixture?.awayTeam?.id) {
    return res.status(400).json({ error: 'fixture with homeTeam.id and awayTeam.id is required' });
  }

  let client;
  let inTransaction = false;
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    inTransaction = true;
    const credit = await client.query(
      `SELECT id
       FROM prediction_payments
       WHERE user_id = $1 AND status = 'paid' AND consumed_at IS NULL
       ORDER BY verified_at, id
       LIMIT 1
       FOR UPDATE`,
      [req.user.id]
    );
    if (!credit.rowCount) {
      await client.query('ROLLBACK');
      inTransaction = false;
      return res.status(402).json({
        error: 'A verified prediction payment is required',
        code: 'PREDICTION_CREDIT_REQUIRED',
      });
    }

    const { fixture } = req.body;
    const { homeForm, awayForm, headToHead } = await getMatchContext({
      homeTeamId: fixture.homeTeam.id,
      awayTeamId: fixture.awayTeam.id,
    });

    const prediction = await predictMatchResult({ fixture, homeForm, awayForm, headToHead });
    const consumed = await client.query(
      `UPDATE prediction_payments SET consumed_at = NOW()
       WHERE id = $1 AND consumed_at IS NULL`,
      [credit.rows[0].id]
    );
    if (!consumed.rowCount) throw new Error('Prediction credit was already consumed');
    await client.query('COMMIT');
    inTransaction = false;
    res.json({ fixture, prediction });
  } catch (err) {
    if (inTransaction) await client.query('ROLLBACK');
    res.status(502).json({ error: 'Could not generate prediction', detail: err.message });
  } finally {
    client?.release();
  }
});

export default router;