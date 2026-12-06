import { NextResponse } from 'next/server';
import {
  listCollection,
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

const ALLOWED_METHODS = ['Bank Transfer', 'JazzCash', 'EasyPaisa', 'Cash', 'Card', 'Online', 'Cheque'];

export async function GET(request) {
  try {
    const { errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const schoolId = safeString(searchParams.get('schoolId') || '', 64);
    const status = safeString(searchParams.get('status') || '', 32).toLowerCase();

    const filter = {};
    if (schoolId && schoolId !== 'all') filter.schoolId = schoolId;
    if (status && status !== 'all') filter.status = status;

    const payments = await listCollection('subscription_payments', filter, {
      sort: { paymentDate: -1, createdAt: -1 },
      limit: 300,
    });
    return NextResponse.json({ success: true, payments, total: payments.length });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load subscription payments' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const body = sanitizePayload(await request.json()) || {};
    const schoolId = safeString(body.schoolId || '', 64);
    const amount = Number(body.amount || 0);
    const method = ALLOWED_METHODS.includes(body.method) ? body.method : safeString(body.method || 'Bank Transfer', 64);
    const transactionRef = safeString(body.transactionRef || '', 120);
    const today = toIsoDate(new Date());
    const paymentDate = safeString(body.paymentDate || today, 24).slice(0, 10);
    const status = ['pending', 'confirmed', 'rejected'].includes(String(body.status || '').toLowerCase())
      ? String(body.status).toLowerCase()
      : 'confirmed';
    const billingCycle = safeString(body.billingCycle || 'monthly', 32).toLowerCase();
    const notes = safeString(body.notes || '', 400);
    const autoRenewSchool = body.autoRenewSchool !== false && status === 'confirmed';

    if (!schoolId) {
      return NextResponse.json({ success: false, error: 'School selection is required.' }, { status: 400 });
    }
    if (!Number.isFinite(amount) || amount < 0) {
      return NextResponse.json({ success: false, error: 'Valid payment amount is required.' }, { status: 400 });
    }

    const [school, plans] = await Promise.all([getMongoSchoolById(schoolId), getAllMongoPlans()]);
    if (!school) {
      return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });
    }

    const currentSub = await findOrCreateMongoSubscription(school);
    const plan =
      plans.find((p) => p.id === (body.planId || currentSub?.planId)) ||
      plans[0];

    const now = new Date().toISOString();
    const id = `spay-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;

    const baseDate =
      currentSub?.expiryDate && currentSub.expiryDate > today ? currentSub.expiryDate : today;
    const requestedExpiry = body.customExpiryDate
      ? safeString(body.customExpiryDate, 24).slice(0, 10)
      : computeExpiryForCycle(baseDate, billingCycle, plan?.trialDays || 14);

    const payment = {
      id,
      schoolId,
      schoolName: school.name,
      schoolCode: school.code || '',
      subscriptionId: currentSub?.id || `sub-${schoolId}`,
      planId: plan?.id || currentSub?.planId || '',
      planName: plan?.name || currentSub?.planName || school.subscriptionPlan || 'Standard',
      billingCycle,
      amount,
      currency: safeString(body.currency || 'PKR', 12),
      paymentDate,
      method,
      transactionRef,
      status,
      targetExpiryDate: requestedExpiry,
      notes,
      recordedBy: ctx.userName,
      confirmedBy: status === 'confirmed' ? ctx.userName : null,
      confirmedAt: status === 'confirmed' ? now : null,
      createdAt: now,
      updatedAt: now,
    };

    await upsertDoc('subscription_payments', { id }, payment);

    let enrichedSub = null;
    let updatedSchool = school;
    let historyEntry = null;

    if (autoRenewSchool && currentSub) {
      const prevExpiry = currentSub.expiryDate || currentSub.endDate || today;
      const updatedSub = {
        ...currentSub,
        planId: plan?.id || currentSub.planId,
        planName: plan?.name || currentSub.planName,
        billingCycle,
        status: 'active',
        isTrial: billingCycle === 'trial',
        expiryDate: requestedExpiry,
        endDate: requestedExpiry,
        amountPaid: Number(currentSub.amountPaid || 0) + amount,
        lastPaymentDate: paymentDate,
        lastTransactionRef: transactionRef,
        updatedAt: today,
      };
      updatedSchool = {
        ...school,
        planId: updatedSub.planId,
        subscriptionPlan: updatedSub.planName,
        subscriptionStatus: 'active',
        status: school.status === 'suspended' && body.reactivateSchool !== false ? 'active' : school.status,
        updatedAt: now,
      };
      historyEntry = {
        id: `subh-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        schoolId,
        subscriptionId: updatedSub.id,
        action: 'payment_confirmed',
        previousPlan: currentSub.planName,
        newPlan: updatedSub.planName,
        previousExpiry: prevExpiry,
        newExpiry: requestedExpiry,
        amountRecorded: amount,
        paymentMethod: method,
        transactionRef,
        performedBy: ctx.userName,
        notes: notes || `Confirmed ${method} payment (${amount} PKR${transactionRef ? `, Ref: ${transactionRef}` : ''}).`,
        timestamp: now.replace('T', ' ').slice(0, 19),
        createdAt: now,
      };

      await Promise.all([
        upsertDoc('subscriptions', { schoolId }, updatedSub),
        upsertDoc('schools', { id: schoolId }, updatedSchool),
        upsertDoc('subscription_history', { id: historyEntry.id }, historyEntry),
        recordSubscriptionRenewalNotification(
          updatedSchool,
          updatedSub,
          `Payment of ${amount.toLocaleString()} PKR confirmed (${method}${transactionRef ? ` · Ref: ${transactionRef}` : ''}).`
        ),
      ]);
      enrichedSub = await enrichMongoSubscription(updatedSub, updatedSchool, { plan });
    }

    const auditLog = await appendMongoAuditLog({
      schoolId,
      schoolName: school.name,
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: 'Super Admin',
      action: `${status === 'confirmed' ? 'Confirmed' : 'Recorded ' + status} subscription payment of ${amount} PKR for "${school.name}" via ${method}${transactionRef ? ` (Ref: ${transactionRef})` : ''}`,
      module: 'Subscriptions',
      targetType: 'subscription_payment',
      targetId: id,
      ipAddress: ctx.ip,
    });

    return NextResponse.json(
      {
        success: true,
        payment,
        school: updatedSchool,
        subscription: enrichedSub,
        historyEntry,
        auditLog,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to record payment' }, { status: 500 });
  }
}
