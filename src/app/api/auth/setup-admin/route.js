import { NextResponse } from 'next/server';
import { getDb, appendAuditLog } from '@/lib/server/db';
import {
  isAdminPasswordConfigured,
  hashPassword,
  createSession,
  attachSessionCookie,
  getClientIp,
  publicUserDto,
} from '@/lib/server/auth';

export async function POST(request) {
  try {
    const db = getDb();
    if (isAdminPasswordConfigured(db)) {
      return NextResponse.json(
        { success: false, error: 'Administrator password is already configured. Please sign in normally.' },
        { status: 409 }
      );
    }

    const body = await request.json();
    const email = String(body.email || 'platform@schoolpro.ai').trim().toLowerCase();
    const fullName = String(body.fullName || 'Platform Super Admin').trim();
    const password = String(body.password || '');

    if (!password || password.length < 8) {
      return NextResponse.json(
        { success: false, error: 'Admin password must be at least 8 characters long.' },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const passwordHash = hashPassword(password);

    let target = db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(email);
    if (!target) {
      target = db.prepare("SELECT * FROM users WHERE role = 'super-admin' LIMIT 1").get();
    }

    if (target) {
      db.prepare(`
        UPDATE users
        SET password_hash = ?, full_name = ?, updated_at = ?
        WHERE id = ? AND password_hash IS NULL
      `).run(passwordHash, fullName || target.full_name, now, target.id);
      target = db.prepare('SELECT * FROM users WHERE id = ?').get(target.id);
    } else {
      const id = `usr-super-${Date.now()}`;
      db.prepare(`
        INSERT INTO users (id, email, password_hash, full_name, role, school_id, is_active, is_verified, payload, created_at, updated_at)
        VALUES (?, ?, ?, ?, 'super-admin', 'sch-1', 1, 1, ?, ?, ?)
      `).run(id, email, passwordHash, fullName, JSON.stringify({ title: 'Platform Super Admin' }), now, now);
      target = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    }

    // Revoke any old preview sessions now that admin password is claimed
    db.prepare("DELETE FROM sessions WHERE auth_mode = 'preview'").run();

    appendAuditLog(db, {
      schoolId: target.school_id,
      schoolName: 'Platform',
      actorName: target.full_name,
      actorRole: target.role,
      action: 'Completed first-run administrator password setup',
      module: 'Security',
      targetType: 'user',
      targetId: target.id,
      ipAddress: getClientIp(request),
    });

    const session = createSession(target, { rememberMe: true, authMode: 'password' });
    const response = NextResponse.json({
      success: true,
      adminConfigured: true,
      token: session.token,
      expiresAt: session.expiresAt,
      user: publicUserDto(target),
    });
    return attachSessionCookie(response, request, session.token, session.maxAgeSeconds);
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Admin setup failed' }, { status: 500 });
  }
}
