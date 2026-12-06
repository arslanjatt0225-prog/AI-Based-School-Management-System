import { NextResponse } from 'next/server';
import { getDb, appendAuditLog } from '@/lib/server/db';
import { requireSuperAdmin, sanitizeUrl } from '@/lib/server/auth';
import {
  getAllSchools,
  getAllPlans,
  getPlatformSettings,
  saveSchool,
  saveSubscription,
  appendSubscriptionHistory,
  enrichSubscription,
  findOrCreateSchoolSubscription,
} from '@/lib/server/saas';
import { addDaysToDate, addMonthsToDate, addYearsToDate, toIsoDate } from '@/lib/subscriptionUtils';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { errorResponse } = requireSuperAdmin(request);
  if (errorResponse) return errorResponse;

  const db = getDb();
  const schools = getAllSchools(db, { includeDeleted: true });
  const subscriptions = schools.map((s) => enrichSubscription(db, findOrCreateSchoolSubscription(db, s), s));
  return NextResponse.json({ success: true, schools, subscriptions });
}

export async function POST(request) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const name = String(body.name || '').trim();
    const contactEmail = String(body.contactEmail || '').trim().toLowerCase();
    const code = String(body.code || '').trim().toUpperCase();

    if (!name || !contactEmail || !code) {
      return NextResponse.json(
        { success: false, error: 'School name, unique code, and contact email are required.' },
        { status: 400 }
      );
    }

    const db = getDb();
    const dup = db
      .prepare('SELECT id FROM schools WHERE UPPER(code) = ? OR LOWER(contact_email) = ?')
      .get(code, contactEmail);
    if (dup) {
      return NextResponse.json(
        { success: false, error: 'A school with this code or contact email already exists.' },
        { status: 409 }
      );
    }

    const settings = getPlatformSettings(db);
    const plans = getAllPlans(db);
    const plan =
      plans.find((p) => p.id === body.planId || p.name.toLowerCase() === String(body.subscriptionPlan || '').toLowerCase()) ||
      plans[0];

    const today = toIsoDate(new Date());
    const startDate = body.startDate || today;
    const billingCycle = body.billingCycle || (plan.monthlyPrice === 0 ? 'trial' : 'annual');
    const expiryDate =
      body.expiryDate ||
      (billingCycle === 'annual'
        ? addYearsToDate(startDate, 1)
        : billingCycle === 'monthly'
        ? addMonthsToDate(startDate, 1)
        : addDaysToDate(startDate, plan.trialDays || 14));

    const id = `sch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const school = {
      ...body,
      id,
      code,
      name,
      campusName: String(body.campusName || 'Main Campus').trim(),
      board: String(body.board || 'Federal Board (FBISE)').trim(),
      district: String(body.district || 'Islamabad').trim(),
      address: String(body.address || '').trim(),
      contactEmail,
      contactPhone: String(body.contactPhone || '').trim(),
      principalName: String(body.principalName || 'Principal').trim(),
      principalEmail: String(body.principalEmail || contactEmail).trim().toLowerCase(),
      principalPhone: String(body.principalPhone || body.contactPhone || '').trim(),
      logoUrl: sanitizeUrl(body.logoUrl || ''),
      brandColor: body.brandColor || '#1e1b4b',
      status: body.status || 'active',
      subscriptionPlan: plan?.name || 'Standard',
      studentsCount: Number(body.studentsCount || 0),
      teachersCount: Number(body.teachersCount || 0),
      joinedDate: today,
    };

    const subscription = {
      id: `sub-${id}`,
      schoolId: id,
      planId: plan.id,
      planName: plan.name,
      billingCycle,
      status: billingCycle === 'trial' ? 'trial' : 'active',
      startDate,
      expiryDate,
      isTrial: billingCycle === 'trial',
      discountPercent: Number(body.discountPercent || 0),
      complimentaryDays: Number(body.complimentaryDays || 0),
      amountPaid: Number(body.amountPaid || 0),
      expiredAccessPolicy: body.expiredAccessPolicy || settings.defaultExpiredAccessPolicy || 'read_only',
      gracePeriodDays: Number(body.gracePeriodDays ?? settings.defaultGracePeriodDays ?? 7),
      autoRenew: body.autoRenew !== false,
      updatedAt: today,
    };

    saveSchool(db, school);
    saveSubscription(db, subscription);
    const historyEntry = appendSubscriptionHistory(db, {
      id: `subh-${Date.now()}`,
      schoolId: id,
      subscriptionId: subscription.id,
      action: 'created',
      previousPlan: null,
      newPlan: plan.name,
      previousExpiry: null,
      newExpiry: expiryDate,
      amountRecorded: subscription.amountPaid,
      performedBy: ctx.userName,
      notes: body.notes || `School provisioned on ${plan.name} (${billingCycle}).`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 19),
    });

    const auditLog = appendAuditLog(db, {
      schoolId: id,
      schoolName: school.name,
      actorName: ctx.userName,
      actorRole: 'Super Admin',
      action: `Created school "${school.name}" (${school.code}) on ${plan.name} plan`,
      module: 'Super Admin',
      targetType: 'school',
      targetId: id,
      ipAddress: ctx.ip,
    });

    return NextResponse.json(
      {
        success: true,
        school,
        subscription: enrichSubscription(db, subscription, school),
        historyEntry,
        auditLog,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to create school' }, { status: 500 });
  }
}
