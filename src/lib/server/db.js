import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import {
  mockSchools,
  mockStudents,
  mockTeachers,
  mockClasses,
  mockTeachingAssignments,
  mockAttendanceRecords,
  mockFeeChallans,
  mockExaminations,
  mockStudyMaterials,
  mockGeneratedPapers,
  mockOnlineExamAttempts,
  mockExamMarksRecords,
  mockExamSettings,
  mockAuditLogs,
  demoStudents,
  demoTeachers,
  demoClasses,
  demoAttendanceRecords,
} from '../../services/mockData';
import {
  defaultSubscriptionPlans,
  buildDefaultSubscriptions,
  buildInitialSubscriptionHistory,
  defaultPlatformSettings,
} from '../../services/saasSeedData';

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite');

const DATA_DIR = path.resolve(process.cwd(), 'data');
const LEGACY_JSON_PATH = path.resolve(DATA_DIR, 'saas-db.json');

function resolveDatabasePath() {
  if (process.env.DATABASE_PATH && process.env.DATABASE_PATH.trim()) {
    const requested = path.resolve(process.cwd(), process.env.DATABASE_PATH.trim());
    if (!requested.startsWith(process.cwd() + path.sep) && !path.isAbsolute(process.env.DATABASE_PATH)) {
      throw new Error('Invalid DATABASE_PATH outside workspace');
    }
    return requested;
  }
  return path.resolve(DATA_DIR, 'schoolpro.db');
}

const DEFAULT_SUBJECTS = [
  { id: 'sub-phy-9', schoolId: 'sch-1', code: 'PHY-09', title: 'Physics', grade: 'Grade 9', theory: 60, practical: 15, book: 'National Book Foundation Physics 9' },
  { id: 'sub-phy-10', schoolId: 'sch-1', code: 'PHY-10', title: 'Physics', grade: 'Grade 10', theory: 60, practical: 15, book: 'National Book Foundation Physics 10' },
  { id: 'sub-chem-10', schoolId: 'sch-1', code: 'CHM-10', title: 'Chemistry', grade: 'Grade 10', theory: 60, practical: 15, book: 'National Book Foundation Chemistry 10' },
  { id: 'sub-math-10', schoolId: 'sch-1', code: 'MTH-10', title: 'Mathematics', grade: 'Grade 10', theory: 75, practical: 0, book: 'Federal Board Mathematics 10' },
  { id: 'sub-cs-10', schoolId: 'sch-1', code: 'CSC-10', title: 'Computer Science', grade: 'Grade 10', theory: 55, practical: 20, book: 'NBF Computer Science & Programming 10' },
  { id: 'sub-eng-10', schoolId: 'sch-1', code: 'ENG-10', title: 'English Compulsory', grade: 'Grade 10', theory: 75, practical: 0, book: 'English Compulsory HSSC/SSC-II' },
];

const INITIAL_USERS = [
  { id: 'usr-super-1', email: 'platform@schoolpro.ai', fullName: 'Tariq Mahmood', role: 'super-admin', schoolId: 'sch-1', title: 'Platform Super Admin' },
  { id: 'usr-admin-1', email: 'principal@beaconhouse.edu.pk', fullName: 'Dr. Shahida Parveen', role: 'school-admin', schoolId: 'sch-1', title: 'Principal & School Admin' },
  { id: 'usr-teacher-1', email: 'kamran.physics@beaconhouse.edu.pk', fullName: 'Prof. Muhammad Kamran', role: 'teacher', schoolId: 'sch-1', title: 'Senior Physics Teacher' },
  { id: 'usr-accountant-1', email: 'accounts@beaconhouse.edu.pk', fullName: 'Nadeem Qureshi', role: 'accountant', schoolId: 'sch-1', title: 'Accounts Officer' },
  { id: 'usr-reception-1', email: 'frontdesk@beaconhouse.edu.pk', fullName: 'Ayesha Malik', role: 'receptionist', schoolId: 'sch-1', title: 'Admissions Receptionist' },
  { id: 'usr-student-1', email: 'zayan.khan@student.beaconhouse.edu.pk', fullName: 'Zayan Khan', role: 'student', schoolId: 'sch-1', title: 'Grade 10-A Student' },
  { id: 'usr-admin-2', email: 'principal@cityschool.edu.pk', fullName: 'Mrs. Farhana Tariq', role: 'school-admin', schoolId: 'sch-2', title: 'Principal & School Admin' },
  { id: 'usr-admin-3', email: 'admissions@apsacs-rwp.edu.pk', fullName: 'Brig. (R) Kamran Shah', role: 'school-admin', schoolId: 'sch-3', title: 'Principal & School Admin' },
];

const globalForDb = globalThis;

function nowIso() {
  return new Date().toISOString();
}

export function nowTimestamp() {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function initSchema(db) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS schools (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      campus_name TEXT NOT NULL DEFAULT 'Main Campus',
      board TEXT NOT NULL DEFAULT 'Federal Board (FBISE)',
      district TEXT NOT NULL DEFAULT 'Islamabad',
      contact_email TEXT NOT NULL,
      contact_phone TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'active',
      subscription_plan TEXT NOT NULL DEFAULT 'Standard',
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS subscription_plans (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      monthly_price REAL NOT NULL DEFAULT 0,
      annual_price REAL NOT NULL DEFAULT 0,
      max_students INTEGER NOT NULL DEFAULT 150,
      max_teachers INTEGER NOT NULL DEFAULT 25,
      max_branches INTEGER NOT NULL DEFAULT 1,
      storage_limit_mb INTEGER NOT NULL DEFAULT 1024,
      trial_days INTEGER NOT NULL DEFAULT 14,
      is_active INTEGER NOT NULL DEFAULT 1,
      payload TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL UNIQUE,
      plan_id TEXT NOT NULL,
      plan_name TEXT NOT NULL,
      billing_cycle TEXT NOT NULL DEFAULT 'annual',
      status TEXT NOT NULL DEFAULT 'active',
      start_date TEXT NOT NULL,
      expiry_date TEXT NOT NULL,
      is_trial INTEGER NOT NULL DEFAULT 0,
      amount_paid REAL NOT NULL DEFAULT 0,
      expired_access_policy TEXT NOT NULL DEFAULT 'read_only',
      grace_period_days INTEGER NOT NULL DEFAULT 7,
      payload TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (school_id) REFERENCES schools(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS subscription_history (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      subscription_id TEXT NOT NULL,
      action TEXT NOT NULL,
      amount_recorded REAL NOT NULL DEFAULT 0,
      timestamp TEXT NOT NULL,
      payload TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sub_history_school ON subscription_history(school_id, timestamp DESC);

    CREATE TABLE IF NOT EXISTS platform_settings (
      key TEXT PRIMARY KEY,
      payload TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL,
      school_id TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      is_verified INTEGER NOT NULL DEFAULT 1,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_users_school ON users(school_id);

    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      role TEXT NOT NULL,
      school_id TEXT NOT NULL,
      user_name TEXT NOT NULL,
      email TEXT NOT NULL,
      auth_mode TEXT NOT NULL DEFAULT 'password',
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

    CREATE TABLE IF NOT EXISTS password_reset_tokens (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      email TEXT NOT NULL,
      code_hash TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS students (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      admission_no TEXT NOT NULL,
      roll_no TEXT DEFAULT '',
      name TEXT NOT NULL,
      class_name TEXT NOT NULL,
      section TEXT NOT NULL DEFAULT 'A',
      status TEXT NOT NULL DEFAULT 'Active',
      fee_status TEXT NOT NULL DEFAULT 'Paid',
      is_demo INTEGER NOT NULL DEFAULT 0,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_students_school ON students(school_id, status);

    CREATE TABLE IF NOT EXISTS teachers (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      employee_id TEXT NOT NULL,
      name TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      role TEXT NOT NULL DEFAULT 'Teacher',
      status TEXT NOT NULL DEFAULT 'active',
      is_demo INTEGER NOT NULL DEFAULT 0,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_teachers_school ON teachers(school_id, status);

    CREATE TABLE IF NOT EXISTS classes (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      name TEXT NOT NULL,
      section TEXT NOT NULL,
      grade_level TEXT DEFAULT '',
      academic_session TEXT DEFAULT '2026–2027',
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_classes_school ON classes(school_id);

    CREATE TABLE IF NOT EXISTS teaching_assignments (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      teacher_id TEXT NOT NULL,
      class_id TEXT NOT NULL,
      subject TEXT NOT NULL,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_assignments_school ON teaching_assignments(school_id);

    CREATE TABLE IF NOT EXISTS subjects (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      code TEXT NOT NULL,
      title TEXT NOT NULL,
      grade TEXT NOT NULL,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_subjects_school ON subjects(school_id);

    CREATE TABLE IF NOT EXISTS attendance (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      student_id TEXT NOT NULL,
      date TEXT NOT NULL,
      class_name TEXT DEFAULT '',
      section TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'present',
      payload TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_attendance_school_date ON attendance(school_id, date);

    CREATE TABLE IF NOT EXISTS fee_challans (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      student_id TEXT NOT NULL,
      month TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending',
      amount_due REAL NOT NULL DEFAULT 0,
      amount_paid REAL NOT NULL DEFAULT 0,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_fees_school ON fee_challans(school_id, status);

    CREATE TABLE IF NOT EXISTS payments (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      challan_id TEXT NOT NULL,
      student_id TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 0,
      method TEXT NOT NULL DEFAULT 'Bank Counter',
      paid_at TEXT NOT NULL,
      reference TEXT DEFAULT '',
      payload TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_payments_school ON payments(school_id);

    CREATE TABLE IF NOT EXISTS examinations (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      title TEXT NOT NULL,
      session TEXT DEFAULT '2026–2027',
      status TEXT NOT NULL DEFAULT 'scheduled',
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_exams_school ON examinations(school_id);

    CREATE TABLE IF NOT EXISTS study_materials (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      title TEXT NOT NULL,
      subject TEXT DEFAULT '',
      grade TEXT DEFAULT '',
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_materials_school ON study_materials(school_id);

    CREATE TABLE IF NOT EXISTS generated_papers (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      examination_id TEXT DEFAULT '',
      subject TEXT DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft',
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_papers_school ON generated_papers(school_id);

    CREATE TABLE IF NOT EXISTS online_exam_attempts (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      exam_id TEXT DEFAULT '',
      student_id TEXT NOT NULL,
      score REAL NOT NULL DEFAULT 0,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_attempts_school ON online_exam_attempts(school_id);

    CREATE TABLE IF NOT EXISTS marks_records (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      exam_id TEXT DEFAULT '',
      student_id TEXT NOT NULL,
      subject TEXT DEFAULT '',
      marks_obtained REAL NOT NULL DEFAULT 0,
      total_marks REAL NOT NULL DEFAULT 100,
      payload TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_marks_school ON marks_records(school_id);

    CREATE TABLE IF NOT EXISTS exam_settings (
      school_id TEXT PRIMARY KEY,
      payload TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      school_id TEXT NOT NULL,
      title TEXT NOT NULL,
      channel TEXT NOT NULL DEFAULT 'in_app',
      recipient_role TEXT DEFAULT 'all',
      status TEXT NOT NULL DEFAULT 'sent',
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_notifications_school ON notifications(school_id);

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      school_id TEXT,
      school_name TEXT,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      module TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'success',
      target_type TEXT,
      target_id TEXT,
      ip_address TEXT DEFAULT '127.0.0.1',
      timestamp TEXT NOT NULL,
      payload TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_audit_school ON audit_logs(school_id, timestamp DESC);
  `);
}

function getCount(db, table) {
  const row = db.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get();
  return Number(row?.count || 0);
}

function loadLegacyJson() {
  try {
    if (!fs.existsSync(LEGACY_JSON_PATH)) return null;
    const raw = fs.readFileSync(LEGACY_JSON_PATH, 'utf8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function seedOnce(db) {
  const ts = nowIso();
  const legacy = loadLegacyJson();

  // 1. Schools (preserve existing saas-db.json records first!)
  if (getCount(db, 'schools') === 0) {
    const schools = Array.isArray(legacy?.schools) && legacy.schools.length > 0 ? legacy.schools : mockSchools;
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO schools
      (id, code, name, campus_name, board, district, contact_email, contact_phone, status, subscription_plan, payload, created_at, updated_at, deleted_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const s of schools) {
      stmt.run(
        s.id,
        s.code,
        s.name,
        s.campusName || 'Main Campus',
        s.board || 'Federal Board (FBISE)',
        s.district || 'Islamabad',
        (s.contactEmail || '').toLowerCase(),
        s.contactPhone || '',
        s.status || 'active',
        s.subscriptionPlan || 'Standard',
        JSON.stringify(s),
        s.joinedDate || ts,
        ts,
        s.deletedAt || null
      );
    }
  }

  // 2. Subscription Plans
  if (getCount(db, 'subscription_plans') === 0) {
    const plans = Array.isArray(legacy?.plans) && legacy.plans.length > 0 ? legacy.plans : defaultSubscriptionPlans;
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO subscription_plans
      (id, code, name, monthly_price, annual_price, max_students, max_teachers, max_branches, storage_limit_mb, trial_days, is_active, payload, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of plans) {
      stmt.run(
        p.id,
        p.code,
        p.name,
        Number(p.monthlyPrice || 0),
        Number(p.annualPrice || 0),
        Number(p.maxStudents || 150),
        Number(p.maxTeachers || 25),
        Number(p.maxBranches || 1),
        Number(p.storageLimitMb || 1024),
        Number(p.trialDays || 14),
        p.isActive === false ? 0 : 1,
        JSON.stringify(p),
        ts
      );
    }
  }

  // 3. Subscriptions
  if (getCount(db, 'subscriptions') === 0) {
    const schools = db.prepare('SELECT payload FROM schools').all().map((r) => JSON.parse(r.payload));
    const subs =
      Array.isArray(legacy?.subscriptions) && legacy.subscriptions.length > 0
        ? legacy.subscriptions
        : buildDefaultSubscriptions(schools);
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO subscriptions
      (id, school_id, plan_id, plan_name, billing_cycle, status, start_date, expiry_date, is_trial, amount_paid, expired_access_policy, grace_period_days, payload, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const sub of subs) {
      stmt.run(
        sub.id,
        sub.schoolId,
        sub.planId,
        sub.planName,
        sub.billingCycle || 'annual',
        sub.status || 'active',
        sub.startDate,
        sub.expiryDate,
        sub.isTrial ? 1 : 0,
        Number(sub.amountPaid || 0),
        sub.expiredAccessPolicy || 'read_only',
        Number(sub.gracePeriodDays ?? 7),
        JSON.stringify(sub),
        sub.updatedAt || ts
      );
    }
  }

  // 4. Subscription History
  if (getCount(db, 'subscription_history') === 0) {
    const subs = db.prepare('SELECT payload FROM subscriptions').all().map((r) => JSON.parse(r.payload));
    const history =
      Array.isArray(legacy?.subscriptionHistory) && legacy.subscriptionHistory.length > 0
        ? legacy.subscriptionHistory
        : buildInitialSubscriptionHistory(subs);
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO subscription_history
      (id, school_id, subscription_id, action, amount_recorded, timestamp, payload)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const h of history) {
      stmt.run(
        h.id,
        h.schoolId,
        h.subscriptionId,
        h.action,
        Number(h.amountRecorded || 0),
        h.timestamp || nowTimestamp(),
        JSON.stringify(h)
      );
    }
  }

  // 5. Platform Settings
  if (getCount(db, 'platform_settings') === 0) {
    const settings = { ...defaultPlatformSettings, ...(legacy?.platformSettings || {}) };
    db.prepare('INSERT OR REPLACE INTO platform_settings (key, payload, updated_at) VALUES (?, ?, ?)').run(
      'default',
      JSON.stringify(settings),
      ts
    );
  }

  // 6. Users (never hardcode plaintext passwords; password_hash stays NULL until claimed/configured)
  if (getCount(db, 'users') === 0) {
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO users
      (id, email, password_hash, full_name, role, school_id, is_active, is_verified, payload, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const u of INITIAL_USERS) {
      stmt.run(
        u.id,
        u.email.toLowerCase(),
        null,
        u.fullName,
        u.role,
        u.schoolId,
        1,
        1,
        JSON.stringify({ title: u.title }),
        ts,
        ts
      );
    }
  }

  // 7. Students (merge mock + demo once without duplicates)
  if (getCount(db, 'students') === 0) {
    const all = [...mockStudents, ...demoStudents];
    const seen = new Set();
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO students
      (id, school_id, admission_no, roll_no, name, class_name, section, status, fee_status, is_demo, payload, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const st of all) {
      if (seen.has(st.id)) continue;
      seen.add(st.id);
      stmt.run(
        st.id,
        st.schoolId || 'sch-1',
        st.admissionNo || st.id,
        st.rollNo || '',
        st.name,
        st.class || 'Grade 10',
        st.section || 'A',
        st.status || 'Active',
        st.feeStatus || 'Paid',
        st.isDemo ? 1 : 0,
        JSON.stringify(st),
        st.admissionDate || ts,
        ts
      );
    }
  }

  // 8. Teachers
  if (getCount(db, 'teachers') === 0) {
    const all = [...mockTeachers, ...demoTeachers];
    const seen = new Set();
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO teachers
      (id, school_id, employee_id, name, email, role, status, is_demo, payload, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const t of all) {
      if (seen.has(t.id)) continue;
      seen.add(t.id);
      stmt.run(
        t.id,
        t.schoolId || 'sch-1',
        t.employeeId || t.id,
        t.name,
        t.email || '',
        t.role || 'Teacher',
        t.status || 'active',
        t.isDemo ? 1 : 0,
        JSON.stringify(t),
        t.joiningDate || ts,
        ts
      );
    }
  }

  // 9. Classes
  if (getCount(db, 'classes') === 0) {
    const all = [...mockClasses, ...demoClasses];
    const seen = new Set();
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO classes
      (id, school_id, name, section, grade_level, academic_session, payload, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const c of all) {
      if (seen.has(c.id)) continue;
      seen.add(c.id);
      stmt.run(
        c.id,
        c.schoolId || 'sch-1',
        c.name,
        c.section || 'A',
        c.gradeLevel || '',
        c.academicSession || '2026–2027',
        JSON.stringify(c),
        ts,
        ts
      );
    }
  }

  // 10. Teaching Assignments
  if (getCount(db, 'teaching_assignments') === 0) {
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO teaching_assignments
      (id, school_id, teacher_id, class_id, subject, payload, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const a of mockTeachingAssignments) {
      stmt.run(
        a.id,
        a.schoolId || 'sch-1',
        a.teacherId || '',
        a.classId || '',
        a.subject || a.subjectName || '',
        JSON.stringify(a),
        ts
      );
    }
  }

  // 11. Subjects
  if (getCount(db, 'subjects') === 0) {
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO subjects
      (id, school_id, code, title, grade, payload, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const sub of DEFAULT_SUBJECTS) {
      stmt.run(sub.id, sub.schoolId, sub.code, sub.title, sub.grade, JSON.stringify(sub), ts, ts);
    }
  }

  // 12. Attendance
  if (getCount(db, 'attendance') === 0) {
    const all = [...mockAttendanceRecords, ...demoAttendanceRecords];
    const seen = new Set();
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO attendance
      (id, school_id, student_id, date, class_name, section, status, payload, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const r of all) {
      if (seen.has(r.id)) continue;
      seen.add(r.id);
      stmt.run(
        r.id,
        r.schoolId || 'sch-1',
        r.studentId,
        r.date || new Date().toISOString().slice(0, 10),
        r.class || '',
        r.section || '',
        r.status || 'present',
        JSON.stringify(r),
        ts
      );
    }
  }

  // 13. Fee Challans
  if (getCount(db, 'fee_challans') === 0) {
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO fee_challans
      (id, school_id, student_id, month, status, amount_due, amount_paid, payload, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const f of mockFeeChallans) {
      stmt.run(
        f.id,
        f.schoolId || 'sch-1',
        f.studentId || '',
        f.month || '',
        f.status || 'pending',
        Number(f.amountDue ?? f.amount ?? 0),
        Number(f.amountPaid ?? (f.status === 'paid' ? f.amount ?? 0 : 0)),
        JSON.stringify(f),
        ts,
        ts
      );
    }
  }

  // 14. Examinations
  if (getCount(db, 'examinations') === 0) {
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO examinations
      (id, school_id, title, session, status, payload, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const ex of mockExaminations) {
      stmt.run(
        ex.id,
        ex.schoolId || 'sch-1',
        ex.title || ex.name || 'Examination',
        ex.academicSession || '2026–2027',
        ex.status || 'scheduled',
        JSON.stringify(ex),
        ex.createdAt || ts,
        ts
      );
    }
  }

  // 15. Study Materials
  if (getCount(db, 'study_materials') === 0) {
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO study_materials
      (id, school_id, title, subject, grade, payload, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const m of mockStudyMaterials) {
      stmt.run(
        m.id,
        m.schoolId || 'sch-1',
        m.title || m.bookTitle || 'Study Material',
        m.subject || m.subjectName || '',
        m.grade || m.className || m.classLevel || '',
        JSON.stringify(m),
        m.uploadDate || ts,
        ts
      );
    }
  }

  // 16. Generated Papers
  if (getCount(db, 'generated_papers') === 0) {
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO generated_papers
      (id, school_id, examination_id, subject, status, payload, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const p of mockGeneratedPapers) {
      stmt.run(
        p.id,
        p.schoolId || 'sch-1',
        p.examinationId || '',
        p.subjectName || p.subject || '',
        p.status || 'draft',
        JSON.stringify(p),
        p.createdAt || ts,
        ts
      );
    }
  }

  // 17. Online Exam Attempts
  if (getCount(db, 'online_exam_attempts') === 0) {
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO online_exam_attempts
      (id, school_id, exam_id, student_id, score, payload, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);
    for (const a of mockOnlineExamAttempts) {
      stmt.run(
        a.id,
        a.schoolId || 'sch-1',
        a.examId || a.examinationId || '',
        a.studentId,
        Number(a.score || 0),
        JSON.stringify(a),
        a.submittedAt || ts
      );
    }
  }

  // 18. Marks Records
  if (getCount(db, 'marks_records') === 0) {
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO marks_records
      (id, school_id, exam_id, student_id, subject, marks_obtained, total_marks, payload, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const mr of mockExamMarksRecords) {
      stmt.run(
        mr.id,
        mr.schoolId || 'sch-1',
        mr.examinationId || mr.examId || '',
        mr.studentId,
        mr.subjectName || mr.subject || '',
        Number(mr.obtainedMarks ?? mr.marksObtained ?? 0),
        Number(mr.totalMarks ?? 100),
        JSON.stringify(mr),
        mr.updatedAt || ts
      );
    }
  }

  // 19. Exam Settings
  if (getCount(db, 'exam_settings') === 0) {
    db.prepare('INSERT OR REPLACE INTO exam_settings (school_id, payload, updated_at) VALUES (?, ?, ?)').run(
      'sch-1',
      JSON.stringify(mockExamSettings),
      ts
    );
  }

  // 20. Audit Logs (deduplicated legacy + mock)
  if (getCount(db, 'audit_logs') === 0) {
    const combined = [
      ...(Array.isArray(legacy?.auditLogs) ? legacy.auditLogs : []),
      ...mockAuditLogs.map((l) => ({
        ...l,
        id: l.id.startsWith('log-mock-') ? l.id : `log-mock-${l.id}`,
        schoolId: l.schoolId || 'sch-1',
        schoolName: l.schoolName || 'Beaconhouse Model School',
      })),
    ];
    const seen = new Set();
    const stmt = db.prepare(`
      INSERT OR IGNORE INTO audit_logs
      (id, school_id, school_name, actor_name, actor_role, action, module, status, target_type, target_id, ip_address, timestamp, payload)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const log of combined) {
      if (seen.has(log.id)) continue;
      seen.add(log.id);
      stmt.run(
        log.id,
        log.schoolId || null,
        log.schoolName || null,
        log.actorName || 'System',
        log.actorRole || 'System',
        log.action || '',
        log.module || 'System',
        log.status || 'success',
        log.targetType || null,
        log.targetId || null,
        log.ipAddress || '127.0.0.1',
        log.timestamp || nowTimestamp(),
        JSON.stringify(log)
      );
    }
  }
}

export function getDb() {
  if (globalForDb.__schoolproDb) {
    return globalForDb.__schoolproDb;
  }
  const dbPath = resolveDatabasePath();
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  initSchema(db);
  seedOnce(db);
  globalForDb.__schoolproDb = db;
  return db;
}

export function parsePayload(row) {
  if (!row || !row.payload) return null;
  try {
    return JSON.parse(row.payload);
  } catch {
    return null;
  }
}

export function appendAuditLog(db, entry) {
  const item = {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: nowTimestamp(),
    status: 'success',
    ipAddress: '127.0.0.1',
    ...entry,
  };
  db.prepare(`
    INSERT INTO audit_logs
    (id, school_id, school_name, actor_name, actor_role, action, module, status, target_type, target_id, ip_address, timestamp, payload)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    item.id,
    item.schoolId || null,
    item.schoolName || null,
    item.actorName,
    item.actorRole,
    item.action,
    item.module,
    item.status,
    item.targetType || null,
    item.targetId || null,
    item.ipAddress,
    item.timestamp,
    JSON.stringify(item)
  );
  return item;
}
