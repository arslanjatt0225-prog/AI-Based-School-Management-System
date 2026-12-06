import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getDb, appendAuditLog } from '@/lib/server/db';
import {
  verifyPassword,
  createSession,
  attachSessionCookie,
  getClientIp,
  isAdminPasswordConfigured,
  publicUserDto,
} from '@/lib/server/auth';

function safeStringEqual(a, b) {
  const bufA = Buffer.from(String(a || ''));
  const bufB = Buffer.from(String(b || ''));
  if (bufA.length === 0 || bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function POST(request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const rememberMe = Boolean(body.rememberMe);
    const schoolId = body.schoolId ? String(body.schoolId).trim() : null;

    if (!email || !password) {
      return NextResponse.json(
        { success: false, error: 'Email and password are required.' },
        { status: 400 }
      );
    }

    const db = getDb();
    const user = db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(email);
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    if (Number(user.is_active) !== 1) {
      return NextResponse.json(
        { success: false, error: 'This account has been deactivated. Contact your administrator.' },
        { status: 403 }
      );
    }

    if (schoolId && user.role !== 'super-admin' && user.school_id !== schoolId) {
      return NextResponse.json(
        { success: false, error: 'This account belongs to a different institution workspace.' },
        { status: 403 }
      );
    }

    let valid = false;
    if (user.password_hash) {
      valid = verifyPassword(password, user.password_hash);
    } else if (user.role === 'super-admin' || user.role === 'school-admin') {
      const envPass = process.env.SUPER_ADMIN_PASSWORD?.trim() || process.env.ADMIN_PASSCODE?.trim();
      if (envPass) {
        valid = safeStringEqual(password, envPass);
      } else if (!isAdminPasswordConfigured(db)) {
        return NextResponse.json(
          {
            success: false,
            code: 'ADMIN_SETUP_REQUIRED',
            error: 'No administrator password has been configured yet. Use First-Run Setup to set your password.',
          },
          { status: 409 }
        );
      }
    }

    if (!valid) {
      return NextResponse.json(
        { success: false, error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    const session = createSession(user, { rememberMe, authMode: 'password' });
    appendAuditLog(db, {
      schoolId: user.school_id,
      actorName: user.full_name,
      actorRole: user.role,
      action: `Signed in via password authentication (${user.email})`,
      module: 'Authentication',
      targetType: 'user',
      targetId: user.id,
      ipAddress: getClientIp(request),
    });

    const response = NextResponse.json({
      success: true,
      token: session.token,
      expiresAt: session.expiresAt,
      user: publicUserDto(user),
    });
    return attachSessionCookie(response, request, session.token, session.maxAgeSeconds);
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Sign in failed' }, { status: 500 });
  }
}
