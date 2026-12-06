import {
  addDaysToDate,
  computeEffectiveSubscriptionStatus,
  evaluateSchoolPortalAccess,
  getPlanLimitsForSchool,
  toIsoDate,
} from '../subscriptionUtils';
import { defaultPlatformSettings } from '../../services/saasSeedData';
import { parsePayload } from './db';

export function getPlatformSettings(db) {
  const row = db.prepare("SELECT payload FROM platform_settings WHERE key = 'default'").get();
  return { ...defaultPlatformSettings, ...(parsePayload(row) || {}) };
}

export function getAllPlans(db) {
  return db.prepare('SELECT payload FROM subscription_plans ORDER BY monthly_price ASC').all().map(parsePayload);
}

export function getAllSchools(db, { includeDeleted = true } = {}) {
  const sql = includeDeleted
    ? 'SELECT payload FROM schools ORDER BY created_at DESC'
    : "SELECT payload FROM schools WHERE status != 'deleted' ORDER BY created_at DESC";
  return db.prepare(sql).all().map(parsePayload);
}

export function getSchoolById(db, schoolId) {
  const row = db.prepare('SELECT payload FROM schools WHERE id = ?').get(schoolId);
  return parsePayload(row);
}

export function saveSchool(db, school) {
  const now = new Date().toISOString();
  db.prepare(`
    INSERT OR REPLACE INTO schools
    (id, code, name, campus_name, board, district, contact_email, contact_phone, status, subscription_plan, payload, created_at, updated_at, deleted_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    school.id,
    school.code,
    school.name,
    school.campusName || 'Main Campus',
    school.board || 'Federal Board (FBISE)',
    school.district || 'Islamabad',
    (school.contactEmail || '').toLowerCase(),
    school.contactPhone || '',
    school.status || 'active',
    school.subscriptionPlan || 'Standard',
    JSON.stringify(school),
    school.joinedDate || now,
    now,
    school.deletedAt || null
  );
  return school;
}

export function enrichSubscription(db, sub, school) {
  if (!sub) return null;
  const settings = getPlatformSettings(db);
  const sch = school || getSchoolById(db, sub.schoolId);
  return {
    ...sub,
    status: computeEffectiveSubscriptionStatus(sub, sch?.status, settings.expiryWarningDays),
  };
}

export function findOrCreateSchoolSubscription(db, school) {
  const row = db.prepare('SELECT payload FROM subscriptions WHERE school_id = ?').get(school.id);
  if (row) return parsePayload(row);
  const plans = getAllPlans(db);
  const plan =
    plans.find((p) => p.name.toLowerCase() === String(school.subscriptionPlan || '').toLowerCase()) ||
    plans[0];
  const settings = getPlatformSettings(db);
  const today = toIsoDate(new Date());
  const sub = {
    id: `sub-${school.id}`,
    schoolId: school.id,
    planId: plan.id,
    planName: plan.name,
    billingCycle: plan.monthlyPrice === 0 ? 'trial' : 'monthly',
    status: plan.monthlyPrice === 0 ? 'trial' : 'active',
    startDate: today,
    expiryDate: addDaysToDate(today, plan.trialDays || 30),
    isTrial: plan.monthlyPrice === 0,
    discountPercent: 0,
    complimentaryDays: 0,
    amountPaid: 0,
    expiredAccessPolicy: settings.defaultExpiredAccessPolicy,
    gracePeriodDays: settings.defaultGracePeriodDays,
    autoRenew: true,
    updatedAt: today,
  };
  saveSubscription(db, sub);
  return sub;
}

export function saveSubscription(db, sub) {
  db.prepare(`
    INSERT OR REPLACE INTO subscriptions
    (id, school_id, plan_id, plan_name, billing_cycle, status, start_date, expiry_date, is_trial, amount_paid, expired_access_policy, grace_period_days, payload, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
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
    sub.updatedAt || toIsoDate(new Date())
  );
  return sub;
}

export function appendSubscriptionHistory(db, entry) {
  db.prepare(`
    INSERT INTO subscription_history (id, school_id, subscription_id, action, amount_recorded, timestamp, payload)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    entry.id,
    entry.schoolId,
    entry.subscriptionId,
    entry.action,
    Number(entry.amountRecorded || 0),
    entry.timestamp,
    JSON.stringify(entry)
  );
  return entry;
}

export function enforceTenantOperation(db, schoolId, operation, role, counts = {}) {
  if (role === 'super-admin') {
    return { allowed: true };
  }
  const school = getSchoolById(db, schoolId);
  if (!school) {
    return { allowed: false, status: 404, code: 'SCHOOL_NOT_FOUND', error: 'School tenant not found.' };
  }
  const settings = getPlatformSettings(db);
  const sub = enrichSubscription(db, findOrCreateSchoolSubscription(db, school), school);
  const plans = getAllPlans(db);
  const plan = getPlanLimitsForSchool(school, sub, plans);
  const access = evaluateSchoolPortalAccess(school, sub, settings.expiryWarningDays);

  if (access.accessMode === 'blocked') {
    return { allowed: false, status: 403, code: 'PORTAL_BLOCKED', error: access.alertMessage };
  }
  if (access.accessMode === 'read_only' && operation !== 'read') {
    return {
      allowed: false,
      status: 403,
      code: 'SUBSCRIPTION_READ_ONLY',
      error: access.alertMessage || 'Subscription expired. Workspace is currently in read-only mode.',
    };
  }
  if (operation === 'create_student' && plan) {
    const dbCount = Number(
      db.prepare('SELECT COUNT(*) AS count FROM students WHERE school_id = ?').get(schoolId)?.count || 0
    );
    const current = typeof counts.currentStudentsCount === 'number' ? Math.max(counts.currentStudentsCount, dbCount) : dbCount;
    if (current >= plan.maxStudents) {
      return {
        allowed: false,
        status: 403,
        code: 'STUDENT_LIMIT_REACHED',
        error: `Student limit reached (${current}/${plan.maxStudents}) on ${plan.name} plan. Upgrade subscription to add more students.`,
      };
    }
  }
  if (operation === 'create_teacher' && plan) {
    const dbCount = Number(
      db.prepare('SELECT COUNT(*) AS count FROM teachers WHERE school_id = ?').get(schoolId)?.count || 0
    );
    const current = typeof counts.currentTeachersCount === 'number' ? Math.max(counts.currentTeachersCount, dbCount) : dbCount;
    if (current >= plan.maxTeachers) {
      return {
        allowed: false,
        status: 403,
        code: 'TEACHER_LIMIT_REACHED',
        error: `Teacher limit reached (${current}/${plan.maxTeachers}) on ${plan.name} plan. Upgrade subscription to add more faculty.`,
      };
    }
  }
  return { allowed: true, school, subscription: sub, plan, access };
}
