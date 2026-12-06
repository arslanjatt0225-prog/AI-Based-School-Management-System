import { NextResponse } from 'next/server';
import {
  getMongoDb,
  getAllMongoSchools,
  getAllMongoPlans,
  getMongoPlatformSettings,
  findOrCreateMongoSubscription,
  enrichMongoSubscription,
  upsertDoc,
  appendMongoAuditLog,
  publicUserFromMongo,
} from '@/lib/mongodb/repo';
import { sanitizePayload, safeString, escapeRegex } from '@/lib/mongodb/tenantScope';
import {
  requireSuperAdmin,
  isPrimaryMainAdminEmail,
  hashPassword,
  sanitizeUrl,
} from '@/lib/server/auth';
import { sendAccountInvitationEmail } from '@/lib/server/mailer';
import { computeExpiryForCycle, toIsoDate } from '@/lib/subscriptionUtils';
import { validateLogoInput, normalizeLogoShape } from '@/lib/server/logoValidator';
import {
  isValidSchoolAbbreviation,
  normalizeSchoolAbbreviation,
  getSchoolBrandingVersion,
} from '@/lib/schoolBranding';

export const dynamic = 'force-dynamic';

const DEFAULT_SCHOOL_ADMIN_PASSWORD = String(
  process.env.DEFAULT_SCHOOL_ADMIN_INITIAL_PASSWORD || 'school786'
);

export async function GET(request) {
  try {
    const { errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const [schools, plans, settings, db] = await Promise.all([
      getAllMongoSchools({ includeDeleted: true }),
      getAllMongoPlans(),
      getMongoPlatformSettings(),
      getMongoDb(),
    ]);
    const planMap = new Map(plans.map((p) => [p.id, p]));

    const schoolAdmins = await db
      .collection('users')
      .find({ role: 'school-admin' }, { projection: { passwordHash: 0, _id: 0 } })
      .toArray();
    const adminBySchool = new Map();
    for (const u of schoolAdmins) {
      if (!adminBySchool.has(u.schoolId)) {
        adminBySchool.set(u.schoolId, publicUserFromMongo(u));
      }
    }

    const enrichedSchools = schools.map((s) => ({
      ...s,
      approvalStatus: s.approvalStatus || 'approved',
      schoolAdmin: adminBySchool.get(s.id) || null,
    }));

    const subscriptions = await Promise.all(
      enrichedSchools.map(async (s) => {
        const sub = await findOrCreateMongoSubscription(s);
        return enrichMongoSubscription(sub, s, {
          plan: planMap.get(sub?.planId || s?.planId),
          settings,
        });
      })
    );

    return NextResponse.json({ success: true, schools: enrichedSchools, subscriptions });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load schools' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const body = sanitizePayload(await request.json()) || {};
    const name = safeString(body.name || '', 160);
    const contactEmail = safeString(body.contactEmail || body.adminEmail || '', 160).toLowerCase();
    const rawCode = safeString(body.code || '', 32).toUpperCase();
    const code =
      rawCode ||
      `${name.replace(/[^A-Za-z0-9]/g, '').slice(0, 4).toUpperCase() || 'SCH'}-${String(Date.now()).slice(-4)}`;

    if (!name || !contactEmail) {
      return NextResponse.json(
        { success: false, error: 'School name and contact/admin email are required.' },
        { status: 400 }
      );
    }

    // Optional atomic School Admin account creation
    // If Main Admin omits custom password, strictly assign server-side default initial password
    // and force password change on first login (never hardcoded in frontend).
    const adminEmail = safeString(body.adminEmail || '', 160).toLowerCase();
    const adminName = safeString(body.adminName || body.principalName || 'School Administrator', 120);
    const adminPhone = safeString(body.adminPhone || body.contactPhone || '', 40);
    const customAdminPassword = String(body.adminPassword || body.initialPassword || '').trim();
    const shouldCreateAdmin = Boolean(adminEmail);
    const usedDefaultInitialPassword = shouldCreateAdmin && !customAdminPassword;
    const adminPassword = shouldCreateAdmin
      ? customAdminPassword || DEFAULT_SCHOOL_ADMIN_PASSWORD
      : '';

    if (adminEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(adminEmail)) {
      return NextResponse.json({ success: false, error: 'Valid School Admin email is required.' }, { status: 400 });
    }
    if (adminEmail && isPrimaryMainAdminEmail(adminEmail)) {
      return NextResponse.json(
        { success: false, error: 'This email is reserved for the primary Main Admin account.' },
        { status: 409 }
      );
    }
    if (customAdminPassword && customAdminPassword.length < 8) {
      return NextResponse.json(
        { success: false, error: 'Custom initial temporary password must be at least 8 characters long.' },
        { status: 400 }
      );
    }

    const db = await getMongoDb();
    const dupSchool = await db.collection('schools').findOne({
      $or: [
        { code: new RegExp(`^${escapeRegex(code)}$`, 'i') },
        { contactEmail: new RegExp(`^${escapeRegex(contactEmail)}$`, 'i') },
      ],
    });
    if (dupSchool) {
      return NextResponse.json(
        { success: false, error: 'A school with this code or contact email already exists.' },
        { status: 409 }
      );
    }

    if (shouldCreateAdmin) {
      const dupUser = await db.collection('users').findOne({
        email: new RegExp(`^${escapeRegex(adminEmail)}$`, 'i'),
      });
      if (dupUser) {
        return NextResponse.json(
          { success: false, error: 'A user account with this School Admin email already exists. Duplicate accounts are not allowed.' },
          { status: 409 }
        );
      }
    }

    const [settings, plans] = await Promise.all([getMongoPlatformSettings(), getAllMongoPlans()]);
    const plan =
      plans.find(
        (p) =>
          p.id === body.planId ||
          p.name.toLowerCase() === String(body.subscriptionPlan || '').toLowerCase()
      ) || plans[0];

    const today = toIsoDate(new Date());
    const now = new Date().toISOString();
    const startDate = safeString(body.startDate || today, 24).slice(0, 10);
    const billingCycle = safeString(body.billingCycle || (plan?.monthlyPrice === 0 ? 'trial' : 'annual'), 32).toLowerCase();
    const expiryDate =
      body.expiryDate
        ? safeString(body.expiryDate, 24).slice(0, 10)
        : computeExpiryForCycle(startDate, billingCycle, plan?.trialDays || 14, body.customDays || 0);

    const allowedSubStatuses = ['pending_payment', 'active', 'expired', 'suspended', 'trial'];
    const paymentStatus = safeString(body.paymentStatus || 'pending_payment', 32).toLowerCase();
    const initialSubStatus = allowedSubStatuses.includes(body.subscriptionStatus)
      ? body.subscriptionStatus
      : paymentStatus === 'paid'
      ? 'active'
      : 'pending_payment';

    const defaultPlanPrice =
      billingCycle === 'monthly'
        ? Number(plan?.monthlyPrice || 0)
        : billingCycle === 'annual' || billingCycle === 'yearly'
        ? Number(plan?.annualPrice || (plan?.monthlyPrice || 0) * 12)
        : Number(plan?.monthlyPrice || 0);
    const subscriptionPrice =
      body.subscriptionPrice !== undefined && body.subscriptionPrice !== ''
        ? Number(body.subscriptionPrice)
        : defaultPlanPrice;
    const amountPaid = Number(body.amountPaid || 0);

    // Default every newly created school to Pending Approval unless Main Admin explicitly selects approved
    const approvalStatus = body.approvalStatus === 'approved' ? 'approved' : 'pending';
    const accountStatus = ['active', 'inactive', 'suspended'].includes(body.status) ? body.status : 'active';

    // Strict 50 KB server-side validation for optional initial school logo
    let validatedLogo = { dataUrl: '', logoMeta: null, logoVersion: '' };
    if (body.logoUrl) {
      const checkLogo = await validateLogoInput(body.logoUrl, ctx.userName || ctx.email);
      if (!checkLogo.valid) {
        return NextResponse.json(
          { success: false, code: checkLogo.code, error: checkLogo.error },
          { status: 400 }
        );
      }
      validatedLogo = checkLogo;
    }
    const logoShape = normalizeLogoShape(body.logoShape);

    if (body.appShortName !== undefined && !isValidSchoolAbbreviation(body.appShortName)) {
      return NextResponse.json(
        {
          success: false,
          error: 'App abbreviation must be 1–12 characters (letters, numbers, spaces, ., &, or -).',
        },
        { status: 400 }
      );
    }
    const appShortName = normalizeSchoolAbbreviation(body.appShortName, name);

    const id = `sch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const school = {
      id,
      code,
      name,
      appShortName,
      campusName: safeString(body.campusName || 'Main Campus', 120),
      board: safeString(body.board || 'Federal Board (FBISE)', 120),
      district: safeString(body.district || 'Islamabad', 120),
      address: safeString(body.address || '', 300),
      website: sanitizeUrl(body.website || ''),
      academicSession: safeString(body.academicSession || '2026–2027', 40),
      contactEmail,
      contactPhone: safeString(body.contactPhone || adminPhone || '', 40),
      principalName: safeString(body.principalName || adminName, 120),
      principalEmail: safeString(body.principalEmail || adminEmail || contactEmail, 160).toLowerCase(),
      principalPhone: safeString(body.principalPhone || adminPhone || body.contactPhone || '', 40),
      adminName,
      adminEmail: adminEmail || contactEmail,
      adminPhone,
      logoUrl: validatedLogo.dataUrl,
      logoShape,
      logoMeta: validatedLogo.logoMeta,
      logoVersion: validatedLogo.logoVersion,
      brandingVersion: '',
      brandColor: safeString(body.brandColor || '#1e1b4b', 32),
      status: accountStatus,
      approvalStatus,
      approvedBy: approvalStatus === 'approved' ? ctx.userName || ctx.email : null,
      approvedAt: approvalStatus === 'approved' ? now : null,
      rejectedBy: null,
      rejectedAt: null,
      rejectionReason: '',
      planId: plan?.id || 'plan-standard',
      subscriptionPlan: plan?.name || 'Standard',
      subscriptionStatus: initialSubStatus,
      paymentStatus,
      studentsCount: Number(body.studentsCount || 0),
      teachersCount: Number(body.teachersCount || 0),
      joinedDate: today,
      createdBy: ctx.userName || ctx.email,
      createdAt: now,
      updatedAt: now,
    };
    school.brandingVersion = getSchoolBrandingVersion(school);

    const subscription = {
      id: `sub-${id}`,
      schoolId: id,
      planId: plan?.id || 'plan-standard',
      planName: plan?.name || 'Standard',
      billingCycle,
      status: initialSubStatus,
      paymentStatus,
      paymentMethod: safeString(body.paymentMethod || 'Bank Transfer', 64),
      transactionRef: safeString(body.transactionRef || '', 120),
      subscriptionPrice,
      amountPaid,
      startDate,
      expiryDate,
      endDate: expiryDate,
      renewalDate: safeString(body.renewalDate || expiryDate, 24).slice(0, 10),
      isTrial: billingCycle === 'trial',
      discountPercent: Number(body.discountPercent || 0),
      complimentaryDays: Number(body.complimentaryDays || 0),
      expiredAccessPolicy: body.expiredAccessPolicy || settings.defaultExpiredAccessPolicy || 'blocked',
      gracePeriodDays: Number(body.gracePeriodDays ?? settings.defaultGracePeriodDays ?? 0),
      autoRenew: body.autoRenew !== false,
      adminNotes: safeString(body.adminNotes || body.notes || '', 600),
      notes: safeString(body.notes || body.adminNotes || '', 600),
      createdAt: now,
      updatedAt: today,
    };

    const historyEntry = {
      id: `subh-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      schoolId: id,
      subscriptionId: subscription.id,
      action: 'created',
      previousPlan: null,
      newPlan: subscription.planName,
      previousExpiry: null,
      newExpiry: expiryDate,
      amountRecorded: amountPaid,
      paymentMethod: subscription.paymentMethod,
      transactionRef: subscription.transactionRef,
      performedBy: ctx.userName || ctx.email,
      notes: safeString(
        body.notes || `School provisioned with Pending Approval status on ${subscription.planName} (${billingCycle}, ${initialSubStatus}).`,
        400
      ),
      timestamp: now.replace('T', ' ').slice(0, 19),
      createdAt: now,
    };

    const tasks = [
      upsertDoc('schools', { id }, school),
      upsertDoc('subscriptions', { schoolId: id }, subscription),
      upsertDoc('subscription_history', { id: historyEntry.id }, historyEntry),
    ];

    if (amountPaid > 0) {
      const payId = `spay-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      tasks.push(
        upsertDoc('subscription_payments', { id: payId }, {
          id: payId,
          schoolId: id,
          schoolName: school.name,
          schoolCode: school.code,
          subscriptionId: subscription.id,
          planId: subscription.planId,
          planName: subscription.planName,
          billingCycle,
          amount: amountPaid,
          currency: 'PKR',
          paymentDate: today,
          method: subscription.paymentMethod,
          transactionRef: subscription.transactionRef,
          status: paymentStatus === 'paid' ? 'confirmed' : 'pending',
          targetExpiryDate: expiryDate,
          notes: subscription.adminNotes || 'Initial payment recorded during school onboarding.',
          recordedBy: ctx.userName || ctx.email,
          confirmedBy: paymentStatus === 'paid' ? ctx.userName || ctx.email : null,
          confirmedAt: paymentStatus === 'paid' ? now : null,
          createdAt: now,
          updatedAt: now,
        })
      );
    }

    let createdAdmin = null;
    if (shouldCreateAdmin) {
      const adminId = `usr-admin-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
      const adminDoc = {
        id: adminId,
        email: adminEmail,
        passwordHash: hashPassword(adminPassword),
        mustChangePassword: true,
        fullName: adminName,
        name: adminName,
        role: 'school-admin',
        schoolId: id,
        designation: 'School Administrator',
        phone: adminPhone,
        isActive: true,
        isVerified: true,
        createdBy: ctx.userName || ctx.email,
        createdAt: now,
        updatedAt: now,
      };
      tasks.push(upsertDoc('users', { id: adminId }, adminDoc));
      createdAdmin = publicUserFromMongo(adminDoc);
    }

    await Promise.all(tasks);

    let emailDelivery = null;
    if (shouldCreateAdmin && body.sendInvitationEmail) {
      emailDelivery = await sendAccountInvitationEmail({
        to: adminEmail,
        fullName: adminName,
        roleLabel: 'School Admin',
        schoolName: school.name,
        temporaryPassword: adminPassword,
        approvalPending: approvalStatus !== 'approved',
      });
    }

    const auditLog = await appendMongoAuditLog({
      schoolId: id,
      schoolName: school.name,
      actorId: ctx.userId,
      actorName: ctx.userName || ctx.email,
      actorRole: 'Main Admin',
      action: `Created school "${school.name}" (${school.code}) [${
        approvalStatus === 'approved' ? 'Approved' : 'Pending Approval'
      }, Status: ${accountStatus}, Subscription: ${initialSubStatus}]${
        createdAdmin ? ` with School Admin ${createdAdmin.email}` : ''
      }`,
      module: 'School & Account Management',
      targetType: 'school',
      targetId: id,
      ipAddress: ctx.ip,
    });

    const enrichedSub = await enrichMongoSubscription(subscription, school, { plan, settings });

    return NextResponse.json(
      {
        success: true,
        school: { ...school, schoolAdmin: createdAdmin },
        schoolAdmin: createdAdmin,
        usedDefaultInitialPassword,
        subscription: enrichedSub,
        emailDelivery,
        historyEntry,
        auditLog,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to create school' }, { status: 500 });
  }
}
