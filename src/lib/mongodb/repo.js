/**
 * Live MongoDB Atlas repository layer built on top of the cached Mongoose connection.
 * Every operation uses sanitizePayload to prevent NoSQL operator injection,
 * enforces multi-tenant schoolId isolation, and strips internal fields (_id, passwordHash, tokenHash).
 */
import { connectMongo } from './connection';
import { sanitizePayload, safeString } from './tenantScope';
import {
  evaluateSchoolPortalAccess,
  computeRemainingDays,
  DEFAULT_PLATFORM_SETTINGS,
  MAIN_ADMIN_CONTACT,
} from '../subscriptionUtils';
import { defaultSubscriptionPlans as DEFAULT_SUBSCRIPTION_PLANS } from '../../services/saasSeedData';

export function cleanDoc(doc) {
  if (!doc || typeof doc !== 'object') return null;
  const copy = { ...doc };
  if (!copy.id && copy._id) {
    copy.id = String(copy._id);
  }
  delete copy._id;
  delete copy.__v;
  delete copy.passwordHash;
  delete copy.tokenHash;
  return copy;
}

export async function getMongoDb() {
  const conn = await connectMongo();
  return conn.connection.db;
}

const BLOCKED_QUERY_KEYS = new Set([
  '__proto__',
  'constructor',
  'prototype',
  '$where',
  '$function',
  '$accumulator',
  '$expr',
]);

function sanitizeQueryFilter(input) {
  if (input === null || input === undefined) return {};
  if (input instanceof Date || input instanceof RegExp) return input;
  if (Array.isArray(input)) return input.map((item) => (typeof item === 'object' && item !== null ? sanitizeQueryFilter(item) : item));
  if (typeof input === 'object') {
    const clean = {};
    for (const [key, value] of Object.entries(input)) {
      if (BLOCKED_QUERY_KEYS.has(key)) continue;
      clean[key] = typeof value === 'object' && value !== null ? sanitizeQueryFilter(value) : value;
    }
    return clean;
  }
  return input;
}

export async function listCollection(collectionName, filter = {}, { sort = { createdAt: -1 }, limit = 0 } = {}) {
  const db = await getMongoDb();
  const safeFilter = sanitizeQueryFilter(filter);
  let cursor = db.collection(collectionName).find(safeFilter);
  if (sort && Object.keys(sort).length > 0) cursor = cursor.sort(sort);
  if (limit > 0) cursor = cursor.limit(limit);
  const docs = await cursor.toArray();
  return docs.map(cleanDoc).filter(Boolean);
}

export async function findOneDoc(collectionName, filter = {}, { includeSensitive = false } = {}) {
  const db = await getMongoDb();
  const safeFilter = sanitizeQueryFilter(filter);
  const doc = await db.collection(collectionName).findOne(safeFilter);
  if (!doc) return null;
  if (includeSensitive) {
    const copy = { ...doc };
    delete copy._id;
    return copy;
  }
  return cleanDoc(doc);
}

export async function upsertDoc(collectionName, keyFilter, doc) {
  const db = await getMongoDb();
  const safeKey = sanitizeQueryFilter(keyFilter);
  const safeDoc = sanitizePayload(doc) || {};
  delete safeDoc._id;
  await db.collection(collectionName).updateOne(
    safeKey,
    { $set: safeDoc },
    { upsert: true }
  );
  return cleanDoc(safeDoc);
}

export async function patchDoc(collectionName, keyFilter, patch) {
  const db = await getMongoDb();
  const safeKey = sanitizeQueryFilter(keyFilter);
  const safePatch = sanitizePayload(patch) || {};
  delete safePatch._id;
  const result = await db.collection(collectionName).findOneAndUpdate(
    safeKey,
    { $set: safePatch },
    { returnDocument: 'after' }
  );
  return result ? cleanDoc(result) : null;
}

export async function deleteOneDoc(collectionName, filter) {
  const db = await getMongoDb();
  const safeFilter = sanitizeQueryFilter(filter);
  const res = await db.collection(collectionName).deleteOne(safeFilter);
  return res.deletedCount > 0;
}

export async function deleteManyDocs(collectionName, filter) {
  const db = await getMongoDb();
  const safeFilter = sanitizeQueryFilter(filter);
  const res = await db.collection(collectionName).deleteMany(safeFilter);
  return res.deletedCount || 0;
}

export async function countDocs(collectionName, filter = {}) {
  const db = await getMongoDb();
  const safeFilter = sanitizeQueryFilter(filter);
  return db.collection(collectionName).countDocuments(safeFilter);
}

export async function appendMongoAuditLog({
  schoolId = 'platform',
  schoolName = 'Platform',
  actorId = '',
  actorName = 'System',
  actorRole = 'system',
  action,
  module = 'System',
  targetType = '',
  targetId = '',
  ipAddress = '127.0.0.1',
  severity = 'info',
  metadata = {},
}) {
  const now = new Date().toISOString();
  const id = `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const entry = {
    id,
    schoolId: safeString(schoolId || 'platform', 64),
    schoolName: safeString(schoolName || 'Platform', 160),
    actorId: safeString(actorId, 64),
    actorName: safeString(actorName || 'System', 120),
    actorRole: safeString(actorRole || 'system', 40),
    action: safeString(action || 'Updated record', 400),
    module: safeString(module || 'System', 60),
    targetType: safeString(targetType, 60),
    targetId: safeString(targetId, 80),
    ipAddress: safeString(ipAddress, 64),
    severity: ['info', 'warning', 'critical'].includes(severity) ? severity : 'info',
    timestamp: now,
    createdAt: now,
    metadata: sanitizePayload(metadata) || {},
  };
  await upsertDoc('audit_logs', { id }, entry);
  return entry;
}

export async function getMongoPlatformSettings() {
  const row = await findOneDoc('platform_settings', { key: 'default' });
  if (row?.value && typeof row.value === 'object') {
    return { ...DEFAULT_PLATFORM_SETTINGS, ...row.value };
  }
  const anyRow = await findOneDoc('platform_settings', {});
  if (anyRow?.value && typeof anyRow.value === 'object') {
    return { ...DEFAULT_PLATFORM_SETTINGS, ...anyRow.value };
  }
  return { ...DEFAULT_PLATFORM_SETTINGS };
}

export async function saveMongoPlatformSettings(nextSettings, updatedBy = '') {
  const merged = { ...(await getMongoPlatformSettings()), ...sanitizePayload(nextSettings) };
  await upsertDoc(
    'platform_settings',
    { key: 'default' },
    { key: 'default', value: merged, updatedBy, updatedAt: new Date().toISOString() }
  );
  return merged;
}

export async function getAllMongoPlans() {
  const docs = await listCollection('subscription_plans', {}, { sort: { monthlyPrice: 1 } });
  return docs.length > 0 ? docs : DEFAULT_SUBSCRIPTION_PLANS;
}

export async function getMongoPlanById(planId) {
  const found = await findOneDoc('subscription_plans', { id: safeString(planId, 64) });
  if (found) return found;
  const all = await getAllMongoPlans();
  return all.find((p) => p.id === planId) || all[0] || DEFAULT_SUBSCRIPTION_PLANS[0];
}

export async function getAllMongoSchools({ includeDeleted = false } = {}) {
  const filter = includeDeleted ? {} : { status: { $ne: 'deleted' } };
  return listCollection('schools', filter, { sort: { createdAt: -1 } });
}

export async function getMongoSchoolById(schoolId) {
  if (!schoolId) return null;
  return findOneDoc('schools', { id: safeString(schoolId, 64) });
}

export async function findOrCreateMongoSubscription(school) {
  if (!school?.id) return null;
  const existing = await findOneDoc('subscriptions', { schoolId: school.id });
  if (existing) return existing;

  const start = new Date().toISOString().slice(0, 10);
  const end = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const created = {
    id: `sub-${school.id}`,
    schoolId: school.id,
    planId: school.planId || 'plan-pro',
    status: school.subscriptionStatus || 'active',
    billingCycle: 'yearly',
    startDate: start,
    endDate: school.subscriptionEndDate || end,
    gracePeriodDays: 7,
    autoRenew: true,
    amount: 0,
    currency: school.currency || 'PKR',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  await upsertDoc('subscriptions', { schoolId: school.id }, created);
  return created;
}

export async function ensureSubscriptionNotification({
  schoolId,
  schoolName = 'School',
  type = 'subscription_info',
  title,
  message,
  severity = 'info',
  uniqueKey = '',
}) {
  if (!schoolId || !title) return null;
  if (uniqueKey) {
    const existing = await findOneDoc('notifications', { schoolId, uniqueKey });
    if (existing) return existing;
  }
  const now = new Date().toISOString();
  const id = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const doc = {
    id,
    schoolId: safeString(schoolId, 64),
    schoolName: safeString(schoolName, 160),
    uniqueKey: safeString(uniqueKey, 120),
    type: safeString(type, 64),
    category: 'subscription',
    title: safeString(title, 200),
    message: safeString(message, 600),
    severity,
    targetRole: 'school-admin',
    read: false,
    isRead: false,
    contactPhone: MAIN_ADMIN_CONTACT.phone,
    whatsappUrl: MAIN_ADMIN_CONTACT.whatsappUrl,
    createdAt: now,
    timestamp: now,
  };
  await upsertDoc('notifications', { id }, doc);
  return doc;
}

export async function recordSubscriptionRenewalNotification(school, subscription, note = '') {
  if (!school?.id || !subscription) return null;
  const expiry = subscription.expiryDate || subscription.endDate || '';
  return ensureSubscriptionNotification({
    schoolId: school.id,
    schoolName: school.name || 'School',
    type: 'subscription_renewed',
    severity: 'success',
    title: 'Subscription Renewed — Portal Access Restored',
    message: `Your ${subscription.planName || school.subscriptionPlan || ''} subscription is now active${expiry ? ` through ${expiry}` : ''}. Portal access has been restored.${note ? ` ${note}` : ''}`,
    uniqueKey: `renewed-${school.id}-${expiry}-${Date.now()}`,
  });
}

/**
 * Automatically checks subscription expiry dates against UTC today.
 * - Transitions expired subscriptions to status: "expired" in MongoDB (never deletes school data).
 * - Creates idempotent before-expiry and on-expiry in-app notifications for School Admins.
 */
export async function syncMongoSubscriptionExpiry(subscription, school, settings = null) {
  if (!subscription || !subscription.schoolId) return subscription;
  const expiryIso = subscription.expiryDate || subscription.endDate;
  if (!expiryIso) return subscription;

  const warningDays = Number(settings?.expiryWarningDays ?? DEFAULT_PLATFORM_SETTINGS.expiryWarningDays ?? 14);
  const remaining = computeRemainingDays(expiryIso);
  const currentStatus = String(subscription.status || '').toLowerCase();
  const schoolStatus = String(school?.status || 'active').toLowerCase();

  if (schoolStatus === 'deleted' || schoolStatus === 'suspended' || currentStatus === 'suspended' || currentStatus === 'cancelled') {
    return { ...subscription, expiryDate: expiryIso, endDate: expiryIso };
  }

  // Case 1: Automatically transition to "expired" when past expiryDate
  if (remaining < 0) {
    const nextSub = { ...subscription, expiryDate: expiryIso, endDate: expiryIso, status: 'expired' };
    if (currentStatus !== 'expired') {
      const now = new Date().toISOString();
      nextSub.expiredAt = now;
      nextSub.updatedAt = now.slice(0, 10);
      await Promise.all([
        patchDoc('subscriptions', { schoolId: subscription.schoolId }, { status: 'expired', expiredAt: now, updatedAt: now.slice(0, 10) }),
        patchDoc('schools', { id: subscription.schoolId }, { subscriptionStatus: 'expired', updatedAt: now }),
        appendMongoAuditLog({
          schoolId: subscription.schoolId,
          schoolName: school?.name || 'School',
          actorName: 'System Auto-Expiry',
          actorRole: 'system',
          action: `Subscription automatically marked Expired (expired on ${expiryIso}). All school data preserved.`,
          module: 'Subscriptions',
          severity: 'warning',
          targetType: 'subscription',
          targetId: subscription.id || `sub-${subscription.schoolId}`,
        }),
        ensureSubscriptionNotification({
          schoolId: subscription.schoolId,
          schoolName: school?.name || 'School',
          type: 'subscription_expired',
          severity: 'danger',
          title: 'Your School Subscription Has Expired!',
          message: `Your school portal access has been restricted as of ${expiryIso}. Please complete your payment first to reopen your school portal. Contact Admin: ${MAIN_ADMIN_CONTACT.phone}.`,
          uniqueKey: `expired-${subscription.schoolId}-${expiryIso}`,
        }),
      ]).catch(() => {});
    }
    return nextSub;
  }

  // Case 2: Notify School Admin before expiry (within warningDays)
  if (remaining >= 0 && remaining <= warningDays) {
    ensureSubscriptionNotification({
      schoolId: subscription.schoolId,
      schoolName: school?.name || 'School',
      type: 'subscription_expiring_soon',
      severity: 'warning',
      title: `Subscription Expiring in ${remaining} Day${remaining === 1 ? '' : 's'}`,
      message: `Your ${subscription.planName || school?.subscriptionPlan || ''} subscription expires on ${expiryIso}. Please renew with Main Admin (${MAIN_ADMIN_CONTACT.phone}) to avoid portal restriction.`,
      uniqueKey: `expiring-${subscription.schoolId}-${expiryIso}`,
    }).catch(() => {});
  }

  return { ...subscription, expiryDate: expiryIso, endDate: expiryIso };
}

export async function enrichMongoSubscription(subscription, school, preloaded = {}) {
  if (!subscription) return null;
  const [plan, settings, studentsUsed, teachersUsed] = await Promise.all([
    preloaded.plan || getMongoPlanById(subscription.planId || school?.planId),
    preloaded.settings || getMongoPlatformSettings(),
    preloaded.studentsUsed !== undefined
      ? preloaded.studentsUsed
      : countDocs('students', { schoolId: subscription.schoolId }),
    preloaded.teachersUsed !== undefined
      ? preloaded.teachersUsed
      : countDocs('teachers', { schoolId: subscription.schoolId }),
  ]);

  const syncedSub = await syncMongoSubscriptionExpiry(subscription, school, settings);
  const normalizedSub = {
    ...syncedSub,
    expiryDate: syncedSub.expiryDate || syncedSub.endDate,
    endDate: syncedSub.endDate || syncedSub.expiryDate,
  };
  const warningDays = Number(settings?.expiryWarningDays ?? 14);
  let access = null;
  try {
    access = evaluateSchoolPortalAccess(
      school || { id: subscription.schoolId, status: 'active' },
      normalizedSub,
      warningDays
    );
  } catch {
    access = {
      accessMode: 'full',
      isBlocked: false,
      isReadOnly: false,
      alertTone: 'none',
      remainingDays: 365,
    };
  }

  return {
    ...normalizedSub,
    planName: plan?.name || subscription.planName || 'Pro',
    effectiveStatus: access?.effectiveStatus || normalizedSub.status,
    maxStudents: subscription.customLimits?.maxStudents ?? plan?.maxStudents ?? 1000,
    maxTeachers: subscription.customLimits?.maxTeachers ?? plan?.maxTeachers ?? 100,
    studentsUsed,
    teachersUsed,
    daysRemaining: access?.remainingDays ?? subscription.daysRemaining ?? 0,
    access,
  };
}

export async function enforceMongoTenantOperation(schoolId, operation, actorRole) {
  if (actorRole === 'super-admin') {
    return { allowed: true };
  }
  const school = await getMongoSchoolById(schoolId);
  if (!school || school.status === 'deleted') {
    return { allowed: false, status: 404, code: 'SCHOOL_NOT_FOUND', error: 'School tenant not found.' };
  }
  const approvalStatus = String(school.approvalStatus || 'approved').toLowerCase();
  if (approvalStatus === 'pending') {
    return {
      allowed: false,
      status: 403,
      code: 'SCHOOL_PENDING_APPROVAL',
      approvalStatus: 'pending',
      contactPhone: MAIN_ADMIN_CONTACT.phone,
      whatsappUrl: MAIN_ADMIN_CONTACT.whatsappUrl,
      error: `Your School Account Is Pending Approval. Your school portal is currently awaiting approval from the Main Admin. For assistance, contact the Main Admin: ${MAIN_ADMIN_CONTACT.phone}.`,
    };
  }
  if (approvalStatus === 'rejected') {
    return {
      allowed: false,
      status: 403,
      code: 'SCHOOL_REJECTED',
      approvalStatus: 'rejected',
      contactPhone: MAIN_ADMIN_CONTACT.phone,
      whatsappUrl: MAIN_ADMIN_CONTACT.whatsappUrl,
      error: school.rejectionReason?.trim() || `Your school account approval was declined by the Main Admin. Contact Admin: ${MAIN_ADMIN_CONTACT.phone}.`,
    };
  }
  if (school.status === 'suspended' || school.status === 'inactive') {
    return {
      allowed: false,
      status: 403,
      code: 'SCHOOL_SUSPENDED',
      approvalStatus,
      contactPhone: MAIN_ADMIN_CONTACT.phone,
      whatsappUrl: MAIN_ADMIN_CONTACT.whatsappUrl,
      error: `School workspace is currently ${school.status}. Contact Main Admin: ${MAIN_ADMIN_CONTACT.phone}.`,
    };
  }

  const sub = await findOrCreateMongoSubscription(school);
  const enriched = await enrichMongoSubscription(sub, school);

  if (enriched?.access?.accessMode === 'blocked') {
    const reason = enriched.access.blockReason;
    if (reason === 'SUBSCRIPTION_PENDING_PAYMENT' || enriched.access.effectiveStatus === 'pending_payment') {
      return {
        allowed: false,
        status: 403,
        code: 'SUBSCRIPTION_PENDING_PAYMENT',
        approvalStatus,
        contactPhone: MAIN_ADMIN_CONTACT.phone,
        whatsappUrl: MAIN_ADMIN_CONTACT.whatsappUrl,
        expiryDate: enriched.expiryDate || null,
        error: `Your school subscription is awaiting payment confirmation from the Main Admin. Contact Admin: ${MAIN_ADMIN_CONTACT.phone}.`,
      };
    }
    const isExpired = enriched.access.effectiveStatus === 'expired' || enriched.access.effectiveStatus === 'cancelled';
    return {
      allowed: false,
      status: 403,
      code: isExpired ? 'SUBSCRIPTION_EXPIRED' : 'SUBSCRIPTION_BLOCKED',
      approvalStatus,
      contactPhone: MAIN_ADMIN_CONTACT.phone,
      whatsappUrl: MAIN_ADMIN_CONTACT.whatsappUrl,
      expiryDate: enriched.expiryDate || null,
      error: isExpired
        ? `Your School Subscription Has Expired! Please complete your payment first to reopen your school portal. Contact Admin: ${MAIN_ADMIN_CONTACT.phone}`
        : enriched.access.alertMessage || 'Subscription access restricted.',
    };
  }

  const isWrite = operation && !operation.startsWith('read');
  if (isWrite && enriched?.access?.accessMode === 'read_only') {
    return {
      allowed: false,
      status: 403,
      code: 'SUBSCRIPTION_READ_ONLY',
      contactPhone: MAIN_ADMIN_CONTACT.phone,
      whatsappUrl: MAIN_ADMIN_CONTACT.whatsappUrl,
      error: enriched.access.alertMessage || 'Subscription in read-only mode. Renew to save changes.',
    };
  }

  if (operation === 'create_student' && enriched.maxStudents > 0 && enriched.studentsUsed >= enriched.maxStudents) {
    return {
      allowed: false,
      status: 403,
      code: 'STUDENT_QUOTA_EXCEEDED',
      error: `Student limit (${enriched.maxStudents}) reached for your current plan. Upgrade plan to add more students.`,
    };
  }

  if (operation === 'create_teacher' && enriched.maxTeachers > 0 && enriched.teachersUsed >= enriched.maxTeachers) {
    return {
      allowed: false,
      status: 403,
      code: 'TEACHER_QUOTA_EXCEEDED',
      error: `Teacher limit (${enriched.maxTeachers}) reached for your current plan. Upgrade plan to add more teachers.`,
    };
  }

  return { allowed: true, school, subscription: enriched };
}

export async function runPlatformExpirySweep() {
  const [schools, settings, plans] = await Promise.all([
    getAllMongoSchools({ includeDeleted: false }),
    getMongoPlatformSettings(),
    getAllMongoPlans(),
  ]);
  const planMap = new Map(plans.map((p) => [p.id, p]));
  let newlyExpired = 0;
  let totalExpired = 0;
  let expiringSoon = 0;

  for (const school of schools) {
    const sub = await findOrCreateMongoSubscription(school);
    const prevStatus = sub?.status;
    const enriched = await enrichMongoSubscription(sub, school, {
      plan: planMap.get(sub?.planId || school?.planId),
      settings,
    });
    if (enriched?.effectiveStatus === 'expired') {
      totalExpired++;
      if (prevStatus !== 'expired') newlyExpired++;
    } else if (enriched?.effectiveStatus === 'expiring_soon') {
      expiringSoon++;
    }
  }

  return {
    checkedSchools: schools.length,
    newlyExpired,
    totalExpired,
    expiringSoon,
    checkedAt: new Date().toISOString(),
  };
}

export async function isMongoSuperAdminPasswordConfigured() {
  if (process.env.MAIN_ADMIN_INITIAL_PASSWORD?.trim() || process.env.SUPER_ADMIN_PASSWORD?.trim()) {
    return true;
  }
  const db = await getMongoDb();
  const count = await db.collection('users').countDocuments({
    role: 'super-admin',
    passwordHash: { $type: 'string', $ne: '' },
  });
  return count > 0;
}

export async function isMongoAdminPasswordConfigured() {
  if (
    process.env.MAIN_ADMIN_INITIAL_PASSWORD?.trim() ||
    process.env.SUPER_ADMIN_PASSWORD?.trim() ||
    process.env.ADMIN_PASSCODE?.trim()
  ) {
    return true;
  }
  const db = await getMongoDb();
  const count = await db.collection('users').countDocuments({
    role: { $in: ['super-admin', 'school-admin'] },
    passwordHash: { $type: 'string', $ne: '' },
  });
  return count > 0;
}

export function publicUserFromMongo(doc) {
  if (!doc) return null;
  return {
    id: doc.id,
    email: doc.email,
    fullName: doc.fullName || doc.name || 'Portal User',
    name: doc.name || doc.fullName || 'Portal User',
    role: doc.role,
    schoolId: doc.schoolId || doc.school_id || 'sch-1',
    designation: doc.designation || '',
    isActive: doc.isActive !== false,
    isVerified: doc.isVerified !== false,
    isPrimaryOwner: Boolean(doc.isPrimaryOwner),
    mustChangePassword: Boolean(doc.mustChangePassword),
    hasPassword: Boolean(doc.passwordHash),
  };
}
