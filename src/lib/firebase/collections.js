/**
 * Canonical multi-tenant Firestore collection paths.
 * Guarantees strict school-wise tenant isolation under `schools/{schoolId}/...`.
 */

export const ROOT_COLLECTIONS = {
  SCHOOLS: 'schools',
  SUBSCRIPTION_PLANS: 'subscription_plans',
  SUBSCRIPTIONS: 'subscriptions',
  SUBSCRIPTION_HISTORY: 'subscription_history',
  PLATFORM_SETTINGS: 'platform_settings',
  USERS: 'users',
  AUDIT_LOGS: 'audit_logs',
};

export const TENANT_SUBCOLLECTIONS = {
  STUDENTS: 'students',
  TEACHERS: 'teachers',
  CLASSES: 'classes',
  TEACHING_ASSIGNMENTS: 'teaching_assignments',
  SUBJECTS: 'subjects',
  ATTENDANCE: 'attendance',
  FEE_CHALLANS: 'fee_challans',
  PAYMENTS: 'payments',
  EXAMINATIONS: 'examinations',
  STUDY_MATERIALS: 'study_materials',
  GENERATED_PAPERS: 'generated_papers',
  ONLINE_EXAM_ATTEMPTS: 'online_exam_attempts',
  MARKS_RECORDS: 'marks_records',
  EXAM_SETTINGS: 'exam_settings',
  NOTIFICATIONS: 'notifications',
  AUDIT_LOGS: 'audit_logs',
};

export function tenantCollectionPath(schoolId, subcollection) {
  if (!schoolId || typeof schoolId !== 'string') {
    throw new Error('A valid schoolId is required for tenant-scoped Firestore paths.');
  }
  return `${ROOT_COLLECTIONS.SCHOOLS}/${schoolId.trim()}/${subcollection}`;
}

export function tenantDocPath(schoolId, subcollection, docId) {
  if (!docId || typeof docId !== 'string') {
    throw new Error('A valid docId is required.');
  }
  return `${tenantCollectionPath(schoolId, subcollection)}/${docId.trim()}`;
}

export function storagePathForTenant(schoolId, category, filename) {
  const safeName = String(filename || 'file').replace(/[^a-zA-Z0-9._-]/g, '_');
  const safeCategory = String(category || 'uploads').replace(/[^a-zA-Z0-9_-]/g, '_');
  return `schools/${String(schoolId).trim()}/${safeCategory}/${Date.now()}_${safeName}`;
}
