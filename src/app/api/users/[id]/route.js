import { NextResponse } from 'next/server';
import {
  findOneDoc,
  patchDoc,
  deleteOneDoc,
  deleteManyDocs,
  enforceMongoTenantOperation,
  appendMongoAuditLog,
  publicUserFromMongo,
  getMongoSchoolById,
} from '@/lib/mongodb/repo';
import {
  requireRole,
  isPrimaryMainAdminEmail,
  hashPassword,
  SCHOOL_ADMIN_MANAGEABLE_ROLES,
  ROLE_LABELS,
} from '@/lib/server/auth';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';

export const dynamic = 'force-dynamic';

export async function PATCH(request, context) {
  try {
    const { ctx, errorResponse } = requireRole(request, ['super-admin', 'school-admin']);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const safeId = safeString(id, 80);
    const existing = await findOneDoc('users', { id: safeId }, { includeSensitive: true });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'User account not found.' }, { status: 404 });
    }

    if (ctx.role === 'school-admin') {
      if (existing.schoolId !== ctx.schoolId) {
        return NextResponse.json({ success: false, error: 'Cross-tenant access denied.' }, { status: 403 });
      }
      if (!SCHOOL_ADMIN_MANAGEABLE_ROLES.includes(existing.role)) {
        return NextResponse.json(
          { success: false, error: 'School Admin can only manage Principal, Teacher, and Parent accounts.' },
          { status: 403 }
        );
      }
      const writeCheck = await enforceMongoTenantOperation(ctx.schoolId, 'write', ctx.role);
      if (!writeCheck.allowed) {
        return NextResponse.json({ success: false, code: writeCheck.code, error: writeCheck.error }, { status: writeCheck.status || 403 });
      }
    }

    if (existing.isPrimaryOwner || existing.role === 'super-admin' || isPrimaryMainAdminEmail(existing.email)) {
      return NextResponse.json({ success: false, error: 'Primary Main Admin account cannot be modified here.' }, { status: 403 });
    }

    const body = sanitizePayload(await request.json()) || {};
    const now = new Date().toISOString();
    const patch = { updatedAt: now };

    if (body.fullName !== undefined || body.name !== undefined) {
      const nextName = safeString(body.fullName ?? body.name, 120);
      if (nextName.length < 2) {
        return NextResponse.json({ success: false, error: 'Full name must be at least 2 characters.' }, { status: 400 });
      }
      patch.fullName = nextName;
      patch.name = nextName;
    }
    if (body.phone !== undefined) patch.phone = safeString(body.phone, 40);
    if (body.designation !== undefined) patch.designation = safeString(body.designation, 100);

    if (body.role !== undefined) {
      const nextRole = safeString(body.role, 32).toLowerCase();
      if (nextRole === 'super-admin') {
        return NextResponse.json({ success: false, error: 'Cannot assign Main Admin role.' }, { status: 403 });
      }
      if (ctx.role === 'school-admin' && !SCHOOL_ADMIN_MANAGEABLE_ROLES.includes(nextRole)) {
        return NextResponse.json(
          { success: false, error: 'School Admin can only assign Principal, Teacher, or Parent roles.' },
          { status: 403 }
        );
      }
      patch.role = nextRole;
    }

    let revoke = false;
    if (body.isActive !== undefined) {
      patch.isActive = Boolean(body.isActive);
      if (!patch.isActive) revoke = true;
    }
    if (body.newPassword && String(body.newPassword).length > 0) {
      const pwd = String(body.newPassword);
      if (pwd.length < 8) {
        return NextResponse.json({ success: false, error: 'New password must be at least 8 characters long.' }, { status: 400 });
      }
      patch.passwordHash = hashPassword(pwd);
      patch.mustChangePassword = true;
      patch.passwordChangedAt = now;
      revoke = true;
    }

    const updated = await patchDoc('users', { id: safeId }, patch);
    if (revoke) {
      await deleteManyDocs('sessions', { userId: safeId });
    }

    const school = await getMongoSchoolById(existing.schoolId);
    await appendMongoAuditLog({
      schoolId: existing.schoolId,
      schoolName: school?.name || 'School',
      actorId: ctx.userId,
      actorName: ctx.userName || ctx.email,
      actorRole: ROLE_LABELS[ctx.role] || ctx.role,
      action: `Updated user account ${existing.email}${patch.passwordHash ? ' (reset password)' : ''}`,
      module: 'User Management',
      targetType: 'user',
      targetId: safeId,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({
      success: true,
      user: { ...publicUserFromMongo({ ...updated, passwordHash: patch.passwordHash || existing.passwordHash }), phone: updated?.phone || '' },
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update user' }, { status: 500 });
  }
}

export async function DELETE(request, context) {
  try {
    const { ctx, errorResponse } = requireRole(request, ['super-admin', 'school-admin']);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const safeId = safeString(id, 80);
    const existing = await findOneDoc('users', { id: safeId });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'User account not found.' }, { status: 404 });
    }
    if (existing.isPrimaryOwner || existing.role === 'super-admin' || isPrimaryMainAdminEmail(existing.email)) {
      return NextResponse.json({ success: false, error: 'Primary Main Admin account cannot be deleted.' }, { status: 403 });
    }
    if (ctx.role === 'school-admin') {
      if (existing.schoolId !== ctx.schoolId || !SCHOOL_ADMIN_MANAGEABLE_ROLES.includes(existing.role)) {
        return NextResponse.json(
          { success: false, error: 'School Admin can only delete Principal, Teacher, and Parent accounts in their own school.' },
          { status: 403 }
        );
      }
      const writeCheck = await enforceMongoTenantOperation(ctx.schoolId, 'write', ctx.role);
      if (!writeCheck.allowed) {
        return NextResponse.json({ success: false, code: writeCheck.code, error: writeCheck.error }, { status: writeCheck.status || 403 });
      }
    }

    await Promise.all([
      deleteOneDoc('users', { id: safeId }),
      deleteManyDocs('sessions', { userId: safeId }),
    ]);

    const school = await getMongoSchoolById(existing.schoolId);
    await appendMongoAuditLog({
      schoolId: existing.schoolId,
      schoolName: school?.name || 'School',
      actorId: ctx.userId,
      actorName: ctx.userName || ctx.email,
      actorRole: ROLE_LABELS[ctx.role] || ctx.role,
      action: `Deleted ${existing.role} account ${existing.email}`,
      module: 'User Management',
      severity: 'warning',
      targetType: 'user',
      targetId: safeId,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, deletedId: safeId });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to delete user' }, { status: 500 });
  }
}
