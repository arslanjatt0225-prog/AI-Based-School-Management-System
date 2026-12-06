import { NextResponse } from 'next/server';
import { getDb, appendAuditLog } from '@/lib/server/db';
import { requireSuperAdmin } from '@/lib/server/auth';
import {
  getSchoolById,
  findOrCreateSchoolSubscription,
  saveSubscription,
  appendSubscriptionHistory,
  enrichSubscription,
} from '@/lib/server/saas';
import { addMonthsToDate, addYearsToDate, toIsoDate } from '@/lib/subscriptionUtils';

export async function PATCH(request, context) {
  const { ctx, errorResponse } = requireSuperAdmin(request);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const body = await request.json();
  const action = String(body.action || '').toLowerCase();

  const db = getDb();
  const school = getSchoolById(db, id);
  if (!school) return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });

  const current = findOrCreateSchoolSubscription(db, school);
  const today = toIsoDate(new Date());
  const updatedSub = { ...current, updatedAt: today };

  if (action === 'activate') {
    updatedSub.status = 'active';
  } else if (action === 'pause' || action === 'suspend') {
    updatedSub.status = 'suspended';
  } else if (action === 'cancel') {
    updatedSub.status = 'cancelled';
    updatedSub.autoRenew = false;
  } else if (action === 'renew') {
    const base = current.expiryDate && current.expiryDate > today ? current.expiryDate : today;
    updatedSub.expiryDate = current.billingCycle === 'monthly' ? addMonthsToDate(base, 1) : addYearsToDate(base, 1);
    updatedSub.status = 'active';
    updatedSub.isTrial = false;
    updatedSub.amountPaid = Number(current.amountPaid || 0) + Number(body.amountRecorded || 0);
  } else if (action === 'policy_updated') {
    if (body.expiredAccessPolicy) updatedSub.expiredAccessPolicy = body.expiredAccessPolicy;
    if (body.gracePeriodDays !== undefined) updatedSub.gracePeriodDays = Number(body.gracePeriodDays);
    if (body.autoRenew !== undefined) updatedSub.autoRenew = Boolean(body.autoRenew);
  } else {
    return NextResponse.json({ success: false, error: 'Unsupported subscription action.' }, { status: 400 });
  }

  saveSubscription(db, updatedSub);

  const historyEntry = appendSubscriptionHistory(db, {
    id: `subh-${Date.now()}`,
    schoolId: id,
    subscriptionId: updatedSub.id,
    action,
    previousPlan: current.planName,
    newPlan: updatedSub.planName,
    previousExpiry: current.expiryDate,
    newExpiry: updatedSub.expiryDate,
    amountRecorded: Number(body.amountRecorded || 0),
    performedBy: ctx.userName,
    notes: body.notes || `Subscription action: ${action}`,
    timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
  });

  const auditLog = appendAuditLog(db, {
    schoolId: id,
    schoolName: school.name,
    actorName: ctx.userName,
    actorRole: 'Super Admin',
    action: `Applied subscription action "${action}" on "${school.name}"`,
    module: 'Subscriptions',
    targetType: 'subscription',
    targetId: updatedSub.id,
    ipAddress: ctx.ip,
  });

  return NextResponse.json({
    success: true,
    school,
    subscription: enrichSubscription(db, updatedSub, school),
    historyEntry,
    auditLog,
  });
}
