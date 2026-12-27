import { Router } from 'express';
import {
  registerUser,
  authenticateUser,
  verifyEmail,
  requestPasswordReset,
  resetPassword,
  changePassword,
  revokeSession,
  revokeAllSessions,
  getUserById,
} from '../services/userService.js';
import { requireAuth, bearerToken } from '../middleware/auth.js';
import { sendEmail } from '../services/emailService.js';

const router = Router();

router.post('/register', async (req, res) => {
  try {
    const result = await registerUser(req.body);
    const appBaseUrl = process.env.APP_BASE_URL || 'http://localhost:5173';
    await sendEmail({
      to: result.user.email,
      subject: 'Verify your CloudSport email',
      text: `Verify your account: ${appBaseUrl}/#verify-email=${result.verificationToken}`,
    });
    res.status(201).json({
      user: result.user,
      ...(process.env.NODE_ENV !== 'production'
        ? { verificationToken: result.verificationToken }
        : {}),
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const result = await authenticateUser({
      ...req.body,
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });
    res.json(result);
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

router.post('/logout', requireAuth, async (req, res) => {
  await revokeSession(req.token);
  res.status(204).send();
});

router.post('/logout-all', requireAuth, async (req, res) => {
  await revokeAllSessions(req.user.id);
  res.status(204).send();
});

router.post('/verify-email', async (req, res) => {
  try {
    const user = await verifyEmail(req.body.token);
    res.json({ user });
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
});

router.post('/password-reset/request', async (req, res) => {
  try {
    const result = await requestPasswordReset(req.body.email);
    if (result.resetToken) {
      const appBaseUrl = process.env.APP_BASE_URL || 'http://localhost:5173';
      await sendEmail({
        to: req.body.email,
        subject: 'Reset your CloudSport password',
        text: `Reset your password: ${appBaseUrl}/#reset-password=${result.resetToken}`,
      });
    }
    res.json({
      message: 'If the account exists, password reset instructions have been sent.',
      ...(process.env.NODE_ENV !== 'production' && result.resetToken
        ? { resetToken: result.resetToken }
        : {}),
    });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

router.post('/password-reset/confirm', async (req, res) => {
  try {
    await resetPassword(req.body.token, req.body.password);
    res.status(204).send();
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
});

router.post('/change-password', requireAuth, async (req, res) => {
  try {
    await changePassword(req.user.id, req.body.currentPassword, req.body.newPassword);
    await revokeAllSessions(req.user.id);
    res.status(204).send();
  } catch (err) {
    res.status(err.status || 400).json({ error: err.message });
  }
});

router.get('/me', requireAuth, async (req, res) => {
  res.json({ user: await getUserById(req.user.id) });
});

export default router;
