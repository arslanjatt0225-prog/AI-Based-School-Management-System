import { NextResponse } from 'next/server';
import { getAuthContext, getPrimaryMainAdminEmail } from '@/lib/server/auth';
import {
  findOneDoc,
  isMongoAdminPasswordConfigured,
  isMongoSuperAdminPasswordConfigured,
  publicUserFromMongo,
} from '@/lib/mongodb/repo';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const [adminConfigured, superAdminConfigured] = await Promise.all([
      isMongoAdminPasswordConfigured(),
      isMongoSuperAdminPasswordConfigured(),
    ]);
    const ctx = getAuthContext(request);
    let user = null;
    if (ctx.authenticated) {
      const found = await findOneDoc('users', { id: ctx.userId }, { includeSensitive: true });
      user = found
        ? { ...publicUserFromMongo(found), role: ctx.role, schoolId: ctx.schoolId }
        : { id: ctx.userId, email: ctx.email, fullName: ctx.userName, role: ctx.role, schoolId: ctx.schoolId, isActive: true };
    }
    return NextResponse.json({
      success: true,
      engine: 'mongodb',
      adminConfigured,
      superAdminConfigured,
      primaryAdminEmail: getPrimaryMainAdminEmail(),
      authenticated: ctx.authenticated,
      user,
      authMode: ctx.authMode || null,
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Auth status failed' }, { status: 500 });
  }
}
