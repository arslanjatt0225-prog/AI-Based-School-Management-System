import { NextResponse } from 'next/server';
import { getDb } from '@/lib/server/db';
import { getAuthContext, isAdminPasswordConfigured, publicUserDto } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const db = getDb();
    const adminConfigured = isAdminPasswordConfigured(db);
    const ctx = getAuthContext(request);
    let user = null;
    if (ctx.authenticated) {
      const row = db.prepare('SELECT * FROM users WHERE id = ?').get(ctx.userId);
      if (row) user = publicUserDto(row);
    }
    return NextResponse.json({
      success: true,
      adminConfigured,
      authenticated: Boolean(ctx.authenticated && user),
      user,
      authMode: ctx.authMode || null,
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Auth status error' }, { status: 500 });
  }
}
