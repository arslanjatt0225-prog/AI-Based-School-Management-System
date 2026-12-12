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
  buildDefaultRolePermissions,
  sanitizePermissionsMatrix,
} from '@/lib/permissions';
import {
  ensurePermissionIndexes,
  ensureSchoolDefaultRoleTemplates,
  getSchoolFeatureEntitlement,
  getEffectiveUserPermissions,
  recordPermissionAudit,
} from '@/lib/server/permissionGuard';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const { ctx, schoolId, errorResponse } = requireSchoolScope(
    request,
    searchParams.get('schoolId'),
    ['super-admin', 'school-admin']
  );
  if (errorResponse) return errorResponse;
  if (!schoolId || schoolId === 'platform') {
    return NextResponse.json({ success: false, error: 'School selection required.' }, { status: 400 });
  }
  const check = await enforceMongoTenantOperation(schoolId, 'read', ctx.role);
  if (!check.allowed) {
    return NextResponse.json({ success: false, error: check.error }, { status: check.status || 403 });
  }
  const templates = await ensureSchoolDefaultRoleTemplates(schoolId);
  return NextResponse.json({ success: true, templates });
}

export async function POST(request) {
  try {
    const body = sanitizePayload(await request.json()) || {};
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, body.schoolId || null, [
      'super-admin',
      'school-admin',
    ]);
    if (errorResponse) return errorResponse;
    if (!schoolId || schoolId === 'platform') {
      return NextResponse.json({ success: false, error: 'School selection required.' }, { status: 400 });
    }
    const writeCheck = await enforceMongoTenantOperation(schoolId, 'write', ctx.role);
    if (!writeCheck.allowed) {
      return NextResponse.json({ success: false, error: writeCheck.error }, { status: writeCheck.status || 403 });
    }

    await ensurePermissionIndexes();
    const db = await getMongoDb();
    const [school, entitlement] = await Promise.all([
      getMongoSchoolById(schoolId),
      getSchoolFeatureEntitlement(schoolId),
    ]);
    if (!school || school.status === 'deleted') {
      return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });
    }

    // Apply existing template to all users of that role (explicit confirmation required)
    if (body.action === 'apply_to_role') {
      if (body.confirmed !== true) {
        return NextResponse.json(
          {
            success: false,
            code: 'CONFIRMATION_REQUIRED',
            error: 'Explicit confirmation is required before applying a template to all users of a role.',
          },
          { status: 400 }
        );
      }
      const templateId = safeString(body.templateId || '', 80);
      const tpl = await db.collection('role_permission_templates').findOne({ schoolId, id: templateId });
      if (!tpl) {
        return NextResponse.json({ success: false, error: 'Template not found.' }, { status: 404 });
      }
      if (ctx.role === 'school-admin' && tpl.role === 'school-admin') {
        return NextResponse.json(
          { success: false, error: 'School Admin cannot bulk-overwrite School Admin permissions.' },
          { status: 403 }
        );
      }

      const roleUsers = await db
        .collection('users')
        .find({ schoolId, role: tpl.role }, { projection: { passwordHash: 0 } })
        .toArray();
      const sanitized = sanitizePermissionsMatrix(tpl.permissions || {}, tpl.role, entitlement.enabledModules);
      const now = new Date().toISOString();

      for (const u of roleUsers) {
        const before = await getEffectiveUserPermissions({ userId: u.id, role: u.role, schoolId, userDoc: u });
        await db.collection('user_permissions').updateOne(
          { schoolId, userId: u.id },
          {
            $set: {
              id: before.rawUserPermissions?.id || `uperm-${schoolId}-${u.id}`,
              schoolId,
              userId: u.id,
              role: u.role,
              templateId: tpl.id,
              permissions: sanitized,
              customOverrides: {},
              restricted: false,
              updatedBy: ctx.userId,
              updatedByName: ctx.userName || ctx.email,
              updatedAt: now,
            },
            $setOnInsert: { createdAt: now },
          },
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
          actionType: 'apply_role_template',
          previousPermission: before.effectivePermissions,
          newPermission: sanitized,
          summary: `Applied template "${tpl.name}" to ${u.fullName || u.name} (${ROLE_LABELS[u.role] || u.role})`,
        });
      }

      return NextResponse.json({
        success: true,
        appliedCount: roleUsers.length,
        template: cleanDoc(tpl),
      });
    }

    // Create or update a RolePermissionTemplate
    const role = safeString(body.role || '', 32).toLowerCase();
    if (!SCHOOL_CONFIGURABLE_ROLES.includes(role)) {
      return NextResponse.json(
        { success: false, error: 'Role must be one of: school-admin, principal, teacher, parent.' },
        { status: 400 }
      );
    }

    const name = safeString(body.name || '', 120);
    if (!name || name.length < 2) {
      return NextResponse.json({ success: false, error: 'Template name is required.' }, { status: 400 });
    }

    const disabledSet = new Set(entitlement.disabledModules);
    const incomingPerms = body.permissions || buildDefaultRolePermissions(role);
    for (const [modKey, modActions] of Object.entries(incomingPerms)) {
      if (!MODULE_MAP[modKey]) continue;
      const anyTrue = modActions && typeof modActions === 'object' && Object.values(modActions).some((v) => v === true);
      if (anyTrue && disabledSet.has(modKey)) {
        return NextResponse.json(
          {
            success: false,
            code: 'MODULE_DISABLED_BY_MAIN_ADMIN',
            moduleKey: modKey,
            error: `Cannot enable "${MODULE_MAP[modKey].label}" in template because it is disabled for your school by Main Admin.`,
          },
          { status: 403 }
        );
      }
    }

    const sanitizedPerms = sanitizePermissionsMatrix(incomingPerms, role, entitlement.enabledModules);
    const now = new Date().toISOString();
    const id = body.id ? safeString(body.id, 80) : `ptpl-${schoolId}-${role}-${Date.now()}`;
    const isDefault = Boolean(body.isDefault);

    if (isDefault) {
      await db.collection('role_permission_templates').updateMany(
        { schoolId, role, id: { $ne: id } },
        { $set: { isDefault: false, updatedAt: now } }
      );
    }

    const doc = {
      id,
      schoolId,
      name,
      role,
      description: safeString(body.description || '', 300),
      permissions: sanitizedPerms,
      isDefault,
      updatedBy: ctx.userId,
      updatedAt: now,
    };

    await db.collection('role_permission_templates').updateOne(
      { id, schoolId },
      { $set: doc, $setOnInsert: { createdAt: now } },
      { upsert: true }
    );

    await recordPermissionAudit({
      schoolId,
      schoolName: school.name,
      actorCtx: ctx,
      targetRole: role,
      changedModule: 'multiple',
      actionType: 'save_role_template',
      newPermission: sanitizedPerms,
      summary: `Saved role permission template "${name}" for ${ROLE_LABELS[role] || role}`,
    });

    return NextResponse.json({ success: true, template: cleanDoc(doc) }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to save role permission template.' },
      { status: 500 }
    );
  }
}
