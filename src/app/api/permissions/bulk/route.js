import { NextResponse } from 'next/server';
import {
  getMongoDb,
  getMongoSchoolById,
  enforceMongoTenantOperation,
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

export async function POST(request) {
  try {
    const body = sanitizePayload(await request.json()) || {};
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, body.schoolId || null, [
      'super-admin',
      'school-admin',
    ]);
    if (errorResponse) return errorResponse;

    if (!schoolId || schoolId === 'platform') {
      return NextResponse.json({ success: false, error: 'Target school is required.' }, { status: 400 });
    }

    const writeCheck = await enforceMongoTenantOperation(schoolId, 'write', ctx.role);
    if (!writeCheck.allowed) {
      return NextResponse.json({ success: false, error: writeCheck.error }, { status: writeCheck.status || 403 });
    }

    await ensurePermissionIndexes();
    const db = await getMongoDb();
    const userIds = Array.isArray(body.userIds)
      ? body.userIds.map((x) => safeString(x, 80)).filter(Boolean)
      : [];

    if (userIds.length === 0) {
      return NextResponse.json({ success: false, error: 'Select at least one user account.' }, { status: 400 });
    }

    const mode = safeString(body.mode || 'replace', 32).toLowerCase();
    const [school, entitlement, targetUsers] = await Promise.all([
      getMongoSchoolById(schoolId),
      getSchoolFeatureEntitlement(schoolId),
      db
        .collection('users')
        .find({ schoolId, id: { $in: userIds } }, { projection: { passwordHash: 0 } })
        .toArray(),
    ]);

    if (!school || school.status === 'deleted') {
      return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });
    }
    if (targetUsers.length === 0) {
      return NextResponse.json({ success: false, error: 'No matching users found in this school.' }, { status: 404 });
    }

    // Disallow School Admin editing super-admin or other school-admin accounts in bulk
    for (const u of targetUsers) {
      if (u.role === 'super-admin') {
        return NextResponse.json({ success: false, error: 'Main Admin permissions cannot be modified.' }, { status: 403 });
      }
      if (ctx.role === 'school-admin' && u.role === 'school-admin' && u.id !== ctx.userId) {
        return NextResponse.json(
          { success: false, error: 'School Admin cannot modify permissions of another School Admin.' },
          { status: 403 }
        );
      }
    }

    const disabledSet = new Set(entitlement.disabledModules);
    let templateDoc = null;

    if (mode === 'template') {
      if (body.confirmed !== true) {
        return NextResponse.json(
          { success: false, code: 'CONFIRMATION_REQUIRED', error: 'Explicit confirmation is required before applying a permission template.' },
          { status: 400 }
        );
      }
      const tplId = safeString(body.templateId || '', 80);
      templateDoc = await db.collection('role_permission_templates').findOne({ schoolId, id: tplId });
      if (!templateDoc) {
        return NextResponse.json({ success: false, error: 'Role permission template not found.' }, { status: 404 });
      }
    } else if (mode === 'merge' || mode === 'replace') {
      const incoming = body.permissions;
      if (!incoming || typeof incoming !== 'object') {
        return NextResponse.json({ success: false, error: 'Permissions payload is required.' }, { status: 400 });
      }
      for (const [modKey, modActions] of Object.entries(incoming)) {
        if (!MODULE_MAP[modKey]) continue;
        const anyEnabled = modActions && typeof modActions === 'object' && Object.values(modActions).some((v) => v === true);
        if (anyEnabled && disabledSet.has(modKey)) {
          return NextResponse.json(
            {
              success: false,
              code: 'MODULE_DISABLED_BY_MAIN_ADMIN',
              moduleKey: modKey,
              error: `Cannot enable "${MODULE_MAP[modKey].label}" because it is disabled for your school by the Main Admin.`,
            },
            { status: 403 }
          );
        }
      }
    }

    const now = new Date().toISOString();
    const updatedResults = [];

    for (const u of targetUsers) {
      if (!SCHOOL_CONFIGURABLE_ROLES.includes(u.role)) continue;
      const before = await getEffectiveUserPermissions({ userId: u.id, role: u.role, schoolId, userDoc: u });

      let candidateMatrix = before.effectivePermissions;
      let nextTemplateId = before.templateId || '';

      if (mode === 'template' && templateDoc) {
        if (templateDoc.role !== u.role) {
          continue; // Only apply role template to matching role users
        }
        candidateMatrix = templateDoc.permissions || {};
        nextTemplateId = templateDoc.id;
      } else if (mode === 'merge') {
        const merged = JSON.parse(JSON.stringify(before.effectivePermissions || {}));
        for (const [modKey, modActions] of Object.entries(body.permissions || {})) {
          if (!MODULE_MAP[modKey] || !isRoleEligibleForModule(u.role, modKey)) continue;
          merged[modKey] = { ...(merged[modKey] || {}), ...(modActions || {}) };
        }
        candidateMatrix = merged;
      } else if (mode === 'replace') {
        candidateMatrix = body.permissions || {};
      } else if (mode === 'reset') {
        await db.collection('user_permissions').deleteOne({ schoolId, userId: u.id });
        const afterReset = await getEffectiveUserPermissions({ userId: u.id, role: u.role, schoolId, userDoc: u });
        await recordPermissionAudit({
          schoolId,
          schoolName: school.name,
          actorCtx: ctx,
          targetUserId: u.id,
          targetUserName: u.fullName || u.name,
          targetRole: u.role,
          changedModule: 'all',
          actionType: 'bulk_reset_default',
          previousPermission: before.effectivePermissions,
          newPermission: afterReset.effectivePermissions,
          summary: `Reset permissions to school default for ${u.fullName || u.name} (${ROLE_LABELS[u.role] || u.role})`,
        });
        updatedResults.push({ userId: u.id, effectivePermissions: afterReset.effectivePermissions });
        continue;
      }

      const sanitized = sanitizePermissionsMatrix(candidateMatrix, u.role, entitlement.enabledModules);
      const doc = {
        id: before.rawUserPermissions?.id || `uperm-${schoolId}-${u.id}`,
        schoolId,
        userId: u.id,
        role: u.role,
        templateId: nextTemplateId,
        permissions: sanitized,
        customOverrides: {},
        restricted: Boolean(body.restricted),
        updatedBy: ctx.userId,
        updatedByName: ctx.userName || ctx.email,
        updatedAt: now,
      };
      await db.collection('user_permissions').updateOne(
        { schoolId, userId: u.id },
        { $set: doc, $setOnInsert: { createdAt: now } },
        { upsert: true }
      );
      await recordPermissionAudit({
        schoolId,
        schoolName: school.name,
        actorCtx: ctx,
        targetUserId: u.id,
        targetUserName: u.fullName || u.name,
        targetRole: u.role,
        changedModule: 'multiple',
        actionType: mode === 'template' ? 'bulk_apply_template' : 'bulk_permission_update',
        previousPermission: before.effectivePermissions,
        newPermission: sanitized,
        summary: `Bulk ${mode} permissions updated for ${u.fullName || u.name} (${ROLE_LABELS[u.role] || u.role})`,
      });
      updatedResults.push({ userId: u.id, effectivePermissions: sanitized });
    }

    return NextResponse.json({
      success: true,
      updatedCount: updatedResults.length,
      results: updatedResults.map(cleanDoc),
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to apply bulk permissions.' },
      { status: 500 }
    );
  }
}
