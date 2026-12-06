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
      ? db.prepare('SELECT payload FROM examinations ORDER BY created_at DESC').all()
      : db.prepare('SELECT payload FROM examinations WHERE school_id = ? ORDER BY created_at DESC').all(schoolId);
  return NextResponse.json({ success: true, examinations: rows.map(parsePayload) });
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, body.schoolId || null, [
      'super-admin',
      'school-admin',
      'teacher',
    ]);
    if (errorResponse) return errorResponse;

    const db = getDb();
    const check = enforceTenantOperation(db, schoolId, 'write', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    const now = new Date().toISOString();
    const id = body.id ? String(body.id) : `exm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const examination = {
      ...body,
      id,
      schoolId,
      title: String(body.title || body.name || 'Term Examination').trim(),
      session: body.session || '2026–2027',
      status: body.status || 'scheduled',
      createdAt: body.createdAt || now,
      updatedAt: now,
    };

    db.prepare(`
      INSERT OR REPLACE INTO examinations (id, school_id, title, session, status, payload, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(examination.id, schoolId, examination.title, examination.session, examination.status, JSON.stringify(examination), examination.createdAt, now);

    return NextResponse.json({ success: true, examination }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to create examination' }, { status: 500 });
  }
}
