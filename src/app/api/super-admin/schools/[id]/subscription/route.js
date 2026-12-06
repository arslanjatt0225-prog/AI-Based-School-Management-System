import { NextResponse } from 'next/server';
import {
  getMongoSchoolById,
  getAllMongoPlans,
  findOrCreateMongoSubscription,
  enrichMongoSubscription,
  upsertDoc,
  appendMongoAuditLog,
  recordSubscriptionRenewalNotification,
} from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import { requireSuperAdmin } from '@/lib/server/auth';
import { computeExpiryForCycle, toIsoDate } from '@/lib/subscriptionUtils';

export const dynamic = 'force-dynamic';

/**
 * Full Main Admin subscription editor.
 * Allows editing every subscription, payment, renewal, duration, grace period, school name,
 * account status, transaction ref, and internal admin notes field.
 * IMPORTANT: NEVER alters school.approvalStatus (approval and subscription are strictly separate).
 */
export async function POST(request, context) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const safeId = safeString(id, 64);
    const body = sanitizePayload(await request.json()) || {};

    const [school, plans] = await Promise.all([getMongoSchoolById(safeId), getAllMongoPlans()]);
    if (!school) return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });

    const plan =
      plans.find(
        (p) => p.id === body.planId || p.name.toLowerCase() === String(body.planName || '').toLowerCase()
      ) ||
      plans.find((p) => p.id === school.planId) ||
      plans[0];
    if (!plan) {
      return NextResponse.json({ success: false, error: 'Subscription plan not found.' }, { status: 404 });
    }

    const current = await findOrCreateMongoSubscription(school);
    const today = toIsoDate(new Date());
    const now = new Date().toISOString();
    const startDate = safeString(body.startDate || current.startDate || today, 24).slice(0, 10);
    const billingCycle = safeString(body.billingCycle || current.billingCycle || 'annual', 32).toLowerCase();
    const durationDays = body.durationDays !== undefined ? Number(body.durationDays) : current.durationDays || 0;
    const expiryDate =
      body.expiryDate
        ? safeString(body.expiryDate, 24).slice(0, 10)
        : computeExpiryForCycle(startDate, billingCycle, plan.trialDays || 14, body.customDays || durationDays || 0);
    const renewalDate =
      body.renewalDate !== undefined && body.renewalDate !== ''
        ? safeString(body.renewalDate, 24).slice(0, 10)
        : current.renewalDate || expiryDate;

    const allowedStatuses = ['pending_payment', 'active', 'trial', 'expired', 'suspended', 'cancelled'];
    const isFutureOrToday = expiryDate >= today;
    const nextStatus =
      body.status && allowedStatuses.includes(body.status)
        ? body.status
        : !isFutureOrToday
        ? 'expired'
        : billingCycle === 'trial'
        ? 'trial'
        : 'active';

    const allowedPaymentStatuses = ['pending_payment', 'paid', 'partial', 'unpaid', 'overdue', 'refunded'];
    const nextPaymentStatus =
      body.paymentStatus && allowedPaymentStatuses.includes(String(body.paymentStatus).toLowerCase())
        ? String(body.paymentStatus).toLowerCase()
        : current.paymentStatus || (nextStatus === 'pending_payment' ? 'pending_payment' : 'paid');

    const defaultPrice =
      billingCycle === 'monthly'
        ? Number(plan.monthlyPrice || 0)
        : Number(plan.annualPrice || (plan.monthlyPrice || 0) * 12);
    const subscriptionPrice =
      body.subscriptionPrice !== undefined && body.subscriptionPrice !== ''
        ? Number(body.subscriptionPrice)
        : Number(current.subscriptionPrice ?? defaultPrice);

    const amountPaid =
      body.amountPaid !== undefined && body.amountPaid !== ''
        ? Number(body.amountPaid)
        : Number(current.amountPaid ?? 0);
    const amountRecorded = Number(body.amountRecorded ?? body.amountPaid ?? 0);
    const paymentMethod =
      body.paymentMethod !== undefined
        ? safeString(body.paymentMethod, 64)
        : current.paymentMethod || 'Bank Transfer';
    const transactionRef =
      body.transactionRef !== undefined
        ? safeString(body.transactionRef, 120)
        : current.transactionRef || current.lastTransactionRef || '';
    const adminNotes =
      body.adminNotes !== undefined
        ? safeString(body.adminNotes, 600)
        : body.notes !== undefined
        ? safeString(body.notes, 600)
        : current.adminNotes || current.notes || '';

    const nextSchoolName =
      body.schoolName !== undefined && safeString(body.schoolName, 160).length >= 2
        ? safeString(body.schoolName, 160)
        : school.name;
    const nextAccountStatus =
      body.accountStatus && ['active', 'inactive', 'suspended'].includes(body.accountStatus)
        ? body.accountStatus
        : school.status;

    const updatedSub = {
      ...current,
      planId: plan.id,
      planName: plan.name,
      billingCycle,
      durationDays,
      startDate,
      expiryDate,
      endDate: expiryDate,
      renewalDate,
      isTrial: billingCycle === 'trial',
      status: nextStatus,
      subscriptionPrice,
      amountPaid,
      paymentStatus: nextPaymentStatus,
      paymentMethod,
      transactionRef,
      lastTransactionRef: transactionRef || current.lastTransactionRef || '',
      lastPaymentDate: body.paymentDate ? safeString(body.paymentDate, 24).slice(0, 10) : current.lastPaymentDate || today,
      discountPercent: Number(body.discountPercent ?? current.discountPercent ?? 0),
      complimentaryDays: Number(body.complimentaryDays ?? current.complimentaryDays ?? 0),
      expiredAccessPolicy: body.expiredAccessPolicy || current.expiredAccessPolicy || 'blocked',
      gracePeriodDays: Number(body.gracePeriodDays ?? current.gracePeriodDays ?? 0),
      autoRenew: body.autoRenew !== undefined ? Boolean(body.autoRenew) : current.autoRenew,
      adminNotes,
      notes: adminNotes,
      updatedAt: today,
    };

    const updatedSchool = {
      ...school,
      name: nextSchoolName,
      status: nextAccountStatus,
      // Explicitly preserve approvalStatus untouched!
      approvalStatus: school.approvalStatus || 'approved',
      planId: plan.id,
      subscriptionPlan: plan.name,
      subscriptionStatus: nextStatus,
      paymentStatus: nextPaymentStatus,
      updatedAt: now,
    };

    const changes = [];
    if (nextSchoolName !== school.name) changes.push(`school name "${school.name}" → "${nextSchoolName}"`);
    if (current.planName !== plan.name) changes.push(`plan ${current.planName} → ${plan.name}`);
    if (current.status !== nextStatus) changes.push(`status ${current.status} → ${nextStatus}`);
    if (current.paymentStatus !== nextPaymentStatus) changes.push(`payment ${current.paymentStatus || 'n/a'} → ${nextPaymentStatus}`);
    if ((current.expiryDate || current.endDate) !== expiryDate) changes.push(`expiry ${current.expiryDate || current.endDate} → ${expiryDate}`);
    if (Number(current.subscriptionPrice ?? 0) !== subscriptionPrice) changes.push(`price PKR ${subscriptionPrice}`);
    if (Number(current.amountPaid ?? 0) !== amountPaid) changes.push(`paid PKR ${amountPaid}`);
    if (nextAccountStatus !== school.status) changes.push(`account ${school.status} → ${nextAccountStatus}`);

    const historyEntry = {
      id: `subh-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      schoolId: safeId,
      subscriptionId: updatedSub.id,
      action: current.planId === plan.id ? 'updated' : 'plan_changed',
      previousPlan: current.planName,
      newPlan: plan.name,
      previousExpiry: current.expiryDate || current.endDate || null,
      newExpiry: updatedSub.expiryDate,
      amountRecorded,
      paymentStatus: nextPaymentStatus,
      paymentMethod,
      transactionRef,
      performedBy: ctx.userName || ctx.email,
      notes: adminNotes || (changes.length ? `Updated: ${changes.join(', ')}.` : `Updated ${plan.name} subscription.`),
      timestamp: now.replace('T', ' ').slice(0, 19),
      createdAt: now,
    };

    const tasks = [
      upsertDoc('subscriptions', { schoolId: safeId }, updatedSub),
      upsertDoc('schools', { id: safeId }, updatedSchool),
      upsertDoc('subscription_history', { id: historyEntry.id }, historyEntry),
    ];

    if (body.recordPayment && amountRecorded > 0) {
      const payId = `spay-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      tasks.push(
        upsertDoc('subscription_payments', { id: payId }, {
          id: payId,
          schoolId: safeId,
          schoolName: updatedSchool.name,
          schoolCode: updatedSchool.code || '',
          subscriptionId: updatedSub.id,
          planId: plan.id,
          planName: plan.name,
          billingCycle,
          amount: amountRecorded,
          currency: 'PKR',
          paymentDate: safeString(body.paymentDate || today, 24).slice(0, 10),
          method: paymentMethod || 'Bank Transfer',
          transactionRef,
          status: nextPaymentStatus === 'paid' ? 'confirmed' : 'pending',
          targetExpiryDate: expiryDate,
          notes: adminNotes || `Payment recorded with ${plan.name} update.`,
          recordedBy: ctx.userName || ctx.email,
          confirmedBy: nextPaymentStatus === 'paid' ? ctx.userName || ctx.email : null,
          confirmedAt: nextPaymentStatus === 'paid' ? now : null,
          createdAt: now,
          updatedAt: now,
        })
      );
    }

    if (nextStatus === 'active' && (current.status === 'expired' || current.status === 'pending_payment') && isFutureOrToday) {
      tasks.push(recordSubscriptionRenewalNotification(updatedSchool, updatedSub));
    }

    await Promise.all(tasks);

    const auditLog = await appendMongoAuditLog({
      schoolId: safeId,
      schoolName: updatedSchool.name,
      actorId: ctx.userId,
      actorName: ctx.userName || ctx.email,
      actorRole: 'Main Admin',
      action: `Edited subscription for "${updatedSchool.name}": ${changes.join(', ') || `${plan.name} (${startDate} → ${expiryDate})`}`,
      module: 'Subscriptions',
      targetType: 'subscription',
      targetId: updatedSub.id,
      ipAddress: ctx.ip,
    });

    const subscription = await enrichMongoSubscription(updatedSub, updatedSchool, { plan });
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

export async function PATCH(request, context) {
  return POST(request, context);
}
