import { NextResponse } from 'next/server';
import {
  getMongoDb,
  findOneDoc,
  patchDoc,
  deleteOneDoc,
  deleteManyDocs,
  getMongoSchoolById,
  appendMongoAuditLog,
  publicUserFromMongo,
} from '@/lib/mongodb/repo';
import { sanitizePayload, safeString, escapeRegex } from '@/lib/mongodb/tenantScope';
import { requireSuperAdmin, isPrimaryMainAdminEmail, hashPassword, VALID_ROLES } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function PATCH(request, context) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const safeId = safeString(id, 80);
    const existing = await findOneDoc('users', { id: safeId }, { includeSensitive: true });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'User account not found.' }, { status: 404 });
    }

    const body = sanitizePayload(await request.json()) || {};
    const now = new Date().toISOString();
    const patch = { updatedAt: now };
    const actions = [];

    if (body.fullName !== undefined || body.name !== undefined) {
      const nextName = safeString(body.fullName ?? body.name, 120);
      if (nextName.length < 2) {
        return NextResponse.json({ success: false, error: 'Full name must be at least 2 characters.' }, { status: 400 });
      }
      patch.fullName = nextName;
      patch.name = nextName;
      actions.push('updated profile');
    }

    const isPrimaryTarget = Boolean(
      existing.isPrimaryOwner || existing.role === 'super-admin' || isPrimaryMainAdminEmail(existing.email)
    );

    if (body.email !== undefined) {
      const nextEmail = safeString(body.email, 160).toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail)) {
        return NextResponse.json({ success: false, error: 'Invalid email address.' }, { status: 400 });
      }
      if (nextEmail !== String(existing.email || '').toLowerCase()) {
        if (isPrimaryTarget) {
          return NextResponse.json(
            { success: false, error: 'The primary Main Admin email address cannot be reassigned.' },
            { status: 403 }
          );
        }
        if (isPrimaryMainAdminEmail(nextEmail)) {
          return NextResponse.json(
            { success: false, error: 'This email is reserved for the primary Main Admin account.' },
            { status: 409 }
          );
        }
        const db = await getMongoDb();
        const dup = await db.collection('users').findOne({
          id: { $ne: safeId },
          email: new RegExp(`^${escapeRegex(nextEmail)}$`, 'i'),
        });
        if (dup) {
          return NextResponse.json({ success: false, error: 'Another user already uses this email.' }, { status: 409 });
        }
        patch.email = nextEmail;
        actions.push(`changed email to ${nextEmail}`);
      }
    }

    if (body.role !== undefined && VALID_ROLES.includes(body.role)) {
      if (isPrimaryTarget && body.role !== 'super-admin') {
        return NextResponse.json(
          { success: false, error: 'The primary Main Admin role cannot be downgraded.' },
          { status: 403 }
        );
      }
      if (!isPrimaryTarget && body.role === 'super-admin') {
        return NextResponse.json(
          { success: false, error: 'Promoting another user to Main Admin is not allowed. Only one primary owner account may exist.' },
          { status: 403 }
        );
      }
      if (body.role !== existing.role) {
        patch.role = body.role;
        actions.push(`changed role to ${body.role}`);
      }
    }

    if (body.schoolId !== undefined) {
      const nextSchoolId = safeString(body.schoolId, 64);
      const sch = await getMongoSchoolById(nextSchoolId);
      if (!sch || sch.status === 'deleted') {
        return NextResponse.json({ success: false, error: 'Target school not found.' }, { status: 404 });
      }
      patch.schoolId = nextSchoolId;
      actions.push(`assigned to school ${sch.code || nextSchoolId}`);
    }

    if (body.designation !== undefined) patch.designation = safeString(body.designation, 100);
    if (body.phone !== undefined) patch.phone = safeString(body.phone, 40);

    let sessionsRevoked = false;
    if (body.isActive !== undefined) {
      const nextActive = Boolean(body.isActive);
      if ((safeId === ctx.userId || isPrimaryTarget) && !nextActive) {
        return NextResponse.json(
          { success: false, error: 'The primary Main Admin account cannot be suspended or deactivated.' },
          { status: 403 }
        );
      }
      patch.isActive = nextActive;
      actions.push(nextActive ? 'activated account' : 'suspended account');
      if (!nextActive) sessionsRevoked = true;
    }

    if (body.newPassword !== undefined && String(body.newPassword).length > 0) {
      const nextPwd = String(body.newPassword);
      if (nextPwd.length < 8) {
        return NextResponse.json({ success: false, error: 'New password must be at least 8 characters long.' }, { status: 400 });
      }
      patch.passwordHash = hashPassword(nextPwd);
      patch.passwordChangedAt = now;
      patch.passwordChangedBy = ctx.userName;
      sessionsRevoked = true;
      actions.push('reset password & revoked old sessions');
    }

    const updated = await patchDoc('users', { id: safeId }, patch);
    if (sessionsRevoked) {
      await deleteManyDocs('sessions', { userId: safeId });
    }

    const school = await getMongoSchoolById(patch.schoolId || existing.schoolId);
    const auditLog = await appendMongoAuditLog({
      schoolId: patch.schoolId || existing.schoolId || 'platform',
      schoolName: school?.name || 'Platform',
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: 'Super Admin',
      action: `Updated account ${updated?.email || existing.email}: ${actions.join(', ') || 'saved details'}`,
      module: 'Admin Management',
      severity: sessionsRevoked ? 'warning' : 'info',
      targetType: 'user',
      targetId: safeId,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({
      success: true,
      user: {
        ...publicUserFromMongo({ ...updated, passwordHash: patch.passwordHash || existing.passwordHash }),
        phone: updated?.phone || '',
        lastLoginAt: updated?.lastLoginAt || null,
        createdAt: updated?.createdAt || null,
        updatedAt: updated?.updatedAt || now,
      },
      sessionsRevoked,
      auditLog,
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update account' }, { status: 500 });
  }
}

export async function DELETE(request, context) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const safeId = safeString(id, 80);
    if (safeId === ctx.userId) {
      return NextResponse.json({ success: false, error: 'You cannot delete your own active Super Admin account.' }, { status: 400 });
    }

    const existing = await findOneDoc('users', { id: safeId });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'User account not found.' }, { status: 404 });
    }
    if (existing.isPrimaryOwner || existing.role === 'super-admin' || isPrimaryMainAdminEmail(existing.email)) {
      return NextResponse.json(
        { success: false, error: 'The primary Main Admin account cannot be deleted.' },
        { status: 403 }
      );
    }

    await Promise.all([
      deleteOneDoc('users', { id: safeId }),
      deleteManyDocs('sessions', { userId: safeId }),
    ]);

    const school = await getMongoSchoolById(existing.schoolId);
    const auditLog = await appendMongoAuditLog({
      schoolId: existing.schoolId || 'platform',
      schoolName: school?.name || 'Platform',
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: 'Super Admin',
      action: `Deleted ${existing.role} account ${existing.fullName || existing.name} (${existing.email})`,
      module: 'Admin Management',
      severity: 'warning',
      targetType: 'user',
      targetId: safeId,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, deletedId: safeId, auditLog });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to delete account' }, { status: 500 });
  }
}
