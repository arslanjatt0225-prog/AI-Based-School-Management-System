import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { findOneDoc, upsertDoc, deleteManyDocs, appendMongoAuditLog } from '@/lib/mongodb/repo';
import { hashToken, getClientIp } from '@/lib/server/auth';
import { sendPasswordResetEmail } from '@/lib/server/mailer';

export async function POST(request) {
  try {
    const body = await request.json();
    const email = String(body.email || '').trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ success: false, error: 'Please enter a valid email address.' }, { status: 400 });
    }

    let emailDelivery = null;
    const user = await findOneDoc('users', { email });
    if (user && user.isActive !== false) {
      // Invalidate any prior unused reset tokens for this user
      await deleteManyDocs('password_reset_tokens', { userId: user.id, usedAt: null });

      const rawToken = crypto.randomBytes(24).toString('base64url');
      const tokenHash = hashToken(rawToken);
      const now = new Date();
      const expiresAt = new Date(now.getTime() + 30 * 60 * 1000);
      const id = `prt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

      await upsertDoc(
        'password_reset_tokens',
        { id },
        {
          id,
          userId: user.id,
          email: user.email,
          tokenHash,
          expiresAt,
          usedAt: null,
          createdAt: now.toISOString(),
        }
      );

      emailDelivery = await sendPasswordResetEmail({
        to: user.email,
        fullName: user.fullName || user.name,
        resetToken: rawToken,
        expiresMinutes: 30,
      });

      await appendMongoAuditLog({
        schoolId: user.schoolId || 'platform',
        actorId: user.id,
        actorName: user.fullName || user.name,
        actorRole: user.role,
        action: `Requested password reset (${user.email}) — email delivery: ${emailDelivery.delivered ? emailDelivery.provider : 'not configured'}`,
        module: 'Authentication',
        targetType: 'user',
        targetId: user.id,
        ipAddress: getClientIp(request),
      });
    }

    // Generic response prevents email enumeration
    return NextResponse.json({
      success: true,
      emailConfigured: emailDelivery ? emailDelivery.provider !== 'none' : Boolean(process.env.RESEND_API_KEY || process.env.EMAIL_WEBHOOK_URL),
      message: 'If an active account matches that email address, a password reset verification token has been issued. If your institution has not configured email delivery, contact your Main Admin (03255960101) to initiate a secure reset.',
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Request failed' }, { status: 500 });
  }
}
