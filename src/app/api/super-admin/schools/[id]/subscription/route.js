import { NextResponse } from 'next/server';
import { getDb, appendAuditLog } from '@/lib/server/db';
import { requireSuperAdmin } from '@/lib/server/auth';
import {
  getSchoolById,
  getAllPlans,
  saveSchool,
  findOrCreateSchoolSubscription,
  saveSubscription,
  appendSubscriptionHistory,
  enrichSubscription,
} from '@/lib/server/saas';
import { addDaysToDate, addMonthsToDate, addYearsToDate, toIsoDate } from '@/lib/subscriptionUtils';

export async function POST(request, context) {
  const { ctx, errorResponse } = requireSuperAdmin(request);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const body = await request.json();
  const db = getDb();
  const school = getSchoolById(db, id);
  if (!school) return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });

  const plans = getAllPlans(db);
  const plan =
    plans.find((p) => p.id === body.planId || p.name.toLowerCase() === String(body.planName || '').toLowerCase()) ||
    plans[0];
  if (!plan) return NextResponse.json({ success: false, error: 'Subscription plan not found.' }, { status: 404 });

  const current = findOrCreateSchoolSubscription(db, school);
  const today = toIsoDate(new Date());
  const startDate = body.startDate || current.startDate || today;
  const billingCycle = body.billingCycle || current.billingCycle || 'annual';
  const expiryDate =
    body.expiryDate ||
    (billingCycle === 'annual'
      ? addYearsToDate(startDate, 1)
      : billingCycle === 'monthly'
      ? addMonthsToDate(startDate, 1)
      : addDaysToDate(startDate, plan.trialDays || 14));

  const updatedSub = {
    ...current,
    planId: plan.id,
    planName: plan.name,
    billingCycle,
    startDate,
    expiryDate,
    isTrial: billingCycle === 'trial',
    status: billingCycle === 'trial' ? 'trial' : 'active',
    discountPercent: Number(body.discountPercent ?? current.discountPercent ?? 0),
    amountPaid: Number(body.amountPaid ?? current.amountPaid ?? 0),
    expiredAccessPolicy: body.expiredAccessPolicy || current.expiredAccessPolicy || 'read_only',
    gracePeriodDays: Number(body.gracePeriodDays ?? current.gracePeriodDays ?? 7),
    autoRenew: body.autoRenew !== undefined ? Boolean(body.autoRenew) : current.autoRenew,
    updatedAt: today,
  };
  saveSubscription(db, updatedSub);

  const updatedSchool = { ...school, subscriptionPlan: plan.name };
  saveSchool(db, updatedSchool);

  const historyEntry = appendSubscriptionHistory(db, {
    id: `subh-${Date.now()}`,
    schoolId: id,
    subscriptionId: updatedSub.id,
    action: current.planId === plan.id ? 'updated' : 'plan_changed',
    previousPlan: current.planName,
    newPlan: plan.name,
    previousExpiry: current.expiryDate,
    newExpiry: updatedSub.expiryDate,
    amountRecorded: Number(body.amountRecorded ?? body.amountPaid ?? 0),
    performedBy: ctx.userName,
    notes: body.notes || `Assigned ${plan.name} (${billingCycle}) plan.`,
    timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
  });

  const auditLog = appendAuditLog(db, {
    schoolId: id,
    schoolName: updatedSchool.name,
    actorName: ctx.userName,
    actorRole: 'Super Admin',
    action: `Assigned ${plan.name} subscription to "${updatedSchool.name}" (expires ${expiryDate})`,
    module: 'Subscriptions',
    targetType: 'subscription',
    targetId: updatedSub.id,
    ipAddress: ctx.ip,
  });

  return NextResponse.json({
    success: true,
    school: updatedSchool,
    subscription: enrichSubscription(db, updatedSub, updatedSchool),
    historyEntry,
    auditLog,
  });
}
