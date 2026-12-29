const nodemailer = require('nodemailer');
const { db, getSetting } = require('./db');

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[character]);
}

async function getSmtpConfig() {
  const envOnly = process.env.NODE_ENV === 'production';
  const value = (envName, fallback) => envOnly
    ? (process.env[envName] ?? fallback)
    : getSetting(envName.toLowerCase(), process.env[envName] ?? fallback);
  const [hostValue, portValue, secureSetting, userValue, passValue, fromValue] = await Promise.all([
    value('SMTP_HOST', ''),
    value('SMTP_PORT', '587'),
    value('SMTP_SECURE', 'false'),
    value('SMTP_USER', ''),
    value('SMTP_PASS', ''),
    value('SMTP_FROM', 'Maruthi Transport <no-reply@maruthitransport.com>'),
  ]);
  const host = String(hostValue).trim();
  const port = Number(portValue) || 587;
  const secure = String(secureSetting) === 'true' || port === 465;
  const user = String(userValue).trim();
  const pass = String(passValue);
  const from = String(fromValue).trim();

  return {
    configured: Boolean(host && user && pass),
    host,
    port,
    secure,
    user,
    pass,
    from,
  };
}

function buildResetEmailHtml({ name, username, resetUrl }) {
  const safeName = escapeHtml(name || username);
  const safeUsername = escapeHtml(username);
  const safeResetUrl = escapeHtml(resetUrl);
  return `
  <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 560px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
    <div style="background: #0f172a; padding: 24px 28px; color: #ffffff;">
      <div style="font-size: 12px; letter-spacing: 0.14em; color: #fbbf24; font-weight: 700; text-transform: uppercase;">Maruthi Transport</div>
      <h1 style="margin: 6px 0 0; font-size: 20px; font-weight: 700;">Password Reset Request</h1>
    </div>
    <div style="padding: 28px;">
      <p style="margin: 0 0 14px; color: #334155; font-size: 15px;">Hello <strong>${safeName}</strong>,</p>
      <p style="margin: 0 0 18px; color: #475569; font-size: 14px; line-height: 1.6;">
        We received a request to reset the password for your Maruthi Transport account (username: <strong>${safeUsername}</strong>).
        Click the button below to choose a new password. This link expires in <strong>30 minutes</strong>.
      </p>
      <div style="margin: 26px 0; text-align: center;">
        <a href="${safeResetUrl}" style="display: inline-block; background: #d97706; color: #ffffff; text-decoration: none; font-weight: 700; font-size: 14px; padding: 12px 28px; border-radius: 8px;">
          Reset Password
        </a>
      </div>
      <p style="margin: 0 0 8px; color: #64748b; font-size: 12px;">Or copy and paste this link into your browser:</p>
      <p style="margin: 0 0 20px; word-break: break-all; font-size: 12px; color: #0f172a; background: #f8fafc; padding: 10px 12px; border-radius: 6px; border: 1px solid #e2e8f0;">
        ${safeResetUrl}
      </p>
      <p style="margin: 0; color: #94a3b8; font-size: 12px;">
        If you didn't request a password reset, you can safely ignore this email.
      </p>
    </div>
  </div>`;
}

async function sendPasswordResetEmail({ toEmail, name, username, resetUrl }) {
  const subject = 'Reset your Maruthi Transport password';
  const html = buildResetEmailHtml({ name, username, resetUrl });
  const smtp = await getSmtpConfig();

  if (smtp.configured) {
    try {
      const transporter = nodemailer.createTransport({
        host: smtp.host,
        port: smtp.port,
        secure: smtp.secure,
        auth: {
          user: smtp.user,
          pass: smtp.pass,
        },
      });
      await transporter.sendMail({
        from: smtp.from,
        to: toEmail,
        subject,
        html,
        text: `Hello ${name || username},\n\nReset your Maruthi Transport password using this link (expires in 30 minutes):\n${resetUrl}\n\nIf you did not request this, ignore this email.`,
      });
      await db.prepare(
        `INSERT INTO email_outbox (to_email, username, subject, html, reset_url, delivery_mode, status)
         VALUES (?, ?, ?, ?, ?, 'smtp', 'sent')`
      ).run(toEmail, username, subject,
        process.env.NODE_ENV === 'production' ? 'Reset email sent.' : html,
        process.env.NODE_ENV === 'production' ? null : resetUrl);
      return { delivered: true, mode: 'smtp', resetUrl };
    } catch (err) {
      await db.prepare(
        `INSERT INTO email_outbox (to_email, username, subject, html, reset_url, delivery_mode, status, error)
         VALUES (?, ?, ?, ?, ?, 'smtp', 'failed', ?)`
      ).run(toEmail, username, subject,
        process.env.NODE_ENV === 'production' ? 'Reset email delivery failed.' : html,
        process.env.NODE_ENV === 'production' ? null : resetUrl,
        process.env.NODE_ENV === 'production' ? 'Delivery failed.' : err.message);
      return { delivered: false, mode: 'smtp', error: err.message, resetUrl };
    }
  }

  await db.prepare(
    `INSERT INTO email_outbox (to_email, username, subject, html, reset_url, delivery_mode, status)
     VALUES (?, ?, ?, ?, ?, 'outbox', 'preview')`
  ).run(toEmail, username, subject,
    process.env.NODE_ENV === 'production' ? 'SMTP is not configured.' : html,
    process.env.NODE_ENV === 'production' ? null : resetUrl);

  return { delivered: true, mode: 'outbox', resetUrl };
}

module.exports = {
  getSmtpConfig,
  sendPasswordResetEmail,
};
