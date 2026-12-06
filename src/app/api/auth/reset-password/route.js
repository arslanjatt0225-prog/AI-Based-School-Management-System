import { NextResponse } from 'next/server';
import { getDb, appendAuditLog } from '@/lib/server/db';
import { hashToken, hashPassword, getClientIp } from '@/lib/server/auth';

export async function POST(request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const code = String(body.code || '').trim();
    const newPassword = String(body.newPassword || body.password || '');

    if (!email || !code || !newPassword) {
      return NextResponse.json(
        { success: false, error: 'Email, verification code, and new password are required.' },
        { status: 400 }
      );
    }
    if (newPassword.length < 8) {
      return NextResponse.json(
        { success: false, error: 'New password must be at least 8 characters long.' },
        { status: 400 }
      );
    }

    const db = getDb();
    const now = new Date().toISOString();
    const tokenRow = db
      .prepare(`
        SELECT * FROM password_reset_tokens
        WHERE LOWER(email) = ? AND code_hash = ? AND used_at IS NULL AND expires_at > ?
        ORDER BY created_at DESC LIMIT 1
      `)
      .get(email, hashToken(code), now);

    if (!tokenRow) {
      return NextResponse.json(
        { success: false, error: 'Invalid or expired verification code.' },
        { status: 400 }
      );
    }

    const passwordHash = hashPassword(newPassword);
    db.prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?').run(
      passwordHash,
      now,
      tokenRow.user_id
    );
    db.prepare('UPDATE password_reset_tokens SET used_at = ? WHERE id = ?').run(now, tokenRow.id);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(tokenRow.user_id);

    const user = db.prepare('SELECT id, full_name, role, school_id, email FROM users WHERE id = ?').get(tokenRow.user_id);
    if (user) {
      appendAuditLog(db, {
        schoolId: user.school_id,
        actorName: user.full_name,
        actorRole: user.role,
        action: `Completed password reset for ${user.email}`,
        module: 'Security',
        targetType: 'user',
        targetId: user.id,
        ipAddress: getClientIp(request),
      });
    }

    return NextResponse.json({
      success: true,
      message: 'Password updated successfully. You can now sign in with your new password.',
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Password reset failed' }, { status: 500 });
  }
}
