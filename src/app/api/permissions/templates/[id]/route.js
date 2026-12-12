import { NextResponse } from 'next/server';
import { getMongoDb, getMongoSchoolById, enforceMongoTenantOperation, cleanDoc } from '@/lib/mongodb/repo';
import { requireSchoolScope, ROLE_LABELS } from '@/lib/server/auth';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import { MODULE_MAP, sanitizePermissionsMatrix } from '@/lib/permissions';
import {
  getSchoolFeatureEntitlement,
  recordPermissionAudit,
} from '@/lib/server/permissionGuard';

export const dynamic = 'force-dynamic';

export async function PATCH(request, context) {
  try {
    const { id } = await context.params;
    const tplId = safeString(id, 80);
    const body = sanitizePayload(await request.json()) || {};
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, body.schoolId || null, [
      'super-admin',
      'school-admin',
    ]);
    if (errorResponse) return errorResponse;

    const db = await getMongoDb();
    const existing = await db.collection('role_permission_templates').findOne({ id: tplId });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Template not found.' }, { status: 404 });
    }
    if (ctx.role !== 'super-admin' && existing.schoolId !== ctx.schoolId) {
      return NextResponse.json({ success: false, error: 'Cross-school access denied.' }, { status: 403 });
    }
    const targetSchoolId = existing.schoolId || schoolId;
    const check = await enforceMongoTenantOperation(targetSchoolId, 'write', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, error: check.error }, { status: check.status || 403 });
    }

    const [school, entitlement] = await Promise.all([
      getMongoSchoolById(targetSchoolId),
      getSchoolFeatureEntitlement(targetSchoolId),
    ]);

    const disabledSet = new Set(entitlement.disabledModules);
    if (body.permissions && typeof body.permissions === 'object') {
      for (const [modKey, modActions] of Object.entries(body.permissions)) {
        if (!MODULE_MAP[modKey]) continue;
        const anyTrue = modActions && typeof modActions === 'object' && Object.values(modActions).some((v) => v === true);
        if (anyTrue && disabledSet.has(modKey)) {
          return NextResponse.json(
            {
              success: false,
              code: 'MODULE_DISABLED_BY_MAIN_ADMIN',
              moduleKey: modKey,
              error: 'Cannot enable "' + MODULE_MAP[modKey].label + '" in template because it is disabled for your school by Main Admin.',
            },
            { status: 403 }
          );
        }
      }
    }

    const now = new Date().toISOString();
    const nextPerms = body.permissions
      ? sanitizePermissionsMatrix(body.permissions, existing.role, entitlement.enabledModules)
      : existing.permissions;
    const isDefault = body.isDefault !== undefined ? Boolean(body.isDefault) : Boolean(existing.isDefault);

    if (isDefault) {
      await db.collection('role_permission_templates').updateMany(
        { schoolId: targetSchoolId, role: existing.role, id: { $ne: tplId } },
        { $set: { isDefault: false, updatedAt: now } }
      );
    }

    const updated = {
      ...existing,
      name: body.name ? safeString(body.name, 120) : existing.name,
      description: body.description !== undefined ? safeString(body.description, 300) : existing.description,
      permissions: nextPerms,
      isDefault,
      updatedBy: ctx.userId,
      updatedAt: now,
    };

    await db.collection('role_permission_templates').updateOne({ id: tplId }, { $set: updated });
    await recordPermissionAudit({
      schoolId: targetSchoolId,
      schoolName: school?.name || '',
      actorCtx: ctx,
      targetRole: existing.role,
      changedModule: 'multiple',
      actionType: 'update_role_template',
      previousPermission: existing.permissions,
      newPermission: nextPerms,
      summary: 'Updated role permission template "' + updated.name + '" (' + (ROLE_LABELS[existing.role] || existing.role) + ')',
    });

    return NextResponse.json({ success: true, template: cleanDoc(updated) });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update template.' }, { status: 500 });
  }
}

export async function DELETE(request, context) {
  try {
    const { id } = await context.params;
    const tplId = safeString(id, 80);
    const { ctx, errorResponse } = requireSchoolScope(request, null, ['super-admin', 'school-admin']);
    if (errorResponse) return errorResponse;

    const db = await getMongoDb();
    const existing = await db.collection('role_permission_templates').findOne({ id: tplId });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Template not found.' }, { status: 404 });
    }
    if (ctx.role !== 'super-admin' && existing.schoolId !== ctx.schoolId) {
      return NextResponse.json({ success: false, error: 'Cross-school access denied.' }, { status: 403 });
    }
    if (existing.isDefault) {
      return NextResponse.json(
        { success: false, error: 'Cannot delete the active default role template.' },
        { status: 400 }
      );
    }
    await db.collection('role_permission_templates').deleteOne({ id: tplId });
    return NextResponse.json({ success: true });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to delete template.' }, { status: 500 });
  }
}
