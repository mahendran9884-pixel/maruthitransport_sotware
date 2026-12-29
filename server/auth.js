const crypto = require('node:crypto');
const { db } = require('./db');

const SESSION_HOURS = 12;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, key] = storedHash.split(':');
  const derived = crypto.scryptSync(String(password), salt, 64);
  const keyBuf = Buffer.from(key, 'hex');
  if (derived.length !== keyBuf.length) return false;
  return crypto.timingSafeEqual(derived, keyBuf);
}

async function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 60 * 60 * 1000).toISOString();
  await db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(
    token,
    userId,
    expiresAt
  );
  return { token, expiresAt };
}

async function deleteSession(token) {
  if (token) {
    await db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  }
}

function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    role: row.role,
    name: row.name,
    driver_id: row.driver_id || null,
    vehicle_no: row.vehicle_no || null,
    vehicle_id: row.vehicle_id || null,
    phone: row.phone || null,
  };
}

function extractToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return req.headers['x-auth-token'] || null;
}

async function requireAuth(req, res, next) {
  const token = extractToken(req);
  if (!token) {
    return res.status(401).json({ error: 'Authentication required. Please log in.' });
  }
  const session = await db
    .prepare(
      `SELECT s.token, s.expires_at, u.id, u.username, u.email, u.role, u.name, u.driver_id,
              d.phone, d.vehicle_id, v.vehicle_no
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       LEFT JOIN drivers d ON d.id = u.driver_id
       LEFT JOIN vehicles v ON v.id = d.vehicle_id
       WHERE s.token = ?`
    )
    .get(token);

  if (!session) {
    return res.status(401).json({ error: 'Invalid or expired session. Please log in again.' });
  }
  if (new Date(session.expires_at).getTime() < Date.now()) {
    await deleteSession(token);
    return res.status(401).json({ error: 'Session expired. Please log in again.' });
  }

  req.token = token;
  req.user = sanitizeUser(session);
  next();
}

function requireRole(role) {
  return (req, res, next) => {
    if (!req.user || req.user.role !== role) {
      return res.status(403).json({ error: 'Access denied for your account role.' });
    }
    next();
  };
}

function sha256(str) {
  return crypto.createHash('sha256').update(String(str)).digest('hex');
}

async function createPasswordResetToken(userId) {
  await db.prepare('DELETE FROM password_resets WHERE user_id = ? AND used_at IS NULL').run(userId);
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = sha256(rawToken);
  const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  await db.prepare(
    'INSERT INTO password_resets (user_id, token_hash, expires_at) VALUES (?, ?, ?)'
  ).run(userId, tokenHash, expiresAt);
  return { rawToken, expiresAt };
}

module.exports = {
  hashPassword,
  verifyPassword,
  createSession,
  deleteSession,
  sanitizeUser,
  requireAuth,
  requireRole,
  sha256,
  createPasswordResetToken,
};
