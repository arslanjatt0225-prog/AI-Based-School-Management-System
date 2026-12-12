import { NextResponse } from 'next/server';
import {
  listCollection,
  findOneDoc,
  upsertDoc,
  appendMongoAuditLog,
  publicUserFromMongo,
  getMongoSchoolById,
  getMongoDb,
} from '@/lib/mongodb/repo';
import {
  isPrimaryMainAdminEmail,
  hashPassword,
  VALID_ROLES,
  SCHOOL_ADMIN_MANAGEABLE_ROLES,
  ROLE_LABELS,
} from '@/lib/server/auth';
import { requireModulePermission } from '@/lib/server/permissionGuard';
import { sendAccountInvitationEmail } from '@/lib/server/mailer';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedSchoolId = searchParams.get('schoolId');
  const guard = await requireModulePermission(request, {
    moduleKey: 'user_accounts',
    action: 'view',
    targetSchoolId: requestedSchoolId,
    tenantOp: 'read',
  });
  if (guard.errorResponse) return guard.errorResponse;
  const { ctx, schoolId, isSuperAdmin } = guard;

  if (!isSuperAdmin && !['school-admin', 'principal'].includes(ctx.role)) {
    return NextResponse.json(
      { success: false, error: 'Only School Admin or authorized Principal can list user accounts.' },
      { status: 403 }
    );
  }

  const isAll = isSuperAdmin && !requestedSchoolId;
  const filter = isAll
    ? {}
    : !isSuperAdmin
    ? { schoolId, role: { $in: [...SCHOOL_ADMIN_MANAGEABLE_ROLES, 'school-admin'] } }
    : { schoolId };

  const users = (await listCollection('users', filter, { sort: { createdAt: -1 } })).map((u) => ({
    ...publicUserFromMongo(u),
    phone: u.phone || '',
    linkedStudentIds: Array.isArray(u.linkedStudentIds) ? u.linkedStudentIds : [],
    lastLoginAt: u.lastLoginAt || null,
    createdAt: u.createdAt || null,
  }));
  return NextResponse.json({ success: true, users, total: users.length });
}

export async function POST(request) {
  try {
    const body = sanitizePayload(await request.json()) || {};
    const guard = await requireModulePermission(request, {
      moduleKey: 'user_accounts',
      action: 'create',
      targetSchoolId: body.schoolId || null,
      tenantOp: 'write',
    });
    if (guard.errorResponse) return guard.errorResponse;
    const { ctx, schoolId, isSuperAdmin } = guard;

    if (!isSuperAdmin && ctx.role !== 'school-admin' && ctx.role !== 'principal') {
      return NextResponse.json({ success: false, error: 'Unauthorized to create user accounts.' }, { status: 403 });
    }

    const email = safeString(body.email || '', 160).toLowerCase();
    const fullName = safeString(body.fullName || body.name || '', 120);
    const phone = safeString(body.phone || '', 40);
    const password = String(body.password || '');
    const requestedRole = safeString(body.role || 'teacher', 32).toLowerCase();

    if (!VALID_ROLES.includes(requestedRole)) {
      return NextResponse.json(
        { success: false, error: 'Invalid role. Allowed roles: principal, teacher, parent (and school-admin for Main Admin).' },
        { status: 400 }
      );
    }
    if (requestedRole === 'super-admin') {
      return NextResponse.json(
        { success: false, error: 'Duplicate Main Admin accounts cannot be created.' },
        { status: 403 }
      );
    }
    if (!isSuperAdmin && !SCHOOL_ADMIN_MANAGEABLE_ROLES.includes(requestedRole)) {
      return NextResponse.json(
        {
          success: false,
          error: 'You can only create Principal, Teacher, and Parent accounts for your own school.',
        },
        { status: 403 }
      );
    }
    if (isPrimaryMainAdminEmail(email)) {
      return NextResponse.json(
        { success: false, error: 'This email is reserved for the primary Main Admin account.' },
        { status: 409 }
      );
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ success: false, error: 'A valid email address is required.' }, { status: 400 });
    }
    if (!fullName || fullName.length < 2) {
      return NextResponse.json({ success: false, error: 'Full name is required.' }, { status: 400 });
    }
    if (!password || password.length < 8) {
      return NextResponse.json(
        { success: false, error: 'An initial password of at least 8 characters is required.' },
        { status: 400 }
      );
    }

    const exists = await findOneDoc('users', { email });
    if (exists) {
      return NextResponse.json(
        { success: false, error: 'An account with this email already exists. Duplicate accounts are not allowed.' },
        { status: 409 }
      );
    }

    let linkedStudentIds = [];
    if (requestedRole === 'parent' && Array.isArray(body.linkedStudentIds) && body.linkedStudentIds.length > 0) {
      const db = await getMongoDb();
      const ids = body.linkedStudentIds.map((s) => safeString(s, 80)).filter(Boolean);
      const valid = await db
        .collection('students')
        .find({ schoolId, id: { $in: ids } }, { projection: { id: 1 } })
        .toArray();
      linkedStudentIds = valid.map((s) => s.id);
    }

    const now = new Date().toISOString();
    const id = `usr-${requestedRole}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const user = {
      id,
      email,
      name: fullName,
      fullName,
      role: requestedRole,
      schoolId,
      phone,
      linkedStudentIds,
      passwordHash: hashPassword(password),
      mustChangePassword: true,
      designation: safeString(body.designation || ROLE_LABELS[requestedRole] || requestedRole, 100),
      isActive: true,
      isVerified: true,
      createdBy: ctx.userName || ctx.email,
      createdAt: now,
      updatedAt: now,
    };
    await upsertDoc('users', { id }, user);

    const school = await getMongoSchoolById(schoolId);
    let emailDelivery = null;
    if (body.sendInvitationEmail) {
      emailDelivery = await sendAccountInvitationEmail({
        to: email,
        fullName,
        roleLabel: ROLE_LABELS[requestedRole] || requestedRole,
        schoolName: school?.name || 'School Workspace',
        temporaryPassword: password,
        approvalPending: false,
      });
    }

    await appendMongoAuditLog({
      schoolId,
      schoolName: school?.name || 'School',
      actorId: ctx.userId,
      actorName: ctx.userName || ctx.email,
      actorRole: ROLE_LABELS[ctx.role] || ctx.role,
      action: `Created ${ROLE_LABELS[requestedRole] || requestedRole} account for ${fullName} (${email})`,
      module: 'User Management',
      targetType: 'user',
      targetId: id,
      ipAddress: ctx.ip,
    });

    return NextResponse.json(
      {
        success: true,
        user: { ...publicUserFromMongo(user), phone, linkedStudentIds, createdAt: now },
        emailDelivery,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to create user' }, { status: 500 });
  }
}
