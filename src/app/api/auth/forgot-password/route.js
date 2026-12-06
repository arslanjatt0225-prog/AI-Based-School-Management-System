import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getDb, appendAuditLog } from '@/lib/server/db';
import { hashToken, getClientIp } from '@/lib/server/auth';

export async function POST(request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      return NextResponse.json({ success: false, error: 'Please enter a valid email address.' }, { status: 400 });
    }

    const db = getDb();
    const user = db.prepare('SELECT id, email, full_name, role, school_id FROM users WHERE LOWER(email) = ?').get(email);

    if (user) {
      const code = String(crypto.randomInt(100000, 999999));
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 15 * 60 * 1000).toISOString();

      db.prepare('DELETE FROM password_reset_tokens WHERE user_id = ? AND used_at IS NULL').run(user.id);
      db.prepare(`
        INSERT INTO password_reset_tokens (id, user_id, email, code_hash, expires_at, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(
        `prt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        user.id,
        user.email,
        hashToken(code),
        expiresAt,
        now.toISOString()
      );

      appendAuditLog(db, {
        schoolId: user.school_id,
        actorName: user.full_name,
        actorRole: user.role,
        action: `Requested password reset code for ${user.email}`,
        module: 'Security',
        targetType: 'user',
        targetId: user.id,
        ipAddress: getClientIp(request),
      });

      // Only return preview delivery hint when SMTP is not configured in local dev
      const devHint =
        process.env.NODE_ENV !== 'production' && !process.env.SMTP_HOST
          ? { deliveryNote: 'Local preview mode: no SMTP server configured.', expiresInMinutes: 15 }
          : { expiresInMinutes: 15 };

      return NextResponse.json({
        success: true,
        message: 'If an account matches that email, a 6-digit reset code has been generated.',
        ...devHint,
      });
    }

    return NextResponse.json({
      success: true,
      message: 'If an account matches that email, a 6-digit reset code has been generated.',
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Password reset request failed' }, { status: 500 });
  }
}
