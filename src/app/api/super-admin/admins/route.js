import { NextResponse } from 'next/server';
import {
  getMongoDb,
  listCollection,
  getMongoSchoolById,
  upsertDoc,
  appendMongoAuditLog,
  publicUserFromMongo,
} from '@/lib/mongodb/repo';
import { sanitizePayload, safeString, escapeRegex } from '@/lib/mongodb/tenantScope';
import { requireSuperAdmin, isPrimaryMainAdminEmail, hashPassword, VALID_ROLES } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const schoolId = safeString(searchParams.get('schoolId') || '', 64);
    const role = safeString(searchParams.get('role') || '', 40);
    const status = safeString(searchParams.get('status') || '', 24).toLowerCase();
    const q = safeString(searchParams.get('q') || '', 120).toLowerCase();

    const filter = {};
    if (schoolId && schoolId !== 'all') filter.schoolId = schoolId;
    if (role && role !== 'all') filter.role = role;

    const rawUsers = await listCollection('users', filter, { sort: { createdAt: -1 } });
    let users = rawUsers.map((u) => ({
      ...publicUserFromMongo(u),
      phone: u.phone || '',
      lastLoginAt: u.lastLoginAt || null,
      createdAt: u.createdAt || null,
      updatedAt: u.updatedAt || null,
    }));

    if (status === 'active') users = users.filter((u) => u.isActive !== false);
    if (status === 'suspended' || status === 'inactive') users = users.filter((u) => u.isActive === false);
    if (q) {
      users = users.filter((u) =>
        [u.fullName, u.name, u.email, u.designation, u.role, u.schoolId, u.phone]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q))
      );
    }

    return NextResponse.json({ success: true, users, total: users.length });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load admin accounts' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const body = sanitizePayload(await request.json()) || {};
    const fullName = safeString(body.fullName || body.name || '', 120);
    const email = safeString(body.email || '', 160).toLowerCase();
    const password = String(body.password || '');
    const role = VALID_ROLES.includes(body.role) ? body.role : 'school-admin';
    const schoolId = safeString(body.schoolId || 'sch-1', 64);
    const designation = safeString(body.designation || (role === 'school-admin' ? 'School Administrator' : role), 100);
    const phone = safeString(body.phone || '', 40);

    if (!fullName || fullName.length < 2) {
      return NextResponse.json({ success: false, error: 'Full name must be at least 2 characters.' }, { status: 400 });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ success: false, error: 'A valid email address is required.' }, { status: 400 });
    }
    if (!password || password.length < 8) {
      return NextResponse.json({ success: false, error: 'Password must be at least 8 characters long.' }, { status: 400 });
    }

    if (role === 'super-admin') {
      return NextResponse.json(
        {
          success: false,
          error: 'Duplicate Main Admin accounts are not allowed. Only the primary owner account can hold the Main Admin role.',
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

    const school = await getMongoSchoolById(schoolId);
    if (!school || school.status === 'deleted') {
      return NextResponse.json({ success: false, error: 'Selected school workspace was not found.' }, { status: 404 });
    }

    const db = await getMongoDb();
    const existing = await db.collection('users').findOne({
      email: new RegExp(`^${escapeRegex(email)}$`, 'i'),
    });
    if (existing) {
      return NextResponse.json({ success: false, error: 'An account with this email already exists.' }, { status: 409 });
    }

    const now = new Date().toISOString();
    const id = `usr-${role === 'school-admin' ? 'admin' : 'staff'}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const userDoc = {
      id,
      email,
      passwordHash: hashPassword(password),
      fullName,
      name: fullName,
      role,
      schoolId,
      designation,
      phone,
      isActive: body.isActive !== false,
      isVerified: true,
      createdBy: ctx.userName,
      createdAt: now,
      updatedAt: now,
    };

    await upsertDoc('users', { id }, userDoc);

    const auditLog = await appendMongoAuditLog({
      schoolId,
      schoolName: school?.name || 'Platform',
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: 'Super Admin',
      action: `Created ${role} account for ${fullName} (${email})`,
      module: 'Admin Management',
      targetType: 'user',
      targetId: id,
      ipAddress: ctx.ip,
    });

    return NextResponse.json(
      {
        success: true,
        user: { ...publicUserFromMongo(userDoc), phone, createdAt: now, updatedAt: now },
        auditLog,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to create account' }, { status: 500 });
  }
}
