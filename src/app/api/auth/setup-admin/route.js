import { NextResponse } from 'next/server';
import {
  findOneDoc,
  deleteManyDocs,
  appendMongoAuditLog,
  isMongoSuperAdminPasswordConfigured,
  publicUserFromMongo,
  getMongoDb,
} from '@/lib/mongodb/repo';
import {
  getPrimaryMainAdminEmail,
  isPrimaryMainAdminEmail,
  hashPassword,
  createSessionMongo,
  attachSessionCookie,
  getClientIp,
} from '@/lib/server/auth';

export async function POST(request) {
  try {
    if (await isMongoSuperAdminPasswordConfigured()) {
      return NextResponse.json(
        { success: false, error: 'Main Admin password is already configured. Please sign in normally.' },
        { status: 409 }
      );
    }

    const primaryEmail = getPrimaryMainAdminEmail();
    const body = await request.json();
    const email = String(body.email || primaryEmail).trim().toLowerCase();
    const fullName = String(body.fullName || 'Main Admin').trim();
    const password = String(body.password || '');

    if (!isPrimaryMainAdminEmail(email)) {
      return NextResponse.json(
        {
          success: false,
          error: `First-run Main Admin setup is restricted strictly to the authorized owner account (${primaryEmail}).`,
        },
        { status: 403 }
      );
    }

    if (!password || password.length < 8) {
      return NextResponse.json(
        { success: false, error: 'Main Admin password must be at least 8 characters long.' },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const passwordHash = hashPassword(password);
    const db = await getMongoDb();

    let target = await findOneDoc('users', { role: 'super-admin' }, { includeSensitive: true });
    if (!target) {
      target = await findOneDoc('users', { email: primaryEmail }, { includeSensitive: true });
    }

    if (target) {
      const updateRes = await db.collection('users').updateOne(
        {
          id: target.id,
          $or: [{ passwordHash: null }, { passwordHash: { $exists: false } }, { passwordHash: '' }],
        },
        {
          $set: {
            email: primaryEmail,
            role: 'super-admin',
            isPrimaryOwner: true,
            isActive: true,
            isVerified: true,
            designation: 'Primary Main Admin (Platform Owner)',
            passwordHash,
            passwordChangedAt: now,
            name: fullName || target.name || 'Main Admin',
            fullName: fullName || target.fullName || 'Main Admin',
            updatedAt: now,
          },
        }
      );
      if (updateRes.modifiedCount === 0) {
        return NextResponse.json(
          { success: false, error: 'Main Admin password is already configured. Please sign in normally.' },
          { status: 409 }
        );
      }
      target = await findOneDoc('users', { id: target.id }, { includeSensitive: true });
    } else {
      const id = 'usr-super-1';
      target = {
        id,
        email: primaryEmail,
        passwordHash,
        passwordChangedAt: now,
        name: fullName || 'Main Admin',
        fullName: fullName || 'Main Admin',
        role: 'super-admin',
        schoolId: 'sch-1',
        designation: 'Primary Main Admin (Platform Owner)',
        isPrimaryOwner: true,
        isActive: true,
        isVerified: true,
        createdAt: now,
        updatedAt: now,
      };
      await db.collection('users').insertOne(target);
    }

    await deleteManyDocs('sessions', { authMode: 'preview' });

    await appendMongoAuditLog({
      schoolId: 'platform',
      schoolName: 'Platform',
      actorId: target.id,
      actorName: target.fullName || target.name,
      actorRole: 'Super Admin',
      action: `Completed first-run Main Admin password setup for ${primaryEmail}`,
      module: 'Security',
      targetType: 'user',
      targetId: target.id,
      ipAddress: getClientIp(request),
    });

    const session = await createSessionMongo(target, { rememberMe: true, authMode: 'password' });
    const response = NextResponse.json({
      success: true,
      adminConfigured: true,
      superAdminConfigured: true,
      token: session.token,
      expiresAt: session.expiresAt,
      user: publicUserFromMongo(target),
    });
    return attachSessionCookie(response, request, session.token, session.maxAgeSeconds);
  } catch (err) {
    if (err?.code === 11000) {
      return NextResponse.json(
        { success: false, error: 'A primary Main Admin account already exists.' },
        { status: 409 }
      );
    }
    return NextResponse.json({ success: false, error: err?.message || 'Admin setup failed' }, { status: 500 });
  }
}
