import { NextResponse } from 'next/server';
import {
  getMongoDb,
  getMongoSchoolById,
  enforceMongoTenantOperation,
  publicUserFromMongo,
  cleanDoc,
} from '@/lib/mongodb/repo';
import { requireSchoolScope } from '@/lib/server/auth';
import { SYSTEM_MODULES, SCHOOL_CONFIGURABLE_ROLES } from '@/lib/permissions';
import {
  ensurePermissionIndexes,
  ensureSchoolDefaultRoleTemplates,
  getSchoolFeatureEntitlement,
  getEffectiveUserPermissions,
} from '@/lib/server/permissionGuard';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedSchoolId = searchParams.get('schoolId');
  const { ctx, schoolId, errorResponse } = requireSchoolScope(request, requestedSchoolId, [
    'super-admin',
    'school-admin',
  ]);
  if (errorResponse) return errorResponse;

  if (!schoolId || schoolId === 'platform') {
    return NextResponse.json(
      { success: false, error: 'Please select a school to manage user permissions.' },
      { status: 400 }
    );
  }

  const accessCheck = await enforceMongoTenantOperation(schoolId, 'read', ctx.role);
  if (!accessCheck.allowed) {
    return NextResponse.json(
      {
        success: false,
        code: accessCheck.code,
        error: accessCheck.error,
        contactPhone: accessCheck.contactPhone,
        whatsappUrl: accessCheck.whatsappUrl,
      },
      { status: accessCheck.status || 403 }
    );
  }

  try {
    await ensurePermissionIndexes();
    const db = await getMongoDb();

    const [
      school,
      entitlement,
      templates,
      usersRaw,
      userPermDocsRaw,
      teachersRaw,
      classesRaw,
      assignmentsRaw,
      studentsRaw,
      auditLogsRaw,
    ] = await Promise.all([
      getMongoSchoolById(schoolId),
      getSchoolFeatureEntitlement(schoolId),
      ensureSchoolDefaultRoleTemplates(schoolId),
      db
        .collection('users')
        .find({ schoolId, role: { $ne: 'super-admin' } }, { projection: { passwordHash: 0 } })
        .sort({ createdAt: -1 })
        .toArray(),
      db.collection('user_permissions').find({ schoolId }).toArray(),
      db.collection('teachers').find({ schoolId }, { projection: { id: 1, name: 1, email: 1, assignedClass: 1 } }).toArray(),
      db.collection('classes').find({ schoolId }, { projection: { id: 1, name: 1, section: 1, classInchargeId: 1, classInchargeName: 1 } }).toArray(),
      db.collection('teaching_assignments').find({ schoolId }, { projection: { teacherId: 1, teacherName: 1, classId: 1, className: 1, section: 1 } }).toArray(),
      db.collection('students').find({ schoolId }, { projection: { id: 1, name: 1, rollNo: 1, admissionNo: 1, class: 1, section: 1, guardianEmail: 1 } }).toArray(),
      db
        .collection('permission_audit_logs')
        .find({ schoolId })
        .sort({ createdAt: -1 })
        .limit(120)
        .toArray(),
    ]);

    if (!school || school.status === 'deleted') {
      return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });
    }

    const userPermMap = new Map(userPermDocsRaw.map((d) => [d.userId, cleanDoc(d)]));
    const teacherById = new Map(teachersRaw.map((t) => [t.id, t]));
    const teacherByEmail = new Map(
      teachersRaw.filter((t) => t.email).map((t) => [String(t.email).toLowerCase(), t])
    );

    const enrichedUsers = await Promise.all(
      usersRaw.map(async (u) => {
        const eff = await getEffectiveUserPermissions({
          userId: u.id,
          role: u.role,
          schoolId,
          userDoc: u,
        });
        const permDoc = userPermMap.get(u.id) || null;
        // Derive class/section tags for filterability
        const classTags = new Set();
        if (u.role === 'teacher') {
          const tDoc =
            (u.linkedEntityId && teacherById.get(u.linkedEntityId)) ||
            (u.email && teacherByEmail.get(String(u.email).toLowerCase()));
          if (tDoc?.assignedClass) classTags.add(tDoc.assignedClass);
          if (tDoc) {
            for (const c of classesRaw) {
              if (c.classInchargeId === tDoc.id) {
                classTags.add(`${c.name} (${c.section})`);
              }
            }
            for (const a of assignmentsRaw) {
              if (a.teacherId === tDoc.id && a.className) {
                classTags.add(a.section ? `${a.className} (${a.section})` : a.className);
              }
            }
          }
        } else if (u.role === 'parent') {
          for (const sid of eff.linkedStudentIds || []) {
            const st = studentsRaw.find((s) => s.id === sid);
            if (st?.class) {
              classTags.add(st.section ? `${st.class} (${st.section})` : st.class);
            }
          }
        }

        return {
          ...publicUserFromMongo(u),
          phone: u.phone || '',
          linkedEntityId: u.linkedEntityId || '',
          linkedStudentIds: eff.linkedStudentIds || [],
          classTags: Array.from(classTags),
          effectivePermissions: eff.effectivePermissions,
          rawPermissions: permDoc?.permissions || null,
          templateId: eff.templateId || '',
          restricted: eff.restricted,
          hasExplicitUserOverride: eff.hasExplicitUserOverride,
          permissionUpdatedAt: permDoc?.updatedAt || null,
          permissionUpdatedByName: permDoc?.updatedByName || '',
        };
      })
    );

    const thirtyDaysAgoIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const recentlyUpdatedUsers = enrichedUsers.filter(
      (u) => u.permissionUpdatedAt && u.permissionUpdatedAt >= thirtyDaysAgoIso
    ).length;

    const summary = {
      totalUsers: enrichedUsers.length,
      teachersWithPermissions: enrichedUsers.filter(
        (u) =>
          u.role === 'teacher' &&
          Object.values(u.effectivePermissions || {}).some((m) => m && Object.values(m).some(Boolean))
      ).length,
      parentsWithPermissions: enrichedUsers.filter(
        (u) =>
          u.role === 'parent' &&
          Object.values(u.effectivePermissions || {}).some((m) => m && Object.values(m).some(Boolean))
      ).length,
      restrictedUsers: enrichedUsers.filter((u) => u.restricted).length,
      availableSchoolModulesCount: entitlement.enabledModules.length,
      disabledByMainAdminCount: entitlement.disabledModules.length,
      recentlyUpdatedCount: recentlyUpdatedUsers || auditLogsRaw.length,
    };

    return NextResponse.json(
      {
        success: true,
        school: { id: school.id, name: school.name, code: school.code },
        catalog: SYSTEM_MODULES,
        configurableRoles: SCHOOL_CONFIGURABLE_ROLES,
        entitlement: {
          enabledModules: entitlement.enabledModules,
          disabledModules: entitlement.disabledModules,
          updatedAt: entitlement.updatedAt || null,
          updatedByName: entitlement.updatedByName || '',
        },
        summary,
        users: enrichedUsers,
        templates,
        students: studentsRaw.map(cleanDoc),
        classes: classesRaw.map(cleanDoc),
        auditLogs: auditLogsRaw.map(cleanDoc),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load school permissions.' },
      { status: 500 }
    );
  }
}
