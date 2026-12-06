import { NextResponse } from 'next/server';
import {
  getMongoSchoolById,
  findOrCreateMongoSubscription,
  enrichMongoSubscription,
  upsertDoc,
  patchDoc,
  appendMongoAuditLog,
  recordSubscriptionRenewalNotification,
} from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import { requireSuperAdmin } from '@/lib/server/auth';
import { computeExpiryForCycle, toIsoDate } from '@/lib/subscriptionUtils';

export const dynamic = 'force-dynamic';

export async function PATCH(request, context) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const safeId = safeString(id, 64);
    const body = sanitizePayload(await request.json()) || {};
    const action = safeString(body.action || '', 40).toLowerCase();

    const school = await getMongoSchoolById(safeId);
    if (!school) return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });

    const current = await findOrCreateMongoSubscription(school);
    const today = toIsoDate(new Date());
    const now = new Date().toISOString();
    const prevExpiry = current.expiryDate || current.endDate || today;
    const updatedSub = { ...current, updatedAt: today };
    let restoredAccess = false;

    if (action === 'activate' || action === 'reactivate') {
      updatedSub.status = 'active';
      // If reactivating an expired subscription without an explicit future expiry, grant requested cycle or 30 days
      if (prevExpiry < today) {
        const nextExpiry = body.expiryDate
          ? safeString(body.expiryDate, 24).slice(0, 10)
          : computeExpiryForCycle(today, body.billingCycle || current.billingCycle || 'monthly');
        updatedSub.expiryDate = nextExpiry;
        updatedSub.endDate = nextExpiry;
      }
      restoredAccess = true;
    } else if (action === 'pause' || action === 'suspend') {
      updatedSub.status = 'suspended';
    } else if (action === 'cancel') {
      updatedSub.status = 'cancelled';
      updatedSub.autoRenew = false;
    } else if (action === 'renew') {
      const base = prevExpiry && prevExpiry > today ? prevExpiry : today;
      const cycle = body.billingCycle || current.billingCycle || 'annual';
      const nextExpiry = body.expiryDate
        ? safeString(body.expiryDate, 24).slice(0, 10)
        : computeExpiryForCycle(base, cycle);
      updatedSub.billingCycle = cycle;
      updatedSub.expiryDate = nextExpiry;
      updatedSub.endDate = nextExpiry;
      updatedSub.status = 'active';
      updatedSub.isTrial = false;
      updatedSub.amountPaid = Number(current.amountPaid || 0) + Number(body.amountRecorded || 0);
      restoredAccess = true;
    } else if (action === 'policy_updated') {
      if (body.expiredAccessPolicy) updatedSub.expiredAccessPolicy = body.expiredAccessPolicy;
      if (body.gracePeriodDays !== undefined) updatedSub.gracePeriodDays = Number(body.gracePeriodDays);
      if (body.autoRenew !== undefined) updatedSub.autoRenew = Boolean(body.autoRenew);
    } else {
      return NextResponse.json({ success: false, error: 'Unsupported subscription action.' }, { status: 400 });
    }

    const historyEntry = {
      id: `subh-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      schoolId: safeId,
      subscriptionId: updatedSub.id,
      action,
      previousPlan: current.planName,
      newPlan: updatedSub.planName,
      previousExpiry: prevExpiry,
      newExpiry: updatedSub.expiryDate || updatedSub.endDate || prevExpiry,
      amountRecorded: Number(body.amountRecorded || 0),
      performedBy: ctx.userName,
      notes: safeString(body.notes || `Subscription action: ${action}`, 400),
      timestamp: now.replace('T', ' ').slice(0, 19),
      createdAt: now,
    };

    const schoolPatch = { subscriptionStatus: updatedSub.status, updatedAt: now };
    if (restoredAccess && school.status === 'suspended') {
      schoolPatch.status = 'active';
    }

    const tasks = [
      upsertDoc('subscriptions', { schoolId: safeId }, updatedSub),
      patchDoc('schools', { id: safeId }, schoolPatch),
      upsertDoc('subscription_history', { id: historyEntry.id }, historyEntry),
    ];

    if (restoredAccess) {
      tasks.push(recordSubscriptionRenewalNotification(school, updatedSub));
    }

    await Promise.all(tasks);

    const updatedSchool = { ...school, ...schoolPatch };
    const auditLog = await appendMongoAuditLog({
      schoolId: safeId,
      schoolName: school.name,
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: 'Super Admin',
      action: `Applied subscription action "${action}" on "${school.name}"`,
      module: 'Subscriptions',
      targetType: 'subscription',
      targetId: updatedSub.id,
      ipAddress: ctx.ip,
    });

    const subscription = await enrichMongoSubscription(updatedSub, updatedSchool);
    return NextResponse.json({
      success: true,
      school: updatedSchool,
      subscription,
      historyEntry,
      auditLog,
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update subscription' }, { status: 500 });
  }
}
