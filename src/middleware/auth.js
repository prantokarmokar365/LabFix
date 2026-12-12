import { adminAuth } from '../lib/firebase-admin.js';
import { ALLOWED_SIGNIN_DOMAIN, isAllowedDiuEmail } from '../lib/labfix-logic.js';

export const requireAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing token' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Unauthorized: Empty token' });
    return;
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded.email_verified || !isAllowedDiuEmail(decoded.email)) {
      res.status(403).json({
        error: `Forbidden: Only verified @${ALLOWED_SIGNIN_DOMAIN} Google accounts are allowed.`,
      });
      return;
    }
    req.user = decoded;
    next();
    return;
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    res.status(401).json({ error: 'Unauthorized: Invalid token' });
    return;
  }
};
