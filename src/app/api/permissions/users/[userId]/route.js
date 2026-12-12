import { NextResponse } from 'next/server';
import {
  getMongoDb,
  getMongoSchoolById,
  enforceMongoTenantOperation,
  publicUserFromMongo,
  cleanDoc,
} from '@/lib/mongodb/repo';
import { requireSchoolScope, ROLE_LABELS } from '@/lib/server/auth';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import {
  MODULE_MAP,
  SCHOOL_CONFIGURABLE_ROLES,
  isRoleEligibleForModule,
  sanitizePermissionsMatrix,
} from '@/lib/permissions';
import {
  ensurePermissionIndexes,
  getSchoolFeatureEntitlement,
  getEffectiveUserPermissions,
  recordPermissionAudit,
} from '@/lib/server/permissionGuard';

export const dynamic = 'force-dynamic';

async function loadTargetUser(db, userId) {
  return db.collection('users').findOne({ id: userId }, { projection: { passwordHash: 0 } });
}

export async function GET(request, context) {
  try {
    const { userId } = await context.params;
    const safeUserId = safeString(userId, 80);
    const { searchParams } = new URL(request.url);
    const { ctx, schoolId, errorResponse } = requireSchoolScope(
      request,
      searchParams.get('schoolId'),
      ['super-admin', 'school-admin']
    );
    if (errorResponse) return errorResponse;

    await ensurePermissionIndexes();
    const db = await getMongoDb();
    const targetUser = await loadTargetUser(db, safeUserId);
    if (!targetUser) {
      return NextResponse.json({ success: false, error: 'User not found.' }, { status: 404 });
    }
    if (ctx.role !== 'super-admin' && targetUser.schoolId !== ctx.schoolId) {
      return NextResponse.json({ success: false, error: 'Cross-school access denied.' }, { status: 403 });
    }
    const targetSchoolId = targetUser.schoolId || schoolId;
    const check = await enforceMongoTenantOperation(targetSchoolId, 'read', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, error: check.error }, { status: check.status || 403 });
    }

    const eff = await getEffectiveUserPermissions({
      userId: targetUser.id,
      role: targetUser.role,
      schoolId: targetSchoolId,
      userDoc: targetUser,
    });

    return NextResponse.json(
      {
        success: true,
        user: { ...publicUserFromMongo(targetUser), linkedStudentIds: eff.linkedStudentIds },
        ...eff,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load user permissions.' }, { status: 500 });
  }
}

async function handleUpdate(request, context) {
  try {
    const { userId } = await context.params;
    const safeUserId = safeString(userId, 80);
    const body = sanitizePayload(await request.json()) || {};

    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, body.schoolId || null, [
      'super-admin',
      'school-admin',
    ]);
    if (errorResponse) return errorResponse;

    await ensurePermissionIndexes();
    const db = await getMongoDb();
    const targetUser = await loadTargetUser(db, safeUserId);
    if (!targetUser) {
      return NextResponse.json({ success: false, error: 'User account not found.' }, { status: 404 });
    }
    if (targetUser.role === 'super-admin') {
      return NextResponse.json({ success: false, error: 'Main Admin permissions cannot be modified.' }, { status: 403 });
    }
    if (ctx.role !== 'super-admin' && targetUser.schoolId !== ctx.schoolId) {
      return NextResponse.json({ success: false, error: 'Cross-school access denied.' }, { status: 403 });
    }
    if (ctx.role === 'school-admin' && targetUser.role === 'school-admin' && targetUser.id !== ctx.userId) {
      return NextResponse.json(
        { success: false, error: 'School Admin cannot modify another School Admin account.' },
        { status: 403 }
      );
    }
    if (!SCHOOL_CONFIGURABLE_ROLES.includes(targetUser.role)) {
      return NextResponse.json({ success: false, error: 'Unsupported role for permission configuration.' }, { status: 400 });
    }

    const targetSchoolId = targetUser.schoolId || schoolId;
    const writeCheck = await enforceMongoTenantOperation(targetSchoolId, 'write', ctx.role);
    if (!writeCheck.allowed) {
      return NextResponse.json({ success: false, error: writeCheck.error }, { status: writeCheck.status || 403 });
    }

    const [school, entitlement, before] = await Promise.all([
      getMongoSchoolById(targetSchoolId),
      getSchoolFeatureEntitlement(targetSchoolId),
      getEffectiveUserPermissions({
        userId: targetUser.id,
        role: targetUser.role,
        schoolId: targetSchoolId,
        userDoc: targetUser,
      }),
    ]);

    if (!school || school.status === 'deleted') {
      return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });
    }

    const action = safeString(body.action || 'update', 32).toLowerCase();
    const now = new Date().toISOString();

    // Update linked students for parent if passed
    let updatedLinkedStudentIds = targetUser.linkedStudentIds || [];
    if (Array.isArray(body.linkedStudentIds) && targetUser.role === 'parent') {
      const requestedIds = body.linkedStudentIds.map((s) => safeString(s, 80)).filter(Boolean);
      const validStudents = requestedIds.length
        ? await db
            .collection('students')
            .find({ schoolId: targetSchoolId, id: { $in: requestedIds } }, { projection: { id: 1 } })
            .toArray()
        : [];
      updatedLinkedStudentIds = validStudents.map((s) => s.id);
      await db.collection('users').updateOne(
        { id: targetUser.id, schoolId: targetSchoolId },
        { $set: { linkedStudentIds: updatedLinkedStudentIds, updatedAt: now } }
      );
    }

    if (action === 'reset') {
      await db.collection('user_permissions').deleteOne({ schoolId: targetSchoolId, userId: targetUser.id });
      const afterReset = await getEffectiveUserPermissions({
        userId: targetUser.id,
        role: targetUser.role,
        schoolId: targetSchoolId,
        userDoc: { ...targetUser, linkedStudentIds: updatedLinkedStudentIds },
      });
      await recordPermissionAudit({
        schoolId: targetSchoolId,
        schoolName: school.name,
        actorCtx: ctx,
        targetUserId: targetUser.id,
        targetUserName: targetUser.fullName || targetUser.name,
        targetRole: targetUser.role,
        changedModule: 'all',
        actionType: 'reset_to_school_default',
        previousPermission: before.effectivePermissions,
        newPermission: afterReset.effectivePermissions,
        summary: 'Reset permissions to school default for ' + (targetUser.fullName || targetUser.name),
      });
      return NextResponse.json({
        success: true,
        userId: targetUser.id,
        ...afterReset,
      });
    }

    if (action === 'copy') {
      const sourceUserId = safeString(body.sourceUserId || '', 80);
      if (!sourceUserId) {
        return NextResponse.json({ success: false, error: 'sourceUserId is required to copy permissions.' }, { status: 400 });
      }
      const sourceUser = await loadTargetUser(db, sourceUserId);
      if (!sourceUser || sourceUser.schoolId !== targetSchoolId) {
        return NextResponse.json({ success: false, error: 'Source user not found in this school.' }, { status: 404 });
      }
      const sourceEff = await getEffectiveUserPermissions({
        userId: sourceUser.id,
        role: sourceUser.role,
        schoolId: targetSchoolId,
        userDoc: sourceUser,
      });
      const copied = sanitizePermissionsMatrix(
        sourceEff.effectivePermissions,
        targetUser.role,
        entitlement.enabledModules
      );
      const doc = {
        id: before.rawUserPermissions?.id || 'uperm-' + targetSchoolId + '-' + targetUser.id,
        schoolId: targetSchoolId,
        userId: targetUser.id,
        role: targetUser.role,
        templateId: '',
        permissions: copied,
        customOverrides: {},
        restricted: false,
        updatedBy: ctx.userId,
        updatedByName: ctx.userName || ctx.email,
        updatedAt: now,
      };
      await db.collection('user_permissions').updateOne(
        { schoolId: targetSchoolId, userId: targetUser.id },
        { $set: doc, $setOnInsert: { createdAt: now } },
        { upsert: true }
      );
      await recordPermissionAudit({
        schoolId: targetSchoolId,
        schoolName: school.name,
        actorCtx: ctx,
        targetUserId: targetUser.id,
        targetUserName: targetUser.fullName || targetUser.name,
        targetRole: targetUser.role,
        changedModule: 'multiple',
        actionType: 'copy_permissions',
        previousPermission: before.effectivePermissions,
        newPermission: copied,
        summary: 'Copied permissions from ' + (sourceUser.fullName || sourceUser.name) + ' to ' + (targetUser.fullName || targetUser.name),
      });
      const afterCopy = await getEffectiveUserPermissions({
        userId: targetUser.id,
        role: targetUser.role,
        schoolId: targetSchoolId,
        userDoc: { ...targetUser, linkedStudentIds: updatedLinkedStudentIds },
      });
      return NextResponse.json({ success: true, userId: targetUser.id, ...afterCopy });
    }

    if (action === 'apply_template') {
      if (body.confirmed !== true) {
        return NextResponse.json(
          { success: false, code: 'CONFIRMATION_REQUIRED', error: 'Explicit confirmation is required before applying a template.' },
          { status: 400 }
        );
      }
      const templateId = safeString(body.templateId || '', 80);
      const tpl = await db.collection('role_permission_templates').findOne({ schoolId: targetSchoolId, id: templateId });
      if (!tpl) {
        return NextResponse.json({ success: false, error: 'Permission template not found.' }, { status: 404 });
      }
      const applied = sanitizePermissionsMatrix(tpl.permissions || {}, targetUser.role, entitlement.enabledModules);
      const doc = {
        id: before.rawUserPermissions?.id || 'uperm-' + targetSchoolId + '-' + targetUser.id,
        schoolId: targetSchoolId,
        userId: targetUser.id,
        role: targetUser.role,
        templateId: tpl.id,
        permissions: applied,
        customOverrides: {},
        restricted: false,
        updatedBy: ctx.userId,
        updatedByName: ctx.userName || ctx.email,
        updatedAt: now,
      };
      await db.collection('user_permissions').updateOne(
        { schoolId: targetSchoolId, userId: targetUser.id },
        { $set: doc, $setOnInsert: { createdAt: now } },
        { upsert: true }
      );
      await recordPermissionAudit({
        schoolId: targetSchoolId,
        schoolName: school.name,
        actorCtx: ctx,
        targetUserId: targetUser.id,
        targetUserName: targetUser.fullName || targetUser.name,
        targetRole: targetUser.role,
        changedModule: 'multiple',
        actionType: 'apply_template',
        previousPermission: before.effectivePermissions,
        newPermission: applied,
        summary: 'Applied template "' + tpl.name + '" to ' + (targetUser.fullName || targetUser.name),
      });
      const afterTpl = await getEffectiveUserPermissions({
        userId: targetUser.id,
        role: targetUser.role,
        schoolId: targetSchoolId,
        userDoc: { ...targetUser, linkedStudentIds: updatedLinkedStudentIds },
      });
      return NextResponse.json({ success: true, userId: targetUser.id, ...afterTpl });
    }

    // Standard granular update
    const incomingPerms = body.permissions;
    if (!incomingPerms || typeof incomingPerms !== 'object') {
      if (Array.isArray(body.linkedStudentIds) && targetUser.role === 'parent') {
        const afterChildLink = await getEffectiveUserPermissions({
          userId: targetUser.id,
          role: targetUser.role,
          schoolId: targetSchoolId,
          userDoc: { ...targetUser, linkedStudentIds: updatedLinkedStudentIds },
        });
        return NextResponse.json({ success: true, userId: targetUser.id, ...afterChildLink });
      }
      return NextResponse.json({ success: false, error: 'Permissions object is required.' }, { status: 400 });
    }

    const disabledSet = new Set(entitlement.disabledModules);
    for (const [modKey, modActions] of Object.entries(incomingPerms)) {
      if (!MODULE_MAP[modKey]) continue;
      if (!modActions || typeof modActions !== 'object') continue;
      const anyTrue = Object.values(modActions).some((v) => v === true);
      if (anyTrue && disabledSet.has(modKey)) {
        return NextResponse.json(
          {
            success: false,
            code: 'MODULE_DISABLED_BY_MAIN_ADMIN',
            moduleKey: modKey,
            error: 'Cannot grant "' + MODULE_MAP[modKey].label + '" because it is disabled for your school by the Main Admin.',
          },
          { status: 403 }
        );
      }
      if (anyTrue && !isRoleEligibleForModule(targetUser.role, modKey)) {
        return NextResponse.json(
          {
            success: false,
            code: 'ROLE_INELIGIBLE',
            moduleKey: modKey,
            error: 'Role "' + (ROLE_LABELS[targetUser.role] || targetUser.role) + '" is not eligible for "' + MODULE_MAP[modKey].label + '".',
          },
          { status: 403 }
        );
      }
    }

    const sanitized = sanitizePermissionsMatrix(incomingPerms, targetUser.role, entitlement.enabledModules);
    const doc = {
      id: before.rawUserPermissions?.id || 'uperm-' + targetSchoolId + '-' + targetUser.id,
      schoolId: targetSchoolId,
      userId: targetUser.id,
      role: targetUser.role,
      templateId: safeString(body.templateId || '', 80),
      permissions: sanitized,
      customOverrides: {},
      restricted: Boolean(body.restricted),
      updatedBy: ctx.userId,
      updatedByName: ctx.userName || ctx.email,
      updatedAt: now,
    };

    await db.collection('user_permissions').updateOne(
      { schoolId: targetSchoolId, userId: targetUser.id },
      { $set: doc, $setOnInsert: { createdAt: now } },
      { upsert: true }
    );

    const changedModules = Object.keys(sanitized).filter(
      (k) => JSON.stringify(before.effectivePermissions?.[k] || {}) !== JSON.stringify(sanitized[k] || {})
    );

    await recordPermissionAudit({
      schoolId: targetSchoolId,
      schoolName: school.name,
      actorCtx: ctx,
      targetUserId: targetUser.id,
      targetUserName: targetUser.fullName || targetUser.name,
      targetRole: targetUser.role,
      changedModule: changedModules.length === 1 ? changedModules[0] : changedModules.length > 1 ? 'multiple' : 'none',
      actionType: 'user_permission_update',
      previousPermission: before.effectivePermissions,
      newPermission: sanitized,
      summary:
        'Updated permissions for ' +
        (targetUser.fullName || targetUser.name) +
        ' (' +
        (ROLE_LABELS[targetUser.role] || targetUser.role) +
        '): ' +
        (changedModules.length > 0 ? changedModules.join(', ') : 'saved'),
    });

    const after = await getEffectiveUserPermissions({
      userId: targetUser.id,
      role: targetUser.role,
      schoolId: targetSchoolId,
      userDoc: { ...targetUser, linkedStudentIds: updatedLinkedStudentIds },
    });

    return NextResponse.json({
      success: true,
      userId: targetUser.id,
      ...after,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update user permissions.' },
      { status: 500 }
    );
  }
}

export async function PUT(request, context) {
  return handleUpdate(request, context);
}

export async function PATCH(request, context) {
  return handleUpdate(request, context);
}
