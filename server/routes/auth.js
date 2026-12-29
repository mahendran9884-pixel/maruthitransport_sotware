const asyncRouter = require('../asyncRouter');
const { db, getSetting, setSetting } = require('../db');
const {
  hashPassword,
  verifyPassword,
  createSession,
  deleteSession,
  sanitizeUser,
  requireAuth,
  requireRole,
  sha256,
  createPasswordResetToken,
} = require('../auth');
const { getSmtpConfig, sendPasswordResetEmail } = require('../email');

const router = asyncRouter();

const attempts = new Map();
function rateLimit(limit, windowMs) {
  return (req, res, next) => {
    const key = `${req.path}:${req.ip}`;
    const now = Date.now();
    if (attempts.size > 5000) {
      for (const [attemptKey, attempt] of attempts) {
        if (now >= attempt.resetAt) attempts.delete(attemptKey);
      }
    }
    const entry = attempts.get(key);
    if (!entry || now >= entry.resetAt) {
      attempts.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (entry.count >= limit) {
      res.set('Retry-After', String(Math.ceil((entry.resetAt - now) / 1000)));
      return res.status(429).json({ error: 'Too many attempts. Please try again later.' });
    }
    entry.count += 1;
    next();
  };
}

// POST /api/auth/login
router.post('/login', rateLimit(10, 15 * 60 * 1000), async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) {
    return res.status(400).json({ error: 'Username and password are required.' });
  }

  const user = await db
    .prepare(
      `SELECT u.*, d.phone, d.vehicle_id, v.vehicle_no
       FROM users u
       LEFT JOIN drivers d ON d.id = u.driver_id
       LEFT JOIN vehicles v ON v.id = d.vehicle_id
       WHERE u.username = ? OR u.email = ?`
    )
    .get(username.trim(), username.trim());

  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid username or password.' });
  }

  const { token, expiresAt } = await createSession(user.id);
  res.json({
    token,
    expiresAt,
    user: sanitizeUser(user),
  });
});

// POST /api/auth/logout
router.post('/logout', requireAuth, async (req, res) => {
  await deleteSession(req.token);
  res.json({ ok: true });
});

// GET /api/auth/me
router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user });
});

// POST /api/auth/forgot-password
router.post('/forgot-password', rateLimit(5, 15 * 60 * 1000), async (req, res) => {
  const { username } = req.body || {};
  const identifier = String(username || '').trim();
  if (!identifier) {
    return res.status(400).json({ error: 'Please enter your registered username or email.' });
  }

  const user = await db
    .prepare('SELECT id, username, email, name FROM users WHERE username = ? OR email = ?')
    .get(identifier, identifier);

  if (!user) return res.json({ ok: true, message: 'If the account exists, reset instructions will be sent to its registered email.' });

  const { rawToken, expiresAt } = await createPasswordResetToken(user.id);
  const origin =
    process.env.APP_URL ||
    req.headers.origin ||
    `${req.protocol}://${req.get('host')}`;
  const resetUrl = `${origin.replace(/\/$/, '')}/reset-password?token=${encodeURIComponent(rawToken)}`;

  const result = await sendPasswordResetEmail({
    toEmail: user.email,
    name: user.name,
    username: user.username,
    resetUrl,
  });

  // Mask email lightly for UI confirmation
  const [localPart, domain] = user.email.split('@');
  const maskedEmail =
    localPart.length > 2
      ? `${localPart.slice(0, 2)}${'*'.repeat(Math.min(localPart.length - 2, 5))}@${domain}`
      : `${localPart[0]}*@${domain}`;

  if (!result.delivered) {
    if (process.env.NODE_ENV === 'production') {
      return res.json({ ok: true, message: 'If the account exists, reset instructions will be sent to its registered email.' });
    }
    return res.status(502).json({
      error: `Could not send email via SMTP (${result.error}). Check Settings → Email (SMTP).`,
      maskedEmail,
      mode: result.mode,
    });
  }

  res.json({
    ok: true,
    mode: result.mode,
    maskedEmail,
    expiresAt,
    message:
      result.mode === 'smtp'
        ? `Password reset link sent to ${maskedEmail}.`
        : `Reset link generated for ${maskedEmail}. SMTP is not configured yet, so it has been saved to the local Email Outbox.`,
    ...(result.mode === 'outbox' && process.env.NODE_ENV !== 'production' ? { previewResetUrl: resetUrl } : {}),
  });
});

// POST /api/auth/reset-password
router.post('/reset-password', rateLimit(10, 15 * 60 * 1000), async (req, res) => {
  const { token, newPassword } = req.body || {};
  if (!token || !newPassword) {
    return res.status(400).json({ error: 'Reset token and new password are required.' });
  }
  if (String(newPassword).length < 12) {
    return res.status(400).json({ error: 'Password must be at least 12 characters long.' });
  }

  const tokenHash = sha256(String(token).trim());
  const record = await db
    .prepare(
      `SELECT pr.id, pr.user_id, pr.expires_at, pr.used_at, u.username, u.email
       FROM password_resets pr
       JOIN users u ON u.id = pr.user_id
       WHERE pr.token_hash = ?`
    )
    .get(tokenHash);

  if (!record) {
    return res.status(400).json({ error: 'Invalid or unrecognized password reset link.' });
  }
  if (record.used_at) {
    return res.status(400).json({ error: 'This password reset link has already been used.' });
  }
  if (new Date(record.expires_at).getTime() < Date.now()) {
    return res.status(400).json({ error: 'This password reset link has expired. Please request a new one.' });
  }

  await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
    hashPassword(newPassword),
    record.user_id
  );
  await db.prepare("UPDATE password_resets SET used_at = datetime('now', 'localtime') WHERE id = ?").run(
    record.id
  );
  // Invalidate existing sessions for security
  await db.prepare('DELETE FROM sessions WHERE user_id = ?').run(record.user_id);

  res.json({
    ok: true,
    username: record.username,
    message: 'Password updated successfully. You can now sign in.',
  });
});

// POST /api/auth/change-password
router.post('/change-password', requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!currentPassword || !newPassword || String(newPassword).length < 12) {
    return res.status(400).json({ error: 'Provide your current password and a new password (minimum 12 characters).' });
  }
  const user = await db.prepare('SELECT id, password_hash FROM users WHERE id = ?').get(req.user.id);
  if (!user || !verifyPassword(currentPassword, user.password_hash)) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }
  await db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(
    hashPassword(newPassword),
    req.user.id
  );
  await db.prepare('DELETE FROM sessions WHERE user_id = ? AND token != ?').run(req.user.id, req.token);
  res.json({ ok: true, message: 'Password changed successfully.' });
});

// GET /api/auth/settings (admin only)
router.get('/settings', requireAuth, requireRole('admin'), async (req, res) => {
  const smtp = await getSmtpConfig();
  const outbox = await db
    .prepare(
      `SELECT id, to_email, username, subject,
              CASE WHEN ? = 'production' THEN NULL ELSE reset_url END AS reset_url,
              delivery_mode, status, error, created_at
       FROM email_outbox
       ORDER BY id DESC
       LIMIT 30`
    )
    .all(process.env.NODE_ENV || 'development');
  res.json({
    smtp: {
      configured: smtp.configured,
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      user: smtp.user,
      hasPassword: Boolean(smtp.pass),
      from: smtp.from,
      managedByEnvironment: process.env.NODE_ENV === 'production',
    },
    adminEmail: req.user.email,
    outbox,
  });
});

// PUT /api/auth/settings (admin only)
router.put('/settings', requireAuth, requireRole('admin'), async (req, res) => {
  const { smtp_host, smtp_port, smtp_secure, smtp_user, smtp_pass, smtp_from, admin_email } =
    req.body || {};
  if (process.env.NODE_ENV !== 'production' && smtp_host !== undefined) await setSetting('smtp_host', smtp_host.trim());
  if (process.env.NODE_ENV !== 'production' && smtp_port !== undefined) await setSetting('smtp_port', String(smtp_port || 587));
  if (process.env.NODE_ENV !== 'production' && smtp_secure !== undefined) await setSetting('smtp_secure', smtp_secure ? 'true' : 'false');
  if (process.env.NODE_ENV !== 'production' && smtp_user !== undefined) await setSetting('smtp_user', smtp_user.trim());
  if (process.env.NODE_ENV !== 'production' && smtp_pass !== undefined && smtp_pass !== '') await setSetting('smtp_pass', smtp_pass);
  if (process.env.NODE_ENV !== 'production' && smtp_from !== undefined) await setSetting('smtp_from', smtp_from.trim());

  if (admin_email !== undefined && admin_email.trim()) {
    const existing = await db
      .prepare('SELECT id FROM users WHERE email = ? AND id != ?')
      .get(admin_email.trim(), req.user.id);
    if (existing) {
      return res.status(400).json({ error: 'That email is already registered to another account.' });
    }
    await db.prepare('UPDATE users SET email = ? WHERE id = ?').run(admin_email.trim(), req.user.id);
  }

  res.json({ ok: true, message: 'Settings saved successfully.' });
});

module.exports = router;
