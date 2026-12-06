import { NextResponse } from 'next/server';
import { getDb } from '@/lib/server/db';
import { requireRole, publicUserDto } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { ctx, errorResponse } = requireRole(request, ['super-admin', 'school-admin']);
  if (errorResponse) return errorResponse;

  const db = getDb();
  const rows =
    ctx.role === 'super-admin'
      ? db.prepare('SELECT * FROM users ORDER BY created_at DESC').all()
      : db.prepare('SELECT * FROM users WHERE school_id = ? ORDER BY created_at DESC').all(ctx.schoolId);

  return NextResponse.json({ success: true, users: rows.map(publicUserDto) });
}
