// Isomorphic Two-Level SaaS Feature Access & RBAC Permission Catalog (Pure JavaScript)
// Level 1: Main Admin controls per-school module entitlements (`school_feature_entitlements`).
// Level 2: School Admin controls per-user & role-template granular actions (`user_permissions`, `role_permission_templates`).

export const SYSTEM_ROLES = ['super-admin', 'school-admin', 'principal', 'teacher', 'parent'];
export const SCHOOL_CONFIGURABLE_ROLES = ['school-admin', 'principal', 'teacher', 'parent'];

export const ALL_GRANULAR_ACTIONS = [
  { key: 'view', label: 'View' },
  { key: 'create', label: 'Create' },
  { key: 'edit', label: 'Edit' },
  { key: 'delete', label: 'Delete' },
  { key: 'export', label: 'Export' },
  { key: 'approve', label: 'Approve' },
  { key: 'manage', label: 'Manage' },
];

export const ACTION_LABELS = Object.fromEntries(ALL_GRANULAR_ACTIONS.map((a) => [a.key, a.label]));

/**
 * Authoritative catalog of genuinely implemented SchoolPro modules.
 * Every module here maps directly to real React views and real Next.js API endpoints.
 */
export const SYSTEM_MODULES = [
  {
    key: 'students',
    label: 'Student Management & Admissions',
    category: 'Academics',
    description: 'Student directory, admissions intake, profiles, and CSV/PDF exports',
    actions: ['view', 'create', 'edit', 'delete', 'export', 'manage'],
    eligibleRoles: ['school-admin', 'principal', 'teacher', 'parent'],
    navIds: ['students', 'admissions', 'student-search', 'excel-import'],
  },
  {
    key: 'parents',
    label: 'Parent Portal & Child Access',
    category: 'Academics',
    description: 'Parent portal overview, linked child profiles, and parent-child account linkage',
    actions: ['view', 'create', 'edit', 'delete', 'manage'],
    eligibleRoles: ['school-admin', 'principal', 'parent'],
    navIds: ['student-dashboard'],
  },
  {
    key: 'faculty',
    label: 'Teacher & Staff Management',
    category: 'Administration',
    description: 'Faculty directory, staff onboarding, and profile management',
    actions: ['view', 'create', 'edit', 'delete', 'export', 'manage'],
    eligibleRoles: ['school-admin', 'principal', 'teacher'],
    navIds: ['faculty', 'teachers'],
  },
  {
    key: 'classes',
    label: 'Classes, Sections & Curriculum',
    category: 'Academics',
    description: 'Class structures, section capacity, subjects, and teaching assignments',
    actions: ['view', 'create', 'edit', 'delete', 'manage'],
    eligibleRoles: ['school-admin', 'principal', 'teacher'],
    navIds: ['classes', 'curriculum'],
  },
  {
    key: 'student_attendance',
    label: 'Student Attendance',
    category: 'Operations',
    description: 'Daily classroom attendance marking, logs, and attendance reports',
    actions: ['view', 'create', 'edit', 'delete', 'export', 'manage'],
    eligibleRoles: ['school-admin', 'principal', 'teacher', 'parent'],
    navIds: ['attendance', 'student-attendance'],
  },
  {
    key: 'faculty_attendance',
    label: 'Faculty & Staff Attendance',
    category: 'HR & Payroll',
    description: 'Daily staff attendance tracking, leave approvals, and monthly registers',
    actions: ['view', 'create', 'edit', 'export', 'manage'],
    eligibleRoles: ['school-admin', 'principal', 'teacher'],
    navIds: ['faculty-attendance'],
  },
  {
    key: 'fees',
    label: 'Fee Management & Challans',
    category: 'Finance',
    description: 'Fee challans, payment recording, defaulter tracking, and receipts',
    actions: ['view', 'create', 'edit', 'delete', 'export', 'approve', 'manage'],
    eligibleRoles: ['school-admin', 'principal', 'teacher', 'parent'],
    navIds: ['fees', 'fee-challans', 'fee-defaulters'],
  },
  {
    key: 'payroll',
    label: 'Salary & Payroll Management',
    category: 'HR & Payroll',
    description: 'Salary structures, monthly payroll generation, approvals, and payslips',
    actions: ['view', 'create', 'edit', 'approve', 'export', 'manage'],
    eligibleRoles: ['school-admin', 'principal', 'teacher'],
    navIds: ['payroll'],
  },
  {
    key: 'expenses',
    label: 'School Expenses',
    category: 'Finance',
    description: 'School expense entries, categories, receipts, and expense audits',
    actions: ['view', 'create', 'edit', 'delete', 'export', 'manage'],
    eligibleRoles: ['school-admin', 'principal', 'teacher'],
    navIds: ['expenses'],
  },
  {
    key: 'finance_dashboard',
    label: 'Finance Dashboard & Reports',
    category: 'Finance',
    description: 'Consolidated income vs. expense analytics and financial statements',
    actions: ['view', 'export', 'manage'],
    eligibleRoles: ['school-admin', 'principal', 'teacher'],
    navIds: ['finance-dashboard'],
  },
  {
    key: 'examinations',
    label: 'Examinations & AI Paper Studio',
    category: 'Examinations',
    description: 'Exams, timetables, textbook ingestion, AI paper generation, and online exams',
    actions: ['view', 'create', 'edit', 'delete', 'approve', 'manage'],
    eligibleRoles: ['school-admin', 'principal', 'teacher', 'parent'],
    navIds: [
      'examinations',
      'exams',
      'create-exam',
      'exam-schedule',
      'paper-generator',
      'paper-blueprints',
      'paper-assembly',
      'study-material',
      'textbooks',
      'online-exams',
      'question-bank',
      'question-generation',
      'duplicate-detection',
      'exam-settings',
    ],
  },
  {
    key: 'results_reports',
    label: 'Results, Marks & Report Cards',
    category: 'Examinations',
    description: 'Exam marks entry, item analysis, academic analytics, and report cards',
    actions: ['view', 'create', 'edit', 'export', 'approve', 'manage'],
    eligibleRoles: ['school-admin', 'principal', 'teacher', 'parent'],
    navIds: [
      'marks-entry',
      'exam-marks',
      'report-cards',
      'student-results',
      'item-analysis',
      'academic-analytics',
    ],
  },
  {
    key: 'notifications',
    label: 'WhatsApp & Parent Messaging',
    category: 'Operations',
    description: 'Announcements, notifications, and parent messaging alerts',
    actions: ['view', 'create', 'manage'],
    eligibleRoles: ['school-admin', 'principal', 'teacher', 'parent'],
    navIds: ['notifications'],
  },
  {
    key: 'user_accounts',
    label: 'User Accounts & Access Control',
    category: 'Administration',
    description: 'Create and manage Principal, Teacher, and Parent accounts & permissions',
    actions: ['view', 'create', 'edit', 'delete', 'manage'],
    eligibleRoles: ['school-admin', 'principal'],
    navIds: ['user-accounts'],
  },
  {
    key: 'audit_logs',
    label: 'Audit Logs',
    category: 'Administration',
    description: 'Immutable school activity and permission change audit history',
    actions: ['view', 'export'],
    eligibleRoles: ['school-admin', 'principal'],
    navIds: ['audit-logs'],
  },
  {
    key: 'school_settings',
    label: 'School Settings & Branding',
    category: 'Administration',
    description: 'Institution profile, school logo, mobile app branding, and theme settings',
    actions: ['view', 'edit', 'manage'],
    eligibleRoles: ['school-admin', 'principal'],
    navIds: ['settings', 'theme-settings'],
  },
];

export const ALL_MODULE_KEYS = SYSTEM_MODULES.map((m) => m.key);
export const MODULE_MAP = Object.fromEntries(SYSTEM_MODULES.map((m) => [m.key, m]));

const NAV_TO_MODULE = {};
for (const mod of SYSTEM_MODULES) {
  for (const navId of mod.navIds) {
    NAV_TO_MODULE[navId] = mod.key;
  }
}

export function getModuleForNav(navId, role = '') {
  if (!navId) return null;
  if (navId === 'overview' || navId === 'user-permissions') return null;
  if (role === 'parent' && navId === 'settings') return 'parents';
  return NAV_TO_MODULE[navId] || null;
}

export function getModuleMeta(moduleKey) {
  return MODULE_MAP[moduleKey] || null;
}

export function getActionsForModule(moduleKey) {
  return MODULE_MAP[moduleKey]?.actions || [];
}

export function isRoleEligibleForModule(role, moduleKey) {
  if (role === 'super-admin') return true;
  const mod = MODULE_MAP[moduleKey];
  if (!mod) return false;
  return mod.eligibleRoles.includes(role);
}

export function isActionSupportedByModule(moduleKey, action) {
  const mod = MODULE_MAP[moduleKey];
  if (!mod) return false;
  return mod.actions.includes(action);
}

/**
 * Empty action object for a module (all false).
 */
export function buildEmptyModuleActions(moduleKey) {
  const out = {};
  for (const act of getActionsForModule(moduleKey)) {
    out[act] = false;
  }
  return out;
}

/**
 * Full action object for a module (all supported actions true).
 */
export function buildFullModuleActions(moduleKey) {
  const out = {};
  for (const act of getActionsForModule(moduleKey)) {
    out[act] = true;
  }
  return out;
}

/**
 * Default permission matrix per role (used as baseline & "Reset to School Default").
 * Strictly conservative for Teacher & Parent roles; full school control for School Admin.
 */
export function buildDefaultRolePermissions(role) {
  const matrix = {};
  for (const mod of SYSTEM_MODULES) {
    const empty = buildEmptyModuleActions(mod.key);
    if (!mod.eligibleRoles.includes(role) && role !== 'super-admin') {
      matrix[mod.key] = empty;
      continue;
    }

    if (role === 'super-admin' || role === 'school-admin') {
      matrix[mod.key] = buildFullModuleActions(mod.key);
      continue;
    }

    if (role === 'principal') {
      switch (mod.key) {
        case 'students':
        case 'parents':
        case 'faculty':
        case 'classes':
        case 'student_attendance':
        case 'faculty_attendance':
        case 'examinations':
        case 'results_reports':
        case 'notifications':
          matrix[mod.key] = { ...empty, view: true, create: true, edit: true, export: true, approve: true };
          break;
        case 'fees':
        case 'payroll':
        case 'expenses':
        case 'finance_dashboard':
        case 'audit_logs':
        case 'school_settings':
          matrix[mod.key] = { ...empty, view: true, export: true };
          break;
        case 'user_accounts':
          matrix[mod.key] = { ...empty, view: true };
          break;
        default:
          matrix[mod.key] = { ...empty, view: true };
      }
      continue;
    }

    if (role === 'teacher') {
      switch (mod.key) {
        case 'students':
          matrix[mod.key] = { ...empty, view: true };
          break;
        case 'classes':
          matrix[mod.key] = { ...empty, view: true };
          break;
        case 'student_attendance':
          matrix[mod.key] = { ...empty, view: true, create: true, edit: true };
          break;
        case 'faculty_attendance':
          matrix[mod.key] = { ...empty, view: true }; // Own attendance only when restricted
          break;
        case 'payroll':
          matrix[mod.key] = { ...empty, view: true }; // Own salary slips only
          break;
        case 'examinations':
          matrix[mod.key] = { ...empty, view: true, create: true, edit: true };
          break;
        case 'results_reports':
          matrix[mod.key] = { ...empty, view: true, create: true, edit: true };
          break;
        case 'notifications':
          matrix[mod.key] = { ...empty, view: true };
          break;
        default:
          matrix[mod.key] = empty;
      }
      continue;
    }

    if (role === 'parent') {
      switch (mod.key) {
        case 'parents':
        case 'students':
        case 'student_attendance':
        case 'fees':
        case 'examinations':
        case 'notifications':
          matrix[mod.key] = { ...empty, view: true };
          break;
        case 'results_reports':
          matrix[mod.key] = { ...empty, view: true, export: true };
          break;
        default:
          matrix[mod.key] = empty;
      }
      continue;
    }

    matrix[mod.key] = empty;
  }

  // Keep only supported actions for each module
  for (const mod of SYSTEM_MODULES) {
    const clean = {};
    for (const act of mod.actions) {
      clean[act] = Boolean(matrix[mod.key]?.[act]);
    }
    matrix[mod.key] = clean;
  }
  return matrix;
}

/**
 * Sanitize & normalize a raw permissions map against module action definitions & optional school entitlement list.
 */
export function sanitizePermissionsMatrix(rawMatrix, role, allowedSchoolModules = null) {
  const allowedSet = Array.isArray(allowedSchoolModules) ? new Set(allowedSchoolModules) : null;
  const out = {};

  for (const mod of SYSTEM_MODULES) {
    const rawMod = rawMatrix && typeof rawMatrix === 'object' ? rawMatrix[mod.key] : null;
    const eligible = role === 'super-admin' || mod.eligibleRoles.includes(role);
    const schoolAllowed = !allowedSet || allowedSet.has(mod.key);
    const clean = {};

    for (const act of mod.actions) {
      clean[act] = Boolean(eligible && schoolAllowed && rawMod && rawMod[act] === true);
    }

    // Dependency hierarchy: if any write/export/approve/manage action is enabled, automatically ensure `view` is enabled
    const hasNonView = mod.actions.some((act) => act !== 'view' && clean[act] === true);
    if (hasNonView && mod.actions.includes('view')) {
      clean.view = true;
    }

    // `manage` implies standard CRUD actions supported by the module (except delete unless explicitly checked, or keep explicit)
    if (clean.manage === true) {
      if (mod.actions.includes('view')) clean.view = true;
      if (mod.actions.includes('create')) clean.create = true;
      if (mod.actions.includes('edit')) clean.edit = true;
    }

    out[mod.key] = clean;
  }
  return out;
}

/**
 * Check whether an effective permissions matrix permits a specific module action.
 */
export function hasEffectivePermission(effectivePermissions, moduleKey, action = 'view', role = '') {
  if (role === 'super-admin') return true;
  if (!moduleKey) return true;
  if (!effectivePermissions || typeof effectivePermissions !== 'object') return false;
  const modPerms = effectivePermissions[moduleKey];
  if (!modPerms || typeof modPerms !== 'object') return false;
  if (action === 'manage') return Boolean(modPerms.manage);
  return Boolean(modPerms[action] || modPerms.manage);
}
