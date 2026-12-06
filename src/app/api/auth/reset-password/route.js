import { NextResponse } from 'next/server';
import { findOneDoc, patchDoc, deleteManyDocs, appendMongoAuditLog } from '@/lib/mongodb/repo';
import { hashToken, hashPassword, getClientIp } from '@/lib/server/auth';

export async function POST(request) {
  try {
    const body = await request.json();
    const email = body.email ? String(body.email).trim().toLowerCase() : '';
    const token = String(body.token || body.code || '').trim();
    const newPassword = String(body.password || body.newPassword || '');

    if (!token || newPassword.length < 8) {
      return NextResponse.json(
        { success: false, error: 'Valid reset token and new password (minimum 8 characters) are required.' },
        { status: 400 }
      );
    }

    const tokenHash = hashToken(token);
    const record = await findOneDoc('password_reset_tokens', { tokenHash }, { includeSensitive: true });
    if (!record || record.usedAt || new Date(record.expiresAt) < new Date()) {
      return NextResponse.json({ success: false, error: 'Reset token is invalid or expired.' }, { status: 400 });
    }
    if (email && String(record.email || '').toLowerCase() !== email) {
      return NextResponse.json({ success: false, error: 'Reset token does not match the provided email.' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const user = await patchDoc(
      'users',
      { id: record.userId },
      {
        passwordHash: hashPassword(newPassword),
        mustChangePassword: false,
        passwordChangedAt: now,
        updatedAt: now,
      }
    );
    if (!user) {
      return NextResponse.json({ success: false, error: 'Associated user account not found.' }, { status: 404 });
    }

    await patchDoc('password_reset_tokens', { id: record.id }, { usedAt: now });
    await deleteManyDocs('sessions', { userId: user.id });

    await appendMongoAuditLog({
      schoolId: user.schoolId || 'platform',
      actorId: user.id,
      actorName: user.fullName || user.name,
      actorRole: user.role,
      action: `Completed password reset via verification token (${user.email})`,
      module: 'Security',
      targetType: 'user',
      targetId: user.id,
      ipAddress: getClientIp(request),
    });

    return NextResponse.json({
      success: true,
      message: 'Password updated successfully. All previous sessions have been revoked. Please sign in with your new password.',
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Password reset failed' }, { status: 500 });
  }
}
