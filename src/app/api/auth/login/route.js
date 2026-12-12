import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  findOneDoc,
  patchDoc,
  appendMongoAuditLog,
  enforceMongoTenantOperation,
  isMongoAdminPasswordConfigured,
  publicUserFromMongo,
} from '@/lib/mongodb/repo';
import {
  isPrimaryMainAdminEmail,
  hashPassword,
  verifyPassword,
  createSessionMongo,
  attachSessionCookie,
  getClientIp,
} from '@/lib/server/auth';
import { getEffectiveUserPermissions } from '@/lib/server/permissionGuard';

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

    const user = await findOneDoc('users', { email }, { includeSensitive: true });
    if (!user) {
      return NextResponse.json(
        { success: false, error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    if (user.isActive === false) {
      return NextResponse.json(
        { success: false, error: 'This account has been deactivated. Contact your administrator.' },
        { status: 403 }
      );
    }

    if (schoolId && user.role !== 'super-admin' && user.schoolId !== schoolId) {
      return NextResponse.json(
        { success: false, error: 'This account belongs to a different institution workspace.' },
        { status: 403 }
      );
    }

    if (user.role === 'super-admin' && !isPrimaryMainAdminEmail(user.email)) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: Only the authorized primary Main Admin account can sign in with this role.' },
        { status: 403 }
      );
    }

    let valid = false;
    if (user.passwordHash) {
      valid = verifyPassword(password, user.passwordHash);
    } else if (user.role === 'super-admin') {
      const envPass =
        process.env.MAIN_ADMIN_INITIAL_PASSWORD?.trim() ||
        process.env.SUPER_ADMIN_PASSWORD?.trim();
      if (envPass) {
        valid = safeStringEqual(password, envPass);
        if (valid) {
          await patchDoc('users', { id: user.id }, {
            passwordHash: hashPassword(password),
            passwordChangedAt: new Date().toISOString(),
          });
        }
      } else {
        return NextResponse.json(
          {
            success: false,
            code: 'ADMIN_SETUP_REQUIRED',
            error: 'Main Admin initial password has not been set yet. Use First-Run Setup to securely set your password.',
          },
          { status: 409 }
        );
      }
    } else if (user.role === 'school-admin') {
      const envPass = process.env.ADMIN_PASSCODE?.trim();
      if (envPass) {
        valid = safeStringEqual(password, envPass);
      } else if (!(await isMongoAdminPasswordConfigured())) {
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

    await patchDoc('users', { id: user.id }, { lastLoginAt: new Date().toISOString() });
    const session = await createSessionMongo(user, { rememberMe, authMode: 'password' });

    await appendMongoAuditLog({
      schoolId: user.schoolId,
      actorId: user.id,
      actorName: user.fullName || user.name,
      actorRole: user.role,
      action: `Signed in via password authentication (${user.email})`,
      module: 'Authentication',
      targetType: 'user',
      targetId: user.id,
      ipAddress: getClientIp(request),
    });

    let portalAccess = null;
    let subscriptionExpired = false;
    if (user.role !== 'super-admin' && user.schoolId) {
      const check = await enforceMongoTenantOperation(user.schoolId, 'read', user.role);
      if (
        !check.allowed &&
        [
          'SCHOOL_PENDING_APPROVAL',
          'SCHOOL_REJECTED',
          'SCHOOL_SUSPENDED',
          'SUBSCRIPTION_PENDING_PAYMENT',
          'SUBSCRIPTION_EXPIRED',
          'SUBSCRIPTION_BLOCKED',
        ].includes(check.code)
      ) {
        subscriptionExpired = check.code === 'SUBSCRIPTION_EXPIRED';
        portalAccess = {
          accessMode: 'blocked',
          blockReason: check.code,
          code: check.code,
          approvalStatus: check.approvalStatus || null,
          error: check.error,
          expiryDate: check.expiryDate || null,
          contactPhone: check.contactPhone || '03255960101',
          whatsappUrl: check.whatsappUrl || 'https://wa.me/923255960101',
        };
      } else if (check.subscription?.access) {
        portalAccess = check.subscription.access;
      }
    }

    const permState = await getEffectiveUserPermissions({
      userId: user.id,
      role: user.role,
      schoolId: user.schoolId,
      userDoc: user,
    });

    const response = NextResponse.json({
      success: true,
      token: session.token,
      expiresAt: session.expiresAt,
      user: {
        ...publicUserFromMongo(user),
        linkedStudentIds: permState.linkedStudentIds || [],
      },
      subscriptionExpired,
      portalAccess,
      schoolEnabledModules: permState.schoolEnabledModules,
      schoolDisabledModules: permState.schoolDisabledModules,
      effectivePermissions: permState.effectivePermissions,
      linkedStudentIds: permState.linkedStudentIds || [],
    });
    return attachSessionCookie(response, request, session.token, session.maxAgeSeconds);
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Sign in failed' }, { status: 500 });
  }
}
