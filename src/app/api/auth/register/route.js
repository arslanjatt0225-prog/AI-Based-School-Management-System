import { NextResponse } from 'next/server';
import { getDb, appendAuditLog } from '@/lib/server/db';
import {
  hashPassword,
  createSession,
  attachSessionCookie,
  getClientIp,
  publicUserDto,
} from '@/lib/server/auth';

const SELF_SIGNUP_ROLES = ['teacher', 'accountant', 'receptionist', 'student'];

export async function POST(request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const fullName = String(body.fullName || body.name || '').trim();
    const schoolId = String(body.schoolId || 'sch-1').trim();
    const requestedRole = String(body.role || 'student').trim().toLowerCase();
    const role = SELF_SIGNUP_ROLES.includes(requestedRole) ? requestedRole : 'student';

    if (!fullName || fullName.length < 2) {
      return NextResponse.json({ success: false, error: 'Full name is required.' }, { status: 400 });
    }
    if (!email || !email.includes('@')) {
      return NextResponse.json({ success: false, error: 'A valid email address is required.' }, { status: 400 });
    }
    if (!password || password.length < 8) {
      return NextResponse.json({ success: false, error: 'Password must be at least 8 characters long.' }, { status: 400 });
    }

    const db = getDb();
    const school = db.prepare("SELECT id, name FROM schools WHERE id = ? AND status != 'deleted'").get(schoolId);
    if (!school) {
      return NextResponse.json({ success: false, error: 'Selected school workspace does not exist.' }, { status: 404 });
    }

    const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(email);
    if (existing) {
      return NextResponse.json({ success: false, error: 'An account with this email already exists.' }, { status: 409 });
    }

    const id = `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const now = new Date().toISOString();
    const passwordHash = hashPassword(password);

    db.prepare(`
      INSERT INTO users (id, email, password_hash, full_name, role, school_id, is_active, is_verified, payload, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 1, 1, ?, ?, ?)
    `).run(id, email, passwordHash, fullName, role, schoolId, JSON.stringify({ title: `${role} account` }), now, now);

    const user = db.prepare('SELECT * FROM users WHERE id = ?').get(id);
    appendAuditLog(db, {
      schoolId,
      schoolName: school.name,
      actorName: fullName,
      actorRole: role,
      action: `Created portal account (${email})`,
      module: 'Authentication',
      targetType: 'user',
      targetId: id,
      ipAddress: getClientIp(request),
    });

    const session = createSession(user, { rememberMe: false, authMode: 'password' });
    const response = NextResponse.json(
      {
        success: true,
        token: session.token,
        expiresAt: session.expiresAt,
        user: publicUserDto(user),
      },
      { status: 201 }
    );
    return attachSessionCookie(response, request, session.token, session.maxAgeSeconds);
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Account creation failed' }, { status: 500 });
  }
}
