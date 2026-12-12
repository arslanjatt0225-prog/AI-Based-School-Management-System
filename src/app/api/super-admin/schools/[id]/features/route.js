import { NextResponse } from 'next/server';
import { requireSuperAdmin } from '@/lib/server/auth';
import { getMongoDb, getMongoSchoolById, cleanDoc } from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import { SYSTEM_MODULES, ALL_MODULE_KEYS } from '@/lib/permissions';
import {
  getSchoolFeatureEntitlement,
  updateSchoolFeatureEntitlement,
} from '@/lib/server/permissionGuard';

export const dynamic = 'force-dynamic';

export async function GET(request, context) {
  const { errorResponse } = requireSuperAdmin(request);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const schoolId = safeString(id, 64);
    const school = await getMongoSchoolById(schoolId);
    if (!school || school.status === 'deleted') {
      return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });
    }
    const db = await getMongoDb();
    const [entitlement, auditLogsRaw] = await Promise.all([
      getSchoolFeatureEntitlement(schoolId),
      db
        .collection('permission_audit_logs')
        .find({ schoolId, actionType: 'school_entitlement_update' })
        .sort({ createdAt: -1 })
        .limit(50)
        .toArray(),
    ]);

    return NextResponse.json(
      {
        success: true,
        school: { id: school.id, name: school.name, code: school.code },
        catalog: SYSTEM_MODULES,
        entitlement,
        auditLogs: auditLogsRaw.map(cleanDoc),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load school feature entitlements.' },
      { status: 500 }
    );
  }
}

export async function PATCH(request, context) {
  const { ctx, errorResponse } = requireSuperAdmin(request);
  if (errorResponse) return errorResponse;

  try {
    const { id } = await context.params;
    const schoolId = safeString(id, 64);
    const school = await getMongoSchoolById(schoolId);
    if (!school || school.status === 'deleted') {
      return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });
    }

    const body = sanitizePayload(await request.json()) || {};
    const validSet = new Set(ALL_MODULE_KEYS);
    let nextEnabledModules = null;

    if (Array.isArray(body.enabledModules)) {
      nextEnabledModules = body.enabledModules.filter((k) => validSet.has(k));
    } else if (body.action === 'enable_all') {
      nextEnabledModules = [...ALL_MODULE_KEYS];
    } else if (body.action === 'disable_all') {
      nextEnabledModules = [];
    } else if (body.moduleKey && typeof body.enabled === 'boolean') {
      const modKey = safeString(body.moduleKey, 64);
      if (!validSet.has(modKey)) {
        return NextResponse.json({ success: false, error: 'Unknown module key.' }, { status: 400 });
      }
      const current = await getSchoolFeatureEntitlement(schoolId);
      const nextSet = new Set(current.enabledModules);
      if (body.enabled) nextSet.add(modKey);
      else nextSet.delete(modKey);
      nextEnabledModules = ALL_MODULE_KEYS.filter((k) => nextSet.has(k));
    } else {
      return NextResponse.json(
        { success: false, error: 'Provide enabledModules array or moduleKey/enabled toggle.' },
        { status: 400 }
      );
    }

    const entitlement = await updateSchoolFeatureEntitlement({
      schoolId,
      schoolName: school.name,
      enabledModules: nextEnabledModules,
      moduleConfigs: body.moduleConfigs || null,
      actorCtx: ctx,
    });

    return NextResponse.json({
      success: true,
      entitlement,
      school: { id: school.id, name: school.name, code: school.code },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update school feature entitlements.' },
      { status: 500 }
    );
  }
}
