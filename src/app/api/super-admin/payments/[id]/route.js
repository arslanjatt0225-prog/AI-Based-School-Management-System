import { NextResponse } from 'next/server';
import {
  findOneDoc,
  patchDoc,
  deleteOneDoc,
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

export async function PATCH(request, context) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const safeId = safeString(id, 80);
    const existing = await findOneDoc('subscription_payments', { id: safeId });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Payment record not found.' }, { status: 404 });
    }

    const body = sanitizePayload(await request.json()) || {};
    const nextStatus = safeString(body.status || existing.status, 32).toLowerCase();
    if (!['pending', 'confirmed', 'rejected'].includes(nextStatus)) {
      return NextResponse.json({ success: false, error: 'Invalid payment status.' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const today = toIsoDate(new Date());
    const wasConfirmed = existing.status === 'confirmed';
    const isNowConfirming = nextStatus === 'confirmed' && !wasConfirmed;

    const updatedPayment = await patchDoc(
      'subscription_payments',
      { id: safeId },
      {
        status: nextStatus,
        transactionRef: body.transactionRef !== undefined ? safeString(body.transactionRef, 120) : existing.transactionRef,
        method: body.method !== undefined ? safeString(body.method, 64) : existing.method,
        amount: body.amount !== undefined ? Number(body.amount) : existing.amount,
        notes: body.notes !== undefined ? safeString(body.notes, 400) : existing.notes,
        confirmedBy: isNowConfirming ? ctx.userName : existing.confirmedBy,
        confirmedAt: isNowConfirming ? now : existing.confirmedAt,
        updatedAt: now,
      }
    );

    let updatedSchool = null;
    let enrichedSub = null;
    let historyEntry = null;

    const school = await getMongoSchoolById(existing.schoolId);
    if (isNowConfirming && school && body.autoRenewSchool !== false) {
      const [currentSub, plans] = await Promise.all([
        findOrCreateMongoSubscription(school),
        getAllMongoPlans(),
      ]);
      const plan = plans.find((p) => p.id === (existing.planId || currentSub?.planId)) || plans[0];
      const prevExpiry = currentSub.expiryDate || currentSub.endDate || today;
      const baseDate = prevExpiry > today ? prevExpiry : today;
      const nextExpiry =
        body.customExpiryDate
          ? safeString(body.customExpiryDate, 24).slice(0, 10)
          : existing.targetExpiryDate && existing.targetExpiryDate > today
          ? existing.targetExpiryDate
          : computeExpiryForCycle(baseDate, existing.billingCycle || currentSub.billingCycle || 'monthly', plan?.trialDays || 14);

      const updatedSub = {
        ...currentSub,
        planId: plan?.id || currentSub.planId,
        planName: plan?.name || currentSub.planName,
        billingCycle: existing.billingCycle || currentSub.billingCycle,
        status: 'active',
        paymentStatus: 'paid',
        paymentMethod: updatedPayment.method || currentSub.paymentMethod || 'Bank Transfer',
        transactionRef: updatedPayment.transactionRef || currentSub.transactionRef || '',
        isTrial: false,
        expiryDate: nextExpiry,
        endDate: nextExpiry,
        renewalDate: nextExpiry,
        amountPaid: Number(currentSub.amountPaid || 0) + Number(updatedPayment.amount || 0),
        lastPaymentDate: updatedPayment.paymentDate || today,
        lastTransactionRef: updatedPayment.transactionRef || '',
        updatedAt: today,
      };
      // IMPORTANT: Confirming payment NEVER bypasses Main Admin school approvalStatus!
      updatedSchool = {
        ...school,
        approvalStatus: school.approvalStatus || 'approved',
        planId: updatedSub.planId,
        subscriptionPlan: updatedSub.planName,
        subscriptionStatus: 'active',
        paymentStatus: 'paid',
        status: body.reactivateSchool && school.status === 'suspended' ? 'active' : school.status,
        updatedAt: now,
      };
      historyEntry = {
        id: `subh-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        schoolId: school.id,
        subscriptionId: updatedSub.id,
        action: 'payment_confirmed',
        previousPlan: currentSub.planName,
        newPlan: updatedSub.planName,
        previousExpiry: prevExpiry,
        newExpiry: nextExpiry,
        amountRecorded: Number(updatedPayment.amount || 0),
        paymentMethod: updatedPayment.method,
        transactionRef: updatedPayment.transactionRef || '',
        performedBy: ctx.userName,
        notes: updatedPayment.notes || `Manually confirmed payment (${updatedPayment.method}).`,
        timestamp: now.replace('T', ' ').slice(0, 19),
        createdAt: now,
      };

      await Promise.all([
        upsertDoc('subscriptions', { schoolId: school.id }, updatedSub),
        upsertDoc('schools', { id: school.id }, updatedSchool),
        upsertDoc('subscription_history', { id: historyEntry.id }, historyEntry),
        recordSubscriptionRenewalNotification(
          updatedSchool,
          updatedSub,
          `Payment verified (${Number(updatedPayment.amount || 0).toLocaleString()} PKR · ${updatedPayment.method}).`
        ),
      ]);
      enrichedSub = await enrichMongoSubscription(updatedSub, updatedSchool, { plan });
    }

    const auditLog = await appendMongoAuditLog({
      schoolId: existing.schoolId,
      schoolName: school?.name || existing.schoolName || 'School',
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: 'Super Admin',
      action: `Marked subscription payment ${safeId} (${updatedPayment.amount} PKR) as ${nextStatus}`,
      module: 'Subscriptions',
      severity: nextStatus === 'rejected' ? 'warning' : 'info',
      targetType: 'subscription_payment',
      targetId: safeId,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({
      success: true,
      payment: updatedPayment,
      school: updatedSchool || school,
      subscription: enrichedSub,
      historyEntry,
      auditLog,
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update payment' }, { status: 500 });
  }
}

export async function DELETE(request, context) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const safeId = safeString(id, 80);
    const existing = await findOneDoc('subscription_payments', { id: safeId });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Payment record not found.' }, { status: 404 });
    }

    await deleteOneDoc('subscription_payments', { id: safeId });
    await appendMongoAuditLog({
      schoolId: existing.schoolId,
      schoolName: existing.schoolName || 'School',
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: 'Super Admin',
      action: `Deleted payment record ${safeId} (${existing.amount} PKR)`,
      module: 'Subscriptions',
      severity: 'warning',
      targetType: 'subscription_payment',
      targetId: safeId,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, deletedId: safeId });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to delete payment' }, { status: 500 });
  }
}
