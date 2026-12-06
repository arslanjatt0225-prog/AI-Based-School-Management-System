import { NextResponse } from 'next/server';
import {
  getMongoDb,
  getAllMongoPlans,
  getMongoPlatformSettings,
  upsertDoc,
  appendMongoAuditLog,
  publicUserFromMongo,
} from '@/lib/mongodb/repo';
import { sanitizePayload, safeString, escapeRegex } from '@/lib/mongodb/tenantScope';
import {
  hashPassword,
  createSessionMongo,
  attachSessionCookie,
  getClientIp,
  sanitizeUrl,
} from '@/lib/server/auth';
import { addDaysToDate, toIsoDate } from '@/lib/subscriptionUtils';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const body = sanitizePayload(await request.json()) || {};
    const name = safeString(body.name || body.schoolName || '', 160);
    const contactEmail = safeString(body.contactEmail || body.email || '', 160).toLowerCase();
    const adminName = safeString(body.adminName || body.principalName || 'School Administrator', 120);
    const password = String(body.password || '');

    if (!name || name.length < 3) {
      return NextResponse.json({ success: false, error: 'School name must be at least 3 characters.' }, { status: 400 });
    }
    if (!contactEmail || !contactEmail.includes('@')) {
      return NextResponse.json({ success: false, error: 'A valid contact email address is required.' }, { status: 400 });
    }
    if (password && password.length < 8) {
      return NextResponse.json({ success: false, error: 'Password must be at least 8 characters long.' }, { status: 400 });
    }

    const rawCode = safeString(body.code || '', 32).toUpperCase();
    const code =
      rawCode ||
      `${name
        .replace(/[^A-Za-z]/g, '')
        .slice(0, 3)
        .toUpperCase()
        .padEnd(3, 'S')}-${Math.floor(100 + Math.random() * 900)}`;

    const db = await getMongoDb();
    const codeRegex = new RegExp(`^${escapeRegex(code)}$`, 'i');
    const emailRegex = new RegExp(`^${escapeRegex(contactEmail)}$`, 'i');

    const dupSchool = await db.collection('schools').findOne({
      $or: [{ code: codeRegex }, { contactEmail: emailRegex }],
    });
    if (dupSchool) {
      return NextResponse.json(
        { success: false, error: 'A school with this code or contact email already exists.' },
        { status: 409 }
      );
    }

    const existingUser = await db.collection('users').findOne({ email: emailRegex });
    if (existingUser) {
      return NextResponse.json(
        { success: false, error: 'An account with this email address already exists.' },
        { status: 409 }
      );
    }

    const [settings, plans] = await Promise.all([getMongoPlatformSettings(), getAllMongoPlans()]);
    const requestedPlan = safeString(body.subscriptionPlan || body.planId || '', 64).toLowerCase();
    const plan =
      plans.find((p) => p.id.toLowerCase() === requestedPlan || p.name.toLowerCase() === requestedPlan) ||
      plans.find((p) => p.code?.toLowerCase() === 'trial' || p.monthlyPrice === 0) ||
      plans[0];

    const today = toIsoDate(new Date());
    const now = new Date().toISOString();
    const schoolId = `sch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const trialDays = Number(plan?.trialDays || settings.defaultTrialDays || 14);

    const school = {
      id: schoolId,
      code,
      name,
      campusName: safeString(body.campusName || 'Main Campus', 120),
      board: safeString(body.board || 'Federal Board (FBISE)', 120),
      district: safeString(body.district || body.city || 'Islamabad', 120),
      address: safeString(body.address || '', 300),
      contactEmail,
      contactPhone: safeString(body.contactPhone || body.phone || '', 40),
      principalName: adminName,
      principalEmail: contactEmail,
      principalPhone: safeString(body.contactPhone || body.phone || '', 40),
      logoUrl: sanitizeUrl(body.logoUrl || ''),
      brandColor: safeString(body.brandColor || '#1e1b4b', 32),
      status: 'active',
      planId: plan?.id || 'plan-trial',
      subscriptionPlan: plan?.name || 'Trial',
      subscriptionStatus: 'trial',
      studentsCount: 0,
      teachersCount: 0,
      joinedDate: today,
      settings: body.settings && typeof body.settings === 'object' ? body.settings : {},
      createdAt: now,
      updatedAt: now,
    };

    const expiryDate = addDaysToDate(today, trialDays);
    const subscription = {
      id: `sub-${schoolId}`,
      schoolId,
      planId: plan?.id || 'plan-trial',
      planName: plan?.name || 'Trial',
      billingCycle: 'trial',
      status: 'trial',
      startDate: today,
      expiryDate,
      endDate: expiryDate,
      isTrial: true,
      discountPercent: 0,
      complimentaryDays: trialDays,
      amountPaid: 0,
      expiredAccessPolicy: settings.defaultExpiredAccessPolicy || 'read_only',
      gracePeriodDays: Number(settings.defaultGracePeriodDays ?? 7),
      autoRenew: false,
      createdAt: now,
      updatedAt: today,
    };

    const histId = `subh-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const userId = `usr-admin-${Date.now()}`;
    const createdUser = {
      id: userId,
      email: contactEmail,
      passwordHash: password ? hashPassword(password) : null,
      fullName: adminName,
      name: adminName,
      role: 'school-admin',
      schoolId,
      designation: 'Principal & School Admin',
      title: 'Principal & School Admin',
      isActive: true,
      isVerified: true,
      createdAt: now,
      updatedAt: now,
    };

    await Promise.all([
      upsertDoc('schools', { id: schoolId }, school),
      upsertDoc('subscriptions', { schoolId }, subscription),
      upsertDoc('subscription_history', { id: histId }, {
        id: histId,
        schoolId,
        subscriptionId: subscription.id,
        action: 'created',
        previousPlan: null,
        newPlan: subscription.planName,
        previousExpiry: null,
        newExpiry: subscription.expiryDate,
        daysChanged: trialDays,
        amountRecorded: 0,
        performedBy: adminName,
        notes: 'Self-service school registration with trial period.',
        timestamp: now.replace('T', ' ').slice(0, 19),
        createdAt: now,
      }),
      upsertDoc('users', { id: userId }, createdUser),
      appendMongoAuditLog({
        schoolId,
        schoolName: school.name,
        actorId: userId,
        actorName: adminName,
        actorRole: 'School Admin',
        action: `Registered new institution workspace "${school.name}" (${school.code})`,
        module: 'Onboarding',
        targetType: 'school',
        targetId: schoolId,
        ipAddress: getClientIp(request),
      }),
    ]);

    const session = await createSessionMongo(createdUser, {
      rememberMe: true,
      authMode: password ? 'password' : 'onboarding',
    });

    const response = NextResponse.json(
      {
        success: true,
        school,
        subscription,
        token: session.token,
        expiresAt: session.expiresAt,
        user: publicUserFromMongo(createdUser),
      },
      { status: 201 }
    );
    return attachSessionCookie(response, request, session.token, session.maxAgeSeconds);
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Registration failed' }, { status: 500 });
  }
}
