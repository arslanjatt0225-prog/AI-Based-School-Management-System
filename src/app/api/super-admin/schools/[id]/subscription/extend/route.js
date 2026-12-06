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
import { addDaysToDate, addMonthsToDate, addYearsToDate, toIsoDate } from '@/lib/subscriptionUtils';

export const dynamic = 'force-dynamic';

export async function POST(request, context) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const safeId = safeString(id, 64);
    const body = sanitizePayload(await request.json()) || {};
    const amount = Math.max(1, Number(body.amount || body.value || 1));
    const unit = safeString(body.unit || 'months', 16).toLowerCase();

    const school = await getMongoSchoolById(safeId);
    if (!school) return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });

    const current = await findOrCreateMongoSubscription(school);
    const today = toIsoDate(new Date());
    const now = new Date().toISOString();
    const prevExpiry = current.expiryDate || current.endDate || today;
    const baseDate = prevExpiry && prevExpiry > today ? prevExpiry : today;

    const nextExpiry =
      unit === 'days'
        ? addDaysToDate(baseDate, amount)
        : unit === 'years'
        ? addYearsToDate(baseDate, amount)
        : addMonthsToDate(baseDate, amount);

    const amountRecorded = body.isComplimentary ? 0 : Number(body.amountRecorded ?? body.amountPaid ?? 0);
    const nextStatus = current.isTrial && !amountRecorded ? 'trial' : 'active';
    const updatedSub = {
      ...current,
      expiryDate: nextExpiry,
      endDate: nextExpiry,
      status: nextStatus,
      discountPercent:
        body.discountPercent !== undefined ? Number(body.discountPercent) : current.discountPercent || 0,
      complimentaryDays:
        (current.complimentaryDays || 0) + (body.isComplimentary && unit === 'days' ? amount : 0),
      amountPaid: Number(current.amountPaid || 0) + amountRecorded,
      updatedAt: today,
    };

    const historyEntry = {
      id: `subh-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      schoolId: safeId,
      subscriptionId: updatedSub.id,
      action: body.isComplimentary ? 'complimentary_extension' : 'extended',
      previousPlan: current.planName,
      newPlan: updatedSub.planName,
      previousExpiry: prevExpiry,
      newExpiry: nextExpiry,
      amountRecorded,
      performedBy: ctx.userName,
      notes: safeString(body.notes || `Extended subscription by ${amount} ${unit}.`, 400),
      timestamp: now.replace('T', ' ').slice(0, 19),
      createdAt: now,
    };

    const tasks = [
      upsertDoc('subscriptions', { schoolId: safeId }, updatedSub),
      patchDoc('schools', { id: safeId }, { subscriptionStatus: nextStatus, updatedAt: now }),
      upsertDoc('subscription_history', { id: historyEntry.id }, historyEntry),
      recordSubscriptionRenewalNotification(
        school,
        updatedSub,
        `Extended by ${amount} ${unit} (new expiry: ${nextExpiry}).`
      ),
    ];

    if (amountRecorded > 0 && !body.isComplimentary) {
      const payId = `spay-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      tasks.push(
        upsertDoc('subscription_payments', { id: payId }, {
          id: payId,
          schoolId: safeId,
          schoolName: school.name,
          schoolCode: school.code || '',
          subscriptionId: updatedSub.id,
          planId: updatedSub.planId,
          planName: updatedSub.planName,
          billingCycle: updatedSub.billingCycle || 'custom',
          amount: amountRecorded,
          currency: 'PKR',
          paymentDate: today,
          method: safeString(body.paymentMethod || 'Bank Transfer', 64),
          transactionRef: safeString(body.transactionRef || '', 120),
          status: 'confirmed',
          targetExpiryDate: nextExpiry,
          notes: safeString(body.notes || `Extension payment (+${amount} ${unit}).`, 400),
          recordedBy: ctx.userName,
          confirmedBy: ctx.userName,
          confirmedAt: now,
          createdAt: now,
          updatedAt: now,
        })
      );
    }

    await Promise.all(tasks);

    const updatedSchool = { ...school, subscriptionStatus: nextStatus };
    const auditLog = await appendMongoAuditLog({
      schoolId: safeId,
      schoolName: school.name,
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: 'Super Admin',
      action: `Extended subscription for "${school.name}" by ${amount} ${unit} (new expiry: ${nextExpiry})`,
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
    return NextResponse.json({ success: false, error: err?.message || 'Failed to extend subscription' }, { status: 500 });
  }
}
