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
      ? db.prepare('SELECT payload FROM teaching_assignments ORDER BY created_at DESC').all()
      : db.prepare('SELECT payload FROM teaching_assignments WHERE school_id = ? ORDER BY created_at DESC').all(schoolId);
  return NextResponse.json({ success: true, assignments: rows.map(parsePayload) });
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, body.schoolId || null, [
      'super-admin',
      'school-admin',
    ]);
    if (errorResponse) return errorResponse;

    const db = getDb();
    const check = enforceTenantOperation(db, schoolId, 'write', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    const now = new Date().toISOString();
    const id = body.id ? String(body.id) : `asg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const assignment = {
      ...body,
      id,
      schoolId,
      teacherId: String(body.teacherId || ''),
      classId: String(body.classId || ''),
      subject: String(body.subject || ''),
      createdAt: body.createdAt || now,
    };

    db.prepare(`
      INSERT OR REPLACE INTO teaching_assignments (id, school_id, teacher_id, class_id, subject, payload, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(assignment.id, schoolId, assignment.teacherId, assignment.classId, assignment.subject, JSON.stringify(assignment), assignment.createdAt);

    return NextResponse.json({ success: true, assignment }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to save assignment' }, { status: 500 });
  }
}
