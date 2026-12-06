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
import { addDaysToDate, addMonthsToDate, addYearsToDate, toIsoDate } from '@/lib/subscriptionUtils';

export async function POST(request, context) {
  const { ctx, errorResponse } = requireSuperAdmin(request);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const body = await request.json();
  const amount = Math.max(1, Number(body.amount || body.value || 1));
  const unit = String(body.unit || 'months').toLowerCase();

  const db = getDb();
  const school = getSchoolById(db, id);
  if (!school) return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });

  const current = findOrCreateSchoolSubscription(db, school);
  const today = toIsoDate(new Date());
  const baseDate = current.expiryDate && current.expiryDate > today ? current.expiryDate : today;

  const nextExpiry =
    unit === 'days'
      ? addDaysToDate(baseDate, amount)
      : unit === 'years'
      ? addYearsToDate(baseDate, amount)
      : addMonthsToDate(baseDate, amount);

  const amountRecorded = body.isComplimentary ? 0 : Number(body.amountRecorded ?? body.amountPaid ?? 0);
  const updatedSub = {
    ...current,
    expiryDate: nextExpiry,
    status: current.isTrial && !amountRecorded ? 'trial' : 'active',
    discountPercent: body.discountPercent !== undefined ? Number(body.discountPercent) : current.discountPercent || 0,
    complimentaryDays:
      (current.complimentaryDays || 0) + (body.isComplimentary && unit === 'days' ? amount : 0),
    amountPaid: Number(current.amountPaid || 0) + amountRecorded,
    updatedAt: today,
  };
  saveSubscription(db, updatedSub);

  const historyEntry = appendSubscriptionHistory(db, {
    id: `subh-${Date.now()}`,
    schoolId: id,
    subscriptionId: updatedSub.id,
    action: body.isComplimentary ? 'complimentary_extension' : 'extended',
    previousPlan: current.planName,
    newPlan: updatedSub.planName,
    previousExpiry: current.expiryDate,
    newExpiry: nextExpiry,
    amountRecorded,
    performedBy: ctx.userName,
    notes: body.notes || `Extended subscription by ${amount} ${unit}.`,
    timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
  });

  const auditLog = appendAuditLog(db, {
    schoolId: id,
    schoolName: school.name,
    actorName: ctx.userName,
    actorRole: 'Super Admin',
    action: `Extended subscription for "${school.name}" by ${amount} ${unit} (new expiry: ${nextExpiry})`,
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
