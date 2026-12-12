import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import {
  listCollection,
  findOneDoc,
  getAllMongoSchools,
  getAllMongoPlans,
  getMongoPlatformSettings,
  findOrCreateMongoSubscription,
  enrichMongoSubscription,
  getMongoDb,
  cleanDoc,
} from '@/lib/mongodb/repo';
import { mockExamSettings } from '@/services/mockData';
import { ALL_MODULE_KEYS, hasEffectivePermission } from '@/lib/permissions';
import {
  getEffectiveUserPermissions,
  filterRecordsForParent,
} from '@/lib/server/permissionGuard';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { ctx, errorResponse } = requireAuth(request);
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const requestedSchoolId = searchParams.get('schoolId');
    const authUserRow = await findOneDoc('users', { id: ctx.userId });
    if (authUserRow && authUserRow.isActive === false) {
      return NextResponse.json({ success: false, error: 'Account is deactivated.' }, { status: 403 });
    }

    const liveRole = authUserRow?.role || ctx.role;
    const liveSchoolId = authUserRow?.schoolId || ctx.schoolId;
    const isSuperAdmin = liveRole === 'super-admin';
    const scopeSchoolId = isSuperAdmin ? requestedSchoolId || null : liveSchoolId;
    const tenantFilter = scopeSchoolId ? { schoolId: scopeSchoolId } : {};

    const [
      platformSettings,
      plans,
      allSchools,
      subscriptionHistory,
      auditLogs,
      students,
      teachers,
      classes,
      teachingAssignments,
      subjects,
      attendanceRecords,
      feeChallans,
      payments,
      examinations,
      studyMaterials,
      generatedPapers,
      onlineExamAttempts,
      marksRecords,
      notifications,
      examSettingsRow,
      mongoDb,
      permState,
    ] = await Promise.all([
      getMongoPlatformSettings(),
      getAllMongoPlans(),
      getAllMongoSchools({ includeDeleted: isSuperAdmin }),
      listCollection(
        'subscription_history',
        isSuperAdmin ? {} : { schoolId: liveSchoolId },
        { sort: { timestamp: -1, createdAt: -1 }, limit: isSuperAdmin ? 200 : 100 }
      ),
      listCollection(
        'audit_logs',
        isSuperAdmin ? {} : { schoolId: liveSchoolId },
        { sort: { timestamp: -1, createdAt: -1 }, limit: isSuperAdmin ? 250 : 150 }
      ),
      listCollection('students', tenantFilter, { sort: { createdAt: -1 } }),
      listCollection('teachers', tenantFilter, { sort: { createdAt: -1 } }),
      listCollection('classes', tenantFilter, { sort: { name: 1, section: 1 } }),
      listCollection('teaching_assignments', tenantFilter, { sort: { createdAt: -1 } }),
      listCollection('subjects', tenantFilter, { sort: { grade: 1, title: 1, name: 1 } }),
      listCollection('attendance', tenantFilter, { sort: { date: -1, updatedAt: -1 } }),
      listCollection('fee_challans', tenantFilter, { sort: { createdAt: -1 } }),
      listCollection('payments', tenantFilter, { sort: { paidAt: -1, createdAt: -1 } }),
      listCollection('examinations', tenantFilter, { sort: { createdAt: -1 } }),
      listCollection('study_materials', tenantFilter, { sort: { createdAt: -1 } }),
      listCollection('generated_papers', tenantFilter, { sort: { createdAt: -1 } }),
      listCollection('online_exam_attempts', tenantFilter, { sort: { createdAt: -1 } }),
      listCollection('marks_records', tenantFilter, { sort: { updatedAt: -1 } }),
      listCollection('notifications', tenantFilter, { sort: { createdAt: -1 } }),
      findOneDoc('exam_settings', { schoolId: scopeSchoolId || liveSchoolId || 'sch-1' }),
      getMongoDb(),
      getEffectiveUserPermissions({
        userId: ctx.userId,
        role: liveRole,
        schoolId: scopeSchoolId || liveSchoolId,
        userDoc: authUserRow,
      }),
    ]);

    const schools = isSuperAdmin ? allSchools : allSchools.filter((s) => s.id === liveSchoolId);

    const [stuAgg, tchAgg, entitlementsRaw] = await Promise.all([
      mongoDb.collection('students').aggregate([{ $group: { _id: '$schoolId', c: { $sum: 1 } } }]).toArray(),
      mongoDb.collection('teachers').aggregate([{ $group: { _id: '$schoolId', c: { $sum: 1 } } }]).toArray(),
      isSuperAdmin
        ? mongoDb.collection('school_feature_entitlements').find({}).toArray()
        : Promise.resolve([]),
    ]);
    const studentCounts = new Map(stuAgg.map((r) => [r._id, r.c]));
    const teacherCounts = new Map(tchAgg.map((r) => [r._id, r.c]));
    const planMap = new Map(plans.map((p) => [p.id, p]));

    const subscriptions = await Promise.all(
      schools.map(async (school) => {
        const sub = await findOrCreateMongoSubscription(school);
        return enrichMongoSubscription(sub, school, {
          plan: planMap.get(sub.planId || school.planId) || plans[0],
          settings: platformSettings,
          studentsUsed: studentCounts.get(school.id) || 0,
          teachersUsed: teacherCounts.get(school.id) || 0,
        });
      })
    );

    const enrichedSchools = schools.map((s) => ({
      ...s,
      studentsCount: studentCounts.get(s.id) ?? s.studentsCount ?? 0,
      teachersCount: teacherCounts.get(s.id) ?? s.teachersCount ?? 0,
    }));

    const mustChangePassword = Boolean(authUserRow?.mustChangePassword);
    const primarySub = !isSuperAdmin ? subscriptions.find((s) => s.schoolId === liveSchoolId) : null;
    const isBlockedTenant = mustChangePassword || (!isSuperAdmin && primarySub?.access?.accessMode === 'blocked');

    const can = (modKey, act = 'view') =>
      isSuperAdmin || hasEffectivePermission(permState.effectivePermissions, modKey, act, liveRole);

    const isParent = liveRole === 'parent';
    const linkedStudentIds = permState.linkedStudentIds || [];

    const visibleStudents = isBlockedTenant
      ? []
      : isParent
        ? (can('students', 'view') || can('parents', 'view'))
          ? filterRecordsForParent(students, linkedStudentIds, { idField: 'id' })
          : []
        : can('students', 'view')
          ? students
          : [];

    const visibleTeachers = isBlockedTenant
      ? []
      : (can('faculty', 'view') || (isParent && can('parents', 'view')))
        ? teachers
        : [];

    const visibleClasses = isBlockedTenant
      ? []
      : (can('classes', 'view') || can('students', 'view') || (isParent && can('parents', 'view')))
        ? classes
        : [];

    const visibleAssignments = isBlockedTenant ? [] : can('classes', 'view') ? teachingAssignments : [];
    const visibleSubjects = isBlockedTenant ? [] : can('classes', 'view') ? subjects : [];

    const visibleAttendance = isBlockedTenant
      ? []
      : !can('student_attendance', 'view')
        ? []
        : isParent
          ? filterRecordsForParent(attendanceRecords, linkedStudentIds, { idField: 'studentId' })
          : attendanceRecords;

    const visibleFeeChallans = isBlockedTenant
      ? []
      : !can('fees', 'view')
        ? []
        : isParent
          ? filterRecordsForParent(feeChallans, linkedStudentIds, { idField: 'studentId' })
          : feeChallans;

    const visiblePayments = isBlockedTenant
      ? []
      : !can('fees', 'view')
        ? []
        : isParent
          ? filterRecordsForParent(payments, linkedStudentIds, { idField: 'studentId' })
          : payments;

    const visibleExaminations = isBlockedTenant ? [] : can('examinations', 'view') ? examinations : [];
    const visibleStudyMaterials = isBlockedTenant ? [] : can('examinations', 'view') ? studyMaterials : [];
    const visibleGeneratedPapers = isBlockedTenant ? [] : can('examinations', 'view') ? generatedPapers : [];
    const visibleOnlineAttempts = isBlockedTenant
      ? []
      : !can('examinations', 'view')
        ? []
        : isParent
          ? filterRecordsForParent(onlineExamAttempts, linkedStudentIds, { idField: 'studentId' })
          : onlineExamAttempts;

    const visibleMarksRecords = isBlockedTenant
      ? []
      : !can('results_reports', 'view')
        ? []
        : isParent
          ? filterRecordsForParent(marksRecords, linkedStudentIds, { idField: 'studentId' })
          : marksRecords;

    const visibleAuditLogs = isBlockedTenant ? [] : can('audit_logs', 'view') ? auditLogs : [];
    const visibleNotifications = isBlockedTenant ? [] : can('notifications', 'view') ? notifications : [];

    const schoolEntitlementsMap = {};
    if (isSuperAdmin) {
      for (const s of enrichedSchools) {
        const found = entitlementsRaw.find((e) => e.schoolId === s.id);
        schoolEntitlementsMap[s.id] = found
          ? cleanDoc(found)
          : {
              id: `ent-${s.id}`,
              schoolId: s.id,
              enabledModules: [...ALL_MODULE_KEYS],
              disabledModules: [],
              hasExplicitConfig: false,
            };
      }
    }

    return NextResponse.json(
      {
        success: true,
        engine: 'mongodb',
        restricted: isBlockedTenant,
        mustChangePassword,
        portalAccess: primarySub?.access || null,
        schoolEnabledModules: permState.schoolEnabledModules,
        schoolDisabledModules: permState.schoolDisabledModules,
        effectivePermissions: permState.effectivePermissions,
        linkedStudentIds,
        schoolEntitlements: schoolEntitlementsMap,
        schools: enrichedSchools,
        plans,
        subscriptionPlans: plans,
        subscriptions,
        subscriptionHistory: isBlockedTenant ? [] : subscriptionHistory,
        platformSettings,
        auditLogs: visibleAuditLogs,
        students: visibleStudents,
        teachers: visibleTeachers,
        classes: visibleClasses,
        teachingAssignments: visibleAssignments,
        subjects: visibleSubjects,
        attendanceRecords: visibleAttendance,
        feeChallans: visibleFeeChallans,
        payments: visiblePayments,
        examinations: visibleExaminations,
        studyMaterials: visibleStudyMaterials,
        generatedPapers: visibleGeneratedPapers,
        onlineExamAttempts: visibleOnlineAttempts,
        marksRecords: visibleMarksRecords,
        examSettings: isBlockedTenant ? mockExamSettings : examSettingsRow || mockExamSettings,
        notifications: visibleNotifications,
        stats: {
          totalStudents: visibleStudents.length,
          activeStudents: visibleStudents.filter((s) => String(s.status || '').toLowerCase() === 'active').length,
          totalTeachers: visibleTeachers.length,
          totalClasses: visibleClasses.length,
          totalSchools: enrichedSchools.length,
        },
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Bootstrap failed' }, { status: 500 });
  }
}
