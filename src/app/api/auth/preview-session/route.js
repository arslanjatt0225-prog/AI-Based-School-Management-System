import { NextResponse } from 'next/server';
import { getDb } from '@/lib/server/db';
import {
  VALID_ROLES,
  isAdminPasswordConfigured,
  createSession,
  attachSessionCookie,
  publicUserDto,
} from '@/lib/server/auth';

export async function POST(request) {
  try {
    const db = getDb();
    if (isAdminPasswordConfigured(db)) {
      return NextResponse.json(
        {
          success: false,
          error: 'Workspace is secured with an administrator password. Please sign in with your credentials.',
        },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const requestedRole = VALID_ROLES.includes(body.role) ? body.role : 'school-admin';
    const requestedSchoolId = body.schoolId ? String(body.schoolId).trim() : 'sch-1';

    let user = db
      .prepare('SELECT * FROM users WHERE role = ? AND school_id = ? AND is_active = 1 LIMIT 1')
      .get(requestedRole, requestedSchoolId);

    if (!user) {
      user = db
        .prepare('SELECT * FROM users WHERE role = ? AND is_active = 1 LIMIT 1')
        .get(requestedRole);
    }

    if (!user) {
      user = db.prepare('SELECT * FROM users WHERE is_active = 1 LIMIT 1').get();
    }

    if (!user) {
      return NextResponse.json({ success: false, error: 'No active user account available.' }, { status: 404 });
    }

    const effectiveUser = {
      ...user,
      role: requestedRole,
      school_id: requestedRole === 'super-admin' ? requestedSchoolId || user.school_id : requestedSchoolId || user.school_id,
    };

    const session = createSession(effectiveUser, { rememberMe: false, authMode: 'preview' });
    const response = NextResponse.json({
      success: true,
      authMode: 'preview',
      token: session.token,
      expiresAt: session.expiresAt,
      user: publicUserDto(effectiveUser),
    });
    return attachSessionCookie(response, request, session.token, session.maxAgeSeconds);
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to create preview session' }, { status: 500 });
  }
}
