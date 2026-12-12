import { NextResponse } from 'next/server';
import { requireSuperAdmin } from '@/lib/server/auth';
import { getMongoDb, getAllMongoSchools, cleanDoc } from '@/lib/mongodb/repo';
import { SYSTEM_MODULES, ALL_MODULE_KEYS } from '@/lib/permissions';
import {
  ensurePermissionIndexes,
  getSchoolFeatureEntitlement,
  getEffectiveUserPermissions,
} from '@/lib/server/permissionGuard';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { errorResponse } = requireSuperAdmin(request);
  if (errorResponse) return errorResponse;

  try {
    await ensurePermissionIndexes();
    const { searchParams } = new URL(request.url);
    const schoolId = String(searchParams.get('schoolId') || '').trim();
    const db = await getMongoDb();

    const [schools, entitlementsRaw, auditLogsRaw] = await Promise.all([
      getAllMongoSchools({ includeDeleted: false }),
      db.collection('school_feature_entitlements').find(schoolId ? { schoolId } : {}).toArray(),
      db
        .collection('permission_audit_logs')
        .find(schoolId ? { schoolId } : {})
        .sort({ createdAt: -1 })
        .limit(150)
        .toArray(),
    ]);

    const entMap = new Map();
    for (const sch of schools) {
      const found = entitlementsRaw.find((e) => e.schoolId === sch.id);
      if (found) {
        entMap.set(sch.id, cleanDoc(found));
      } else {
        entMap.set(sch.id, {
          id: `ent-${sch.id}`,
          schoolId: sch.id,
          enabledModules: [...ALL_MODULE_KEYS],
          disabledModules: [],
          hasExplicitConfig: false,
        });
      }
    }

    let selectedSchoolDetails = null;
    if (schoolId) {
      const [entitlement, usersRaw, templatesRaw] = await Promise.all([
        getSchoolFeatureEntitlement(schoolId),
        db
          .collection('users')
          .find({ schoolId, role: { $ne: 'super-admin' } }, { projection: { passwordHash: 0 } })
          .sort({ createdAt: -1 })
          .toArray(),
        db.collection('role_permission_templates').find({ schoolId }).toArray(),
      ]);
      const users = await Promise.all(
        usersRaw.map(async (u) => {
          const eff = await getEffectiveUserPermissions({
            userId: u.id,
            role: u.role,
            schoolId,
            userDoc: u,
          });
          return {
            ...cleanDoc(u),
            effectivePermissions: eff.effectivePermissions,
            restricted: eff.restricted,
            hasExplicitUserOverride: eff.hasExplicitUserOverride,
            templateId: eff.templateId,
          };
        })
      );
      selectedSchoolDetails = {
        schoolId,
        entitlement,
        users,
        templates: templatesRaw.map(cleanDoc),
      };
    }

    return NextResponse.json(
      {
        success: true,
        catalog: SYSTEM_MODULES,
        entitlements: Array.from(entMap.values()),
        selectedSchoolDetails,
        auditLogs: auditLogsRaw.map(cleanDoc),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load platform permissions overview.' },
      { status: 500 }
    );
  }
}
