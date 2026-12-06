import { NextResponse } from 'next/server';
import { getDb, parsePayload } from '@/lib/server/db';
import { requireAuth } from '@/lib/server/auth';
import {
  getAllSchools,
  getAllPlans,
  getPlatformSettings,
  enrichSubscription,
  findOrCreateSchoolSubscription,
} from '@/lib/server/saas';
import { mockExamSettings } from '@/services/mockData';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { ctx, errorResponse } = requireAuth(request);
  if (errorResponse) return errorResponse;

  try {
    const db = getDb();
    const { searchParams } = new URL(request.url);
    const requestedSchoolId = searchParams.get('schoolId');
    const isSuperAdmin = ctx.role === 'super-admin';
    const scopeSchoolId = isSuperAdmin ? requestedSchoolId || null : ctx.schoolId;

    const platformSettings = getPlatformSettings(db);
    const plans = getAllPlans(db);
    const allSchools = getAllSchools(db, { includeDeleted: isSuperAdmin });
    const schools = isSuperAdmin ? allSchools : allSchools.filter((s) => s.id === ctx.schoolId);

    const subscriptions = schools.map((school) =>
      enrichSubscription(db, findOrCreateSchoolSubscription(db, school), school)
    );

    const subscriptionHistory = (
      isSuperAdmin
        ? db.prepare('SELECT payload FROM subscription_history ORDER BY timestamp DESC LIMIT 200').all()
        : db
            .prepare('SELECT payload FROM subscription_history WHERE school_id = ? ORDER BY timestamp DESC LIMIT 100')
            .all(ctx.schoolId)
    ).map(parsePayload);

    const auditLogs = (
      isSuperAdmin
        ? db.prepare('SELECT payload FROM audit_logs ORDER BY timestamp DESC LIMIT 250').all()
        : db
            .prepare('SELECT payload FROM audit_logs WHERE school_id = ? ORDER BY timestamp DESC LIMIT 150')
            .all(ctx.schoolId)
    ).map(parsePayload);

    const loadTable = (table, orderBy = 'rowid DESC') => {
      if (scopeSchoolId) {
        return db
          .prepare(`SELECT payload FROM ${table} WHERE school_id = ? ORDER BY ${orderBy}`)
          .all(scopeSchoolId)
          .map(parsePayload);
      }
      return db.prepare(`SELECT payload FROM ${table} ORDER BY ${orderBy}`).all().map(parsePayload);
    };

    const students = loadTable('students', 'created_at DESC');
    const teachers = loadTable('teachers', 'created_at DESC');
    const classes = loadTable('classes', 'name ASC, section ASC');
    const teachingAssignments = loadTable('teaching_assignments', 'created_at DESC');
    const subjects = loadTable('subjects', 'grade ASC, title ASC');
    const attendanceRecords = loadTable('attendance', 'date DESC, updated_at DESC');
    const feeChallans = loadTable('fee_challans', 'created_at DESC');
    const payments = loadTable('payments', 'paid_at DESC');
    const examinations = loadTable('examinations', 'created_at DESC');
    const studyMaterials = loadTable('study_materials', 'created_at DESC');
    const generatedPapers = loadTable('generated_papers', 'created_at DESC');
    const onlineExamAttempts = loadTable('online_exam_attempts', 'created_at DESC');
    const marksRecords = loadTable('marks_records', 'updated_at DESC');
    const notifications = loadTable('notifications', 'created_at DESC');

    const examSettingsSchoolId = scopeSchoolId || ctx.schoolId || 'sch-1';
    const examSettingsRow = db
      .prepare('SELECT payload FROM exam_settings WHERE school_id = ?')
      .get(examSettingsSchoolId);
    const examSettings = parsePayload(examSettingsRow) || mockExamSettings;

    // Live per-school counts synced on school DTOs
    const studentCountsBySchool = new Map();
    const teacherCountsBySchool = new Map();
    for (const row of db.prepare('SELECT school_id, COUNT(*) AS c FROM students GROUP BY school_id').all()) {
      studentCountsBySchool.set(row.school_id, Number(row.c || 0));
    }
    for (const row of db.prepare('SELECT school_id, COUNT(*) AS c FROM teachers GROUP BY school_id').all()) {
      teacherCountsBySchool.set(row.school_id, Number(row.c || 0));
    }

    const enrichedSchools = schools.map((s) => ({
      ...s,
      studentsCount: studentCountsBySchool.get(s.id) ?? s.studentsCount ?? 0,
      teachersCount: teacherCountsBySchool.get(s.id) ?? s.teachersCount ?? 0,
    }));

    return NextResponse.json({
      success: true,
      schools: enrichedSchools,
      plans,
      subscriptionPlans: plans,
      subscriptions,
      subscriptionHistory,
      platformSettings,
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
      examSettings,
      notifications,
      stats: {
        totalStudents: students.length,
        activeStudents: students.filter((s) => String(s.status || '').toLowerCase() === 'active').length,
        totalTeachers: teachers.length,
        totalClasses: classes.length,
        totalSchools: enrichedSchools.length,
      },
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Bootstrap failed' }, { status: 500 });
  }
}
