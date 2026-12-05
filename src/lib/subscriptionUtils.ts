import type {
  ExpiredAccessPolicy,
  SaasPlatformSettings,
  School,
  SchoolModuleKey,
  SchoolStatus,
  SchoolSubscription,
  SubscriptionPlan,
  SubscriptionStatus,
} from '../types';

export interface SchoolModuleMeta {
  key: SchoolModuleKey;
  label: string;
  description: string;
}

export const ALL_SCHOOL_MODULES: SchoolModuleMeta[] = [
  { key: 'students', label: 'Students Directory', description: 'Student profiles, search & exports' },
  { key: 'faculty', label: 'Faculty & Staff', description: 'Teacher rosters & assignments' },
  { key: 'classes', label: 'Classes & Sections', description: 'Class structure & room allocation' },
  { key: 'admissions', label: 'Admissions Intake', description: 'New enrollments & pipeline' },
  { key: 'attendance', label: 'Daily Attendance', description: 'Class & section attendance tracking' },
  { key: 'fees', label: 'Fee Management', description: 'Fee challans, ledger & defaulters' },
  { key: 'examinations', label: 'Examinations', description: 'Exam schedules & marks entry' },
  { key: 'ai_paper_generator', label: 'AI Paper Generator', description: 'Textbook-grounded exam generation' },
  { key: 'online_exams', label: 'Online Exams', description: 'Live digital exam room' },
  { key: 'report_cards', label: 'Report Cards', description: 'Term grade sheets & transcripts' },
  { key: 'whatsapp_messaging', label: 'WhatsApp Messaging', description: 'Parent & staff alerts' },
  { key: 'analytics', label: 'Academic Analytics', description: 'Item analysis & performance charts' },
];

export const DEFAULT_PLATFORM_SETTINGS: SaasPlatformSettings = {
  defaultExpiredAccessPolicy: 'read_only',
  defaultGracePeriodDays: 7,
  expiryWarningDays: 14,
  allowSelfRegistrationTrial: true,
  defaultTrialDays: 14,
};

export function toIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDaysToDate(isoDate: string, days: number): string {
  const base = parseIsoDate(isoDate) || new Date();
  const next = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + days));
  return next.toISOString().split('T')[0];
}

export function addMonthsToDate(isoDate: string, months: number): string {
  const base = parseIsoDate(isoDate) || new Date();
  const next = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth() + months, base.getUTCDate()));
  return next.toISOString().split('T')[0];
}

export function addYearsToDate(isoDate: string, years: number): string {
  const base = parseIsoDate(isoDate) || new Date();
  const next = new Date(Date.UTC(base.getUTCFullYear() + years, base.getUTCMonth(), base.getUTCDate()));
  return next.toISOString().split('T')[0];
}

export function parseIsoDate(isoDate?: string): Date | null {
  if (!isoDate) return null;
  const clean = isoDate.trim().slice(0, 10);
  const parts = clean.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return null;
  const [year, month, day] = parts;
  return new Date(Date.UTC(year, month - 1, day));
}

export function computeRemainingDays(expiryDate: string, now: Date = new Date()): number {
  const exp = parseIsoDate(expiryDate);
  if (!exp) return 0;
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.floor((exp.getTime() - todayUtc) / (1000 * 60 * 60 * 24));
}

export function computeEffectiveSubscriptionStatus(
  sub: SchoolSubscription | undefined,
  schoolStatus?: SchoolStatus,
  warningDays: number = 14,
  now: Date = new Date()
): SubscriptionStatus {
  if (schoolStatus === 'suspended' || sub?.status === 'suspended') {
    return 'suspended';
  }
  if (!sub) {
    return schoolStatus === 'pending' ? 'trial' : 'active';
  }
  if (sub.status === 'cancelled') {
    return 'cancelled';
  }
  const remaining = computeRemainingDays(sub.expiryDate, now);
  if (remaining < 0 || sub.status === 'expired') {
    // If expiry date was extended into the future, clear stale expired status automatically
    if (remaining >= 0 && sub.status === 'expired') {
      if (sub.isTrial || sub.billingCycle === 'trial') return 'trial';
      return remaining <= warningDays ? 'expiring_soon' : 'active';
    }
    return 'expired';
  }
  if (sub.isTrial || sub.billingCycle === 'trial') {
    return 'trial';
  }
  if (remaining <= warningDays) {
    return 'expiring_soon';
  }
  return 'active';
}

export function isSubscriptionExpiringSoon(
  sub: SchoolSubscription | undefined,
  schoolStatus?: SchoolStatus,
  windowDays: number = 30,
  now: Date = new Date()
): boolean {
  if (!sub) return false;
  const effective = computeEffectiveSubscriptionStatus(sub, schoolStatus, windowDays, now);
  if (effective === 'suspended' || effective === 'cancelled' || effective === 'expired') {
    return false;
  }
  const remaining = computeRemainingDays(sub.expiryDate, now);
  return remaining >= 0 && remaining <= windowDays;
}

export interface SchoolPortalAccessEvaluation {
  accessMode: 'full' | 'grace' | 'read_only' | 'blocked';
  effectiveStatus: SubscriptionStatus;
  remainingDays: number;
  graceDaysRemaining: number;
  alertTone: 'none' | 'warning' | 'danger';
  alertTitle: string;
  alertMessage: string;
}

export function evaluateSchoolPortalAccess(
  school: School,
  subscription: SchoolSubscription | undefined,
  warningDays: number = 14,
  now: Date = new Date()
): SchoolPortalAccessEvaluation {
  const remainingDays = subscription ? computeRemainingDays(subscription.expiryDate, now) : 365;
  const effectiveStatus = computeEffectiveSubscriptionStatus(subscription, school.status, warningDays, now);
  const policy: ExpiredAccessPolicy = subscription?.expiredAccessPolicy || 'read_only';
  const graceWindow = subscription?.gracePeriodDays ?? 7;

  if (school.status === 'deleted') {
    return {
      accessMode: 'blocked',
      effectiveStatus: 'suspended',
      remainingDays,
      graceDaysRemaining: 0,
      alertTone: 'danger',
      alertTitle: 'School Workspace Archived',
      alertMessage: 'This institution workspace has been archived by the Platform Super Admin. Contact support to restore access.',
    };
  }

  if (school.status === 'suspended' || effectiveStatus === 'suspended') {
    return {
      accessMode: 'blocked',
      effectiveStatus: 'suspended',
      remainingDays,
      graceDaysRemaining: 0,
      alertTone: 'danger',
      alertTitle: 'Institution Access Suspended',
      alertMessage:
        school.suspensionReason?.trim() ||
        'Access to this school portal is currently suspended due to administrative or billing review. All school data remains safely preserved.',
    };
  }

  if (school.status === 'inactive') {
    return {
      accessMode: 'blocked',
      effectiveStatus: 'suspended',
      remainingDays,
      graceDaysRemaining: 0,
      alertTone: 'danger',
      alertTitle: 'School Portal Deactivated',
      alertMessage: 'This school portal is temporarily deactivated by the Platform Super Admin. Data remains intact.',
    };
  }

  if (effectiveStatus === 'cancelled') {
    return {
      accessMode: policy === 'blocked' ? 'blocked' : 'read_only',
      effectiveStatus: 'cancelled',
      remainingDays,
      graceDaysRemaining: 0,
      alertTone: 'danger',
      alertTitle: 'Subscription Cancelled',
      alertMessage:
        policy === 'blocked'
          ? 'Your school subscription has been cancelled. Portal access is locked while existing records remain preserved.'
          : 'Your school subscription has been cancelled. Portal is in Read-Only mode—existing records are preserved and exportable.',
    };
  }

  if (effectiveStatus === 'expired') {
    const daysOverdue = Math.abs(remainingDays);
    if (policy === 'grace_period' && daysOverdue <= graceWindow) {
      const graceLeft = Math.max(0, graceWindow - daysOverdue);
      return {
        accessMode: 'grace',
        effectiveStatus: 'expired',
        remainingDays,
        graceDaysRemaining: graceLeft,
        alertTone: 'warning',
        alertTitle: `Subscription Expired — Grace Period Active (${graceLeft} day${graceLeft === 1 ? '' : 's'} left)`,
        alertMessage: `Your ${subscription?.planName || school.subscriptionPlan} subscription expired on ${subscription?.expiryDate}. Please renew before the grace period ends to avoid read-only restriction.`,
      };
    }

    if (policy === 'blocked') {
      return {
        accessMode: 'blocked',
        effectiveStatus: 'expired',
        remainingDays,
        graceDaysRemaining: 0,
        alertTone: 'danger',
        alertTitle: 'Subscription Expired — Access Restricted',
        alertMessage: `Your school subscription expired on ${subscription?.expiryDate}. All student, fee, and academic records remain safely preserved. Contact your Platform Administrator to renew.`,
      };
    }

    return {
      accessMode: 'read_only',
      effectiveStatus: 'expired',
      remainingDays,
      graceDaysRemaining: 0,
      alertTone: 'danger',
      alertTitle: 'Subscription Expired — Read-Only Mode',
      alertMessage: `Subscription expired on ${subscription?.expiryDate}. You can view and export existing records, but adding or editing students, faculty, and exams is disabled until renewal.`,
    };
  }

  if (effectiveStatus === 'trial') {
    if (remainingDays <= warningDays) {
      return {
        accessMode: 'full',
        effectiveStatus: 'trial',
        remainingDays,
        graceDaysRemaining: 0,
        alertTone: 'warning',
        alertTitle: `Trial Ending Soon (${remainingDays} day${remainingDays === 1 ? '' : 's'} remaining)`,
        alertMessage: `Your trial for ${subscription?.planName || school.subscriptionPlan} ends on ${subscription?.expiryDate}. Upgrade or renew to continue uninterrupted access.`,
      };
    }
    return {
      accessMode: 'full',
      effectiveStatus: 'trial',
      remainingDays,
      graceDaysRemaining: 0,
      alertTone: 'none',
      alertTitle: '',
      alertMessage: '',
    };
  }

  if (effectiveStatus === 'expiring_soon') {
    return {
      accessMode: 'full',
      effectiveStatus: 'expiring_soon',
      remainingDays,
      graceDaysRemaining: 0,
      alertTone: 'warning',
      alertTitle: `Subscription Expiring in ${remainingDays} Day${remainingDays === 1 ? '' : 's'}`,
      alertMessage: `Your ${subscription?.planName || school.subscriptionPlan} plan expires on ${subscription?.expiryDate}. Contact the Platform Super Admin to extend or renew.`,
    };
  }

  return {
    accessMode: 'full',
    effectiveStatus: 'active',
    remainingDays,
    graceDaysRemaining: 0,
    alertTone: 'none',
    alertTitle: '',
    alertMessage: '',
  };
}

export function formatSubscriptionStatusLabel(status: SubscriptionStatus): string {
  switch (status) {
    case 'active':
      return 'Active';
    case 'trial':
      return 'Trial';
    case 'expiring_soon':
      return 'Expiring Soon';
    case 'expired':
      return 'Expired';
    case 'suspended':
      return 'Suspended';
    case 'cancelled':
      return 'Cancelled';
    default:
      return status;
  }
}

export function getPlanLimitsForSchool(
  school: School,
  subscription: SchoolSubscription | undefined,
  plans: SubscriptionPlan[]
): SubscriptionPlan | undefined {
  if (subscription) {
    const byId = plans.find((p) => p.id === subscription.planId);
    if (byId) return byId;
  }
  return plans.find(
    (p) => p.name.toLowerCase() === (school.subscriptionPlan || '').toLowerCase()
  );
}

export function sanitizeProfileFilename(studentName: string, admissionNo: string): string {
  const cleanName = (studentName || 'Student')
    .trim()
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  const cleanId = (admissionNo || 'ID')
    .trim()
    .replace(/[^a-zA-Z0-9-]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `${cleanName}_${cleanId}_Profile.pdf`;
}
