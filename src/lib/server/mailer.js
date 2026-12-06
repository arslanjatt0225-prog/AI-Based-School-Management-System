/**
 * Optional server-side transactional email delivery helper.
 * Supports Resend API (RESEND_API_KEY) or a custom webhook (EMAIL_WEBHOOK_URL).
 * Never logs plaintext passwords or reset tokens.
 */

function getFromAddress() {
  return String(process.env.EMAIL_FROM || process.env.SMTP_FROM || 'no-reply@almiftahacademy.edu.pk').trim();
}

function getAppUrl() {
  return String(process.env.APP_URL || 'http://localhost:3000').replace(/\/+$/, '');
}

async function dispatchEmail({ to, subject, text, html }) {
  const resendKey = String(process.env.RESEND_API_KEY || '').trim();
  if (resendKey) {
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: getFromAddress(),
          to: [to],
          subject,
          text,
          html,
        }),
      });
      if (res.ok) {
        return { delivered: true, provider: 'resend' };
      }
      return { delivered: false, provider: 'resend', reason: `HTTP ${res.status}` };
    } catch {
      return { delivered: false, provider: 'resend', reason: 'Network delivery error' };
    }
  }

  const webhookUrl = String(process.env.EMAIL_WEBHOOK_URL || '').trim();
  if (webhookUrl) {
    try {
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(process.env.EMAIL_WEBHOOK_SECRET
            ? { Authorization: `Bearer ${process.env.EMAIL_WEBHOOK_SECRET}` }
            : {}),
        },
        body: JSON.stringify({ from: getFromAddress(), to, subject, text, html }),
      });
      if (res.ok) {
        return { delivered: true, provider: 'webhook' };
      }
      return { delivered: false, provider: 'webhook', reason: `HTTP ${res.status}` };
    } catch {
      return { delivered: false, provider: 'webhook', reason: 'Webhook delivery error' };
    }
  }

  return {
    delivered: false,
    provider: 'none',
    reason: 'No external email service configured (set RESEND_API_KEY or EMAIL_WEBHOOK_URL).',
  };
}

export async function sendAccountInvitationEmail({
  to,
  fullName,
  roleLabel = 'School Admin',
  schoolName,
  temporaryPassword,
  approvalPending = true,
}) {
  const loginUrl = getAppUrl();
  const safeName = String(fullName || 'Administrator').trim();
  const safeSchool = String(schoolName || 'School Workspace').trim();
  const statusNote = approvalPending
    ? 'Your school account is currently Pending Approval from the Main Admin. Once approved, your full dashboard will unlock.'
    : 'Your school account is active and ready to use.';

  const subject = `Your ${roleLabel} Account — ${safeSchool}`;
  const text = [
    `Assalamu Alaikum ${safeName},`,
    '',
    `Your ${roleLabel} account has been created for ${safeSchool}.`,
    `Login URL: ${loginUrl}`,
    `Email: ${to}`,
    temporaryPassword ? `Temporary Password: ${temporaryPassword}` : '',
    '',
    'Please sign in and change your password immediately after your first login.',
    statusNote,
    '',
    'For assistance, contact the Main Admin: 03255960101 (https://wa.me/923255960101)',
  ]
    .filter(Boolean)
    .join('\n');

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="margin:0 0 12px;color:#14182e;">Welcome to ${safeSchool}</h2>
      <p style="color:#475569;font-size:14px;">Your <strong>${roleLabel}</strong> account has been created.</p>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px;margin:16px 0;font-size:13px;">
        <p style="margin:4px 0;"><strong>Login URL:</strong> <a href="${loginUrl}">${loginUrl}</a></p>
        <p style="margin:4px 0;"><strong>Email:</strong> ${to}</p>
        ${temporaryPassword ? `<p style="margin:4px 0;"><strong>Temporary Password:</strong> <code>${temporaryPassword}</code></p>` : ''}
      </div>
      <p style="color:#475569;font-size:13px;">Please change your password immediately after signing in.</p>
      <p style="color:#64748b;font-size:12px;">${statusNote}</p>
      <p style="color:#64748b;font-size:12px;margin-top:16px;">Support: <strong>03255960101</strong> · <a href="https://wa.me/923255960101">WhatsApp Main Admin</a></p>
    </div>
  `;

  return dispatchEmail({ to, subject, text, html });
}

export async function sendPasswordResetEmail({ to, fullName, resetToken, expiresMinutes = 30 }) {
  const loginUrl = getAppUrl();
  const safeName = String(fullName || 'User').trim();
  const subject = 'Password Reset Verification Code — School Management System';
  const text = [
    `Hello ${safeName},`,
    '',
    'A password reset was requested for your account.',
    `Verification / Reset Token: ${resetToken}`,
    `This token expires in ${expiresMinutes} minutes and can only be used once.`,
    '',
    `Open ${loginUrl}, click "Forgot Password", and enter your email, token, and new password.`,
    'If you did not request this reset, you can safely ignore this message.',
  ].join('\n');

  const html = `
    <div style="font-family:system-ui,-apple-system,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e2e8f0;border-radius:12px;">
      <h2 style="margin:0 0 12px;color:#14182e;">Password Reset Verification</h2>
      <p style="color:#475569;font-size:14px;">Hello ${safeName}, use the one-time reset token below to set a new password:</p>
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:14px;margin:16px 0;text-align:center;">
        <code style="font-size:16px;font-weight:700;letter-spacing:1px;color:#1e1b4b;">${resetToken}</code>
      </div>
      <p style="color:#64748b;font-size:12px;">Expires in ${expiresMinutes} minutes. Single use only.</p>
    </div>
  `;

  return dispatchEmail({ to, subject, text, html });
}
