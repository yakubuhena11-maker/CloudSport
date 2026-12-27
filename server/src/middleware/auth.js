import { authenticateToken } from '../services/userService.js';

export function bearerToken(req) {
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
}

export async function requireAuth(req, res, next) {
  const token = bearerToken(req);
  if (!token) return res.status(401).json({ error: 'Authentication required' });
  try {
    const user = await authenticateToken(token);
    if (!user) return res.status(401).json({ error: 'Authentication required' });
    req.user = user;
    req.token = token;
    next();
  } catch (err) {
    res.status(err.status || 401).json({ error: err.message || 'Authentication required' });
  }
}

export async function requireVerifiedAuth(req, res, next) {
  return requireAuth(req, res, () => {
    if (!req.user.email_verified) {
      return res.status(403).json({ error: 'Email verification required' });
    }
    next();
  });
}
