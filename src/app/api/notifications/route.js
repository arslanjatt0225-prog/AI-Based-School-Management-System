import { NextResponse } from 'next/server';
import { getDb, parsePayload } from '@/lib/server/db';
import { requireSchoolScope } from '@/lib/server/auth';
import { enforceTenantOperation } from '@/lib/server/saas';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedSchoolId = searchParams.get('schoolId');
  const { ctx, schoolId, errorResponse } = requireSchoolScope(request, requestedSchoolId);
  if (errorResponse) return errorResponse;

  const db = getDb();
  const rows =
    ctx.role === 'super-admin' && !requestedSchoolId
      ? db.prepare('SELECT payload FROM notifications ORDER BY created_at DESC LIMIT 100').all()
      : db.prepare('SELECT payload FROM notifications WHERE school_id = ? ORDER BY created_at DESC LIMIT 100').all(schoolId);
  return NextResponse.json({ success: true, notifications: rows.map(parsePayload) });
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, body.schoolId || null, [
      'super-admin',
      'school-admin',
      'teacher',
      'receptionist',
      'accountant',
    ]);
    if (errorResponse) return errorResponse;

    const db = getDb();
    const check = enforceTenantOperation(db, schoolId, 'write', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    const now = new Date().toISOString();
    const id = `ntf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const notification = {
      ...body,
      id,
      schoolId,
      title: String(body.title || 'School Announcement').trim(),
      channel: String(body.channel || 'in_app'),
      recipientRole: String(body.recipientRole || 'all'),
      status: 'sent',
      sentBy: ctx.userName,
      createdAt: now,
    };

    db.prepare(`
      INSERT INTO notifications (id, school_id, title, channel, recipient_role, status, payload, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(notification.id, schoolId, notification.title, notification.channel, notification.recipientRole, notification.status, JSON.stringify(notification), now);

    return NextResponse.json({ success: true, notification }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to create notification' }, { status: 500 });
  }
}
