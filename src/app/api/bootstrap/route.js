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
} from '@/lib/mongodb/repo';
import { mockExamSettings } from '@/services/mockData';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { ctx, errorResponse } = requireAuth(request);
  if (errorResponse) return errorResponse;

  try {
    const { searchParams } = new URL(request.url);
    const requestedSchoolId = searchParams.get('schoolId');
    const isSuperAdmin = ctx.role === 'super-admin';
    const scopeSchoolId = isSuperAdmin ? requestedSchoolId || null : ctx.schoolId;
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
    ] = await Promise.all([
      getMongoPlatformSettings(),
      getAllMongoPlans(),
      getAllMongoSchools({ includeDeleted: isSuperAdmin }),
      listCollection(
        'subscription_history',
        isSuperAdmin ? {} : { schoolId: ctx.schoolId },
        { sort: { timestamp: -1, createdAt: -1 }, limit: isSuperAdmin ? 200 : 100 }
      ),
      listCollection(
        'audit_logs',
        isSuperAdmin ? {} : { schoolId: ctx.schoolId },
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
      findOneDoc('exam_settings', { schoolId: scopeSchoolId || ctx.schoolId || 'sch-1' }),
      getMongoDb(),
    ]);

    const schools = isSuperAdmin ? allSchools : allSchools.filter((s) => s.id === ctx.schoolId);

    const [stuAgg, tchAgg] = await Promise.all([
      mongoDb.collection('students').aggregate([{ $group: { _id: '$schoolId', c: { $sum: 1 } } }]).toArray(),
      mongoDb.collection('teachers').aggregate([{ $group: { _id: '$schoolId', c: { $sum: 1 } } }]).toArray(),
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

    const authUserRow = await findOneDoc('users', { id: ctx.userId });
    const mustChangePassword = Boolean(authUserRow?.mustChangePassword);
    const primarySub = !isSuperAdmin ? subscriptions.find((s) => s.schoolId === ctx.schoolId) : null;
    const isBlockedTenant = mustChangePassword || (!isSuperAdmin && primarySub?.access?.accessMode === 'blocked');

    return NextResponse.json({
      success: true,
      engine: 'mongodb',
      restricted: isBlockedTenant,
      mustChangePassword,
      portalAccess: primarySub?.access || null,
      schools: enrichedSchools,
      plans,
      subscriptionPlans: plans,
      subscriptions,
      subscriptionHistory: isBlockedTenant ? [] : subscriptionHistory,
      platformSettings,
      auditLogs: isBlockedTenant ? [] : auditLogs,
      students: isBlockedTenant ? [] : students,
      teachers: isBlockedTenant ? [] : teachers,
      classes: isBlockedTenant ? [] : classes,
      teachingAssignments: isBlockedTenant ? [] : teachingAssignments,
      subjects: isBlockedTenant ? [] : subjects,
      attendanceRecords: isBlockedTenant ? [] : attendanceRecords,
      feeChallans: isBlockedTenant ? [] : feeChallans,
      payments: isBlockedTenant ? [] : payments,
      examinations: isBlockedTenant ? [] : examinations,
      studyMaterials: isBlockedTenant ? [] : studyMaterials,
      generatedPapers: isBlockedTenant ? [] : generatedPapers,
      onlineExamAttempts: isBlockedTenant ? [] : onlineExamAttempts,
      marksRecords: isBlockedTenant ? [] : marksRecords,
      examSettings: isBlockedTenant ? mockExamSettings : examSettingsRow || mockExamSettings,
      notifications,
      stats: {
        totalStudents: isBlockedTenant ? 0 : students.length,
        activeStudents: isBlockedTenant ? 0 : students.filter((s) => String(s.status || '').toLowerCase() === 'active').length,
        totalTeachers: isBlockedTenant ? 0 : teachers.length,
        totalClasses: isBlockedTenant ? 0 : classes.length,
        totalSchools: enrichedSchools.length,
      },
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Bootstrap failed' }, { status: 500 });
  }
}
