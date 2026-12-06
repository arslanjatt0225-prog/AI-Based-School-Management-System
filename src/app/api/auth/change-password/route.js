import { NextResponse } from 'next/server';
import {
  findOneDoc,
  patchDoc,
  deleteManyDocs,
  appendMongoAuditLog,
  publicUserFromMongo,
} from '@/lib/mongodb/repo';
import {
  requireAuth,
  verifyPassword,
  hashPassword,
  createSessionMongo,
  attachSessionCookie,
  getClientIp,
} from '@/lib/server/auth';

export async function POST(request) {
  try {
    const { ctx, errorResponse } = requireAuth(request);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const currentPassword = String(body.currentPassword || '');
    const newPassword = String(body.newPassword || '');

    if (!currentPassword || !newPassword) {
      return NextResponse.json(
        { success: false, error: 'Current password and new password are required.' },
        { status: 400 }
      );
    }
    if (newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
      return NextResponse.json(
        { success: false, error: 'New password must be at least 8 characters and include both letters and numbers.' },
        { status: 400 }
      );
    }
    if (currentPassword === newPassword) {
      return NextResponse.json(
        { success: false, error: 'New password must be different from your current password.' },
        { status: 400 }
      );
    }

    const user = await findOneDoc('users', { id: ctx.userId }, { includeSensitive: true });
    if (!user || user.isActive === false) {
      return NextResponse.json({ success: false, error: 'Account not found or inactive.' }, { status: 404 });
    }

    if (!user.passwordHash || !verifyPassword(currentPassword, user.passwordHash)) {
      return NextResponse.json(
        { success: false, error: 'Current password is incorrect.' },
        { status: 401 }
      );
    }

    const now = new Date().toISOString();
    const updated = await patchDoc(
      'users',
      { id: user.id },
      {
        passwordHash: hashPassword(newPassword),
        mustChangePassword: false,
        passwordChangedAt: now,
        updatedAt: now,
      }
    );

    // Revoke all old sessions and issue a fresh session
    await deleteManyDocs('sessions', { userId: user.id });
    const session = await createSessionMongo(updated || user, { rememberMe: true, authMode: 'password' });

    await appendMongoAuditLog({
      schoolId: user.schoolId || 'platform',
      actorId: user.id,
      actorName: user.fullName || user.name,
      actorRole: user.role,
      action: `Changed account password (${user.email})`,
      module: 'Security',
      targetType: 'user',
      targetId: user.id,
      ipAddress: getClientIp(request),
    });

    const response = NextResponse.json({
      success: true,
      message: 'Password changed successfully.',
      token: session.token,
      expiresAt: session.expiresAt,
      user: publicUserFromMongo({ ...(updated || user), passwordHash: 'set', mustChangePassword: false }),
    });
    return attachSessionCookie(response, request, session.token, session.maxAgeSeconds);
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to change password' }, { status: 500 });
  }
}
