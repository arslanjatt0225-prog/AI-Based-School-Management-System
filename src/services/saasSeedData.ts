import type {
  SaasPlatformSettings,
  School,
  SchoolSubscription,
  SubscriptionHistoryEntry,
  SubscriptionPlan,
} from '../types';
import { addDaysToDate, addYearsToDate, DEFAULT_PLATFORM_SETTINGS, toIsoDate } from '../lib/subscriptionUtils.ts';

export const defaultSubscriptionPlans: SubscriptionPlan[] = [
  {
    id: 'plan-pilot',
    name: 'Pilot',
    code: 'PILOT-TRIAL',
    description: 'Evaluation plan for schools testing core student, attendance, and exam workflows.',
    monthlyPrice: 0,
    annualPrice: 0,
    currency: 'PKR',
    maxStudents: 150,
    maxTeachers: 15,
    maxBranches: 1,
    storageLimitMb: 512,
    trialDays: 14,
    enabledModules: [
      'students',
      'faculty',
      'classes',
      'admissions',
      'attendance',
      'examinations',
      'report_cards',
    ],
    customRestrictions: 'Single campus evaluation; AI Paper Generator capped at evaluation quota.',
    isActive: true,
    createdAt: '2025-06-01',
    updatedAt: '2026-01-10',
  },
  {
    id: 'plan-standard',
    name: 'Standard',
    code: 'STD-SCHOOL',
    description: 'Complete school ERP for growing academies with fee management and examinations.',
    monthlyPrice: 12000,
    annualPrice: 120000,
    currency: 'PKR',
    maxStudents: 1000,
    maxTeachers: 60,
    maxBranches: 2,
    storageLimitMb: 5120,
    trialDays: 14,
    enabledModules: [
      'students',
      'faculty',
      'classes',
      'admissions',
      'attendance',
      'fees',
      'examinations',
      'online_exams',
      'report_cards',
      'whatsapp_messaging',
    ],
    customRestrictions: 'Up to 2 branches; standard parent WhatsApp alerts included.',
    isActive: true,
    createdAt: '2025-06-01',
    updatedAt: '2026-01-10',
  },
  {
    id: 'plan-enterprise',
    name: 'Enterprise School',
    code: 'ENT-CAMPUS',
    description: 'Unlimited-scale multi-branch suite with AI Paper Generator and psychometric analytics.',
    monthlyPrice: 28000,
    annualPrice: 280000,
    currency: 'PKR',
    maxStudents: 5000,
    maxTeachers: 300,
    maxBranches: 10,
    storageLimitMb: 25600,
    trialDays: 30,
    enabledModules: [
      'students',
      'faculty',
      'classes',
      'admissions',
      'attendance',
      'fees',
      'examinations',
      'ai_paper_generator',
      'online_exams',
      'report_cards',
      'whatsapp_messaging',
      'analytics',
    ],
    customRestrictions: 'Full multi-campus governance & dedicated onboarding.',
    isActive: true,
    createdAt: '2025-06-01',
    updatedAt: '2026-01-10',
  },
];

export function buildDefaultSubscriptions(schools: School[]): SchoolSubscription[] {
  const today = toIsoDate(new Date());
  return schools.map((school, idx) => {
    const plan =
      defaultSubscriptionPlans.find(
        (p) => p.name.toLowerCase() === (school.subscriptionPlan || '').toLowerCase()
      ) || defaultSubscriptionPlans[1];

    // Give sch-2 an expiring_soon window so upcoming expiration alerts are immediately demonstrable cleanly
    const expiryDate =
      idx === 1
        ? addDaysToDate(today, 9)
        : idx === 2
        ? addDaysToDate(today, 24)
        : addYearsToDate(school.joinedDate || today, 2);

    return {
      id: `sub-${school.id}`,
      schoolId: school.id,
      planId: plan.id,
      planName: plan.name,
      billingCycle: plan.monthlyPrice === 0 ? 'trial' : 'annual',
      status: school.status === 'suspended' ? 'suspended' : plan.monthlyPrice === 0 ? 'trial' : 'active',
      startDate: school.joinedDate || today,
      expiryDate,
      isTrial: plan.monthlyPrice === 0,
      discountPercent: 0,
      complimentaryDays: 0,
      amountPaid: 0,
      expiredAccessPolicy: 'read_only',
      gracePeriodDays: 7,
      autoRenew: true,
      notes: 'Initial tenant subscription provisioned.',
      updatedAt: school.joinedDate || today,
    };
  });
}

export function buildInitialSubscriptionHistory(
  subscriptions: SchoolSubscription[]
): SubscriptionHistoryEntry[] {
  return subscriptions.map((sub) => ({
    id: `hist-init-${sub.schoolId}`,
    schoolId: sub.schoolId,
    subscriptionId: sub.id,
    action: 'assigned',
    newPlan: sub.planName,
    newExpiry: sub.expiryDate,
    actorName: 'System Provisioner',
    actorRole: 'super-admin',
    notes: `Initial ${sub.planName} subscription provisioned (${sub.startDate} to ${sub.expiryDate}).`,
    timestamp: `${sub.startDate} 09:00:00`,
  }));
}

export const defaultPlatformSettings: SaasPlatformSettings = {
  ...DEFAULT_PLATFORM_SETTINGS,
};
