import { NextResponse } from 'next/server';
import { getDb, appendAuditLog } from '@/lib/server/db';
import { getAllPlans, getPlatformSettings, saveSchool, saveSubscription, appendSubscriptionHistory } from '@/lib/server/saas';
import { hashPassword, createSession, attachSessionCookie, getClientIp, sanitizeUrl, publicUserDto } from '@/lib/server/auth';
import { addDaysToDate, toIsoDate } from '@/lib/subscriptionUtils';

export async function POST(request) {
  try {
    const body = await request.json();
    const db = getDb();
    const name = String(body.name || body.schoolName || '').trim();
    const contactEmail = String(body.contactEmail || body.email || '').trim().toLowerCase();
    const adminName = String(body.adminName || body.principalName || 'School Administrator').trim();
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

    const rawCode = String(body.code || '').trim().toUpperCase();
    const code =
      rawCode ||
      `${name
        .replace(/[^A-Za-z]/g, '')
        .slice(0, 3)
        .toUpperCase()
        .padEnd(3, 'S')}-${Math.floor(100 + Math.random() * 900)}`;

    const dupSchool = db
      .prepare('SELECT id FROM schools WHERE UPPER(code) = ? OR LOWER(contact_email) = ?')
      .get(code.toUpperCase(), contactEmail);
    if (dupSchool) {
      return NextResponse.json(
        { success: false, error: 'A school with this code or contact email already exists.' },
        { status: 409 }
      );
    }

    const settings = getPlatformSettings(db);
    const plans = getAllPlans(db);
    const requestedPlan = String(body.subscriptionPlan || body.planId || '').trim().toLowerCase();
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
      campusName: String(body.campusName || 'Main Campus').trim(),
      board: String(body.board || 'Federal Board (FBISE)').trim(),
      district: String(body.district || body.city || 'Islamabad').trim(),
      address: String(body.address || '').trim(),
      contactEmail,
      contactPhone: String(body.contactPhone || body.phone || '').trim(),
      principalName: adminName,
      principalEmail: contactEmail,
      principalPhone: String(body.contactPhone || body.phone || '').trim(),
      logoUrl: sanitizeUrl(body.logoUrl || ''),
      brandColor: String(body.brandColor || '#1e1b4b'),
      status: 'active',
      subscriptionPlan: plan?.name || 'Trial',
      studentsCount: 0,
      teachersCount: 0,
      joinedDate: today,
      settings: body.settings || {},
    };

    const subscription = {
      id: `sub-${schoolId}`,
      schoolId,
      planId: plan?.id || 'plan-trial',
      planName: plan?.name || 'Trial',
      billingCycle: 'trial',
      status: 'trial',
      startDate: today,
      expiryDate: addDaysToDate(today, trialDays),
      isTrial: true,
      discountPercent: 0,
      complimentaryDays: trialDays,
      amountPaid: 0,
      expiredAccessPolicy: settings.defaultExpiredAccessPolicy || 'read_only',
      gracePeriodDays: Number(settings.defaultGracePeriodDays ?? 7),
      autoRenew: false,
      updatedAt: today,
    };

    saveSchool(db, school);
    saveSubscription(db, subscription);
    appendSubscriptionHistory(db, {
      id: `subh-${Date.now()}`,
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
    });

    // Create school-admin user if email is not already taken
    let createdUser = db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(contactEmail);
    if (!createdUser) {
      const userId = `usr-admin-${Date.now()}`;
      const passwordHash = password ? hashPassword(password) : null;
      db.prepare(`
        INSERT INTO users (id, email, password_hash, full_name, role, school_id, is_active, is_verified, payload, created_at, updated_at)
        VALUES (?, ?, ?, ?, 'school-admin', ?, 1, 1, ?, ?, ?)
      `).run(
        userId,
        contactEmail,
        passwordHash,
        adminName,
        schoolId,
        JSON.stringify({ title: 'Principal & School Admin' }),
        now,
        now
      );
      createdUser = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    }

    appendAuditLog(db, {
      schoolId,
      schoolName: school.name,
      actorName: adminName,
      actorRole: 'School Admin',
      action: `Registered new institution workspace "${school.name}" (${school.code})`,
      module: 'Onboarding',
      targetType: 'school',
      targetId: schoolId,
      ipAddress: getClientIp(request),
    });

    const session = createSession(createdUser, { rememberMe: true, authMode: password ? 'password' : 'onboarding' });
    const response = NextResponse.json(
      {
        success: true,
        school,
        subscription,
        token: session.token,
        expiresAt: session.expiresAt,
        user: publicUserDto(createdUser),
      },
      { status: 201 }
    );
    return attachSessionCookie(response, request, session.token, session.maxAgeSeconds);
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Registration failed' }, { status: 500 });
  }
}
