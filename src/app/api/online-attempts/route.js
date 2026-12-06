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
      ? db.prepare('SELECT payload FROM online_exam_attempts ORDER BY created_at DESC').all()
      : db.prepare('SELECT payload FROM online_exam_attempts WHERE school_id = ? ORDER BY created_at DESC').all(schoolId);
  return NextResponse.json({ success: true, attempts: rows.map(parsePayload) });
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, body.schoolId || null);
    if (errorResponse) return errorResponse;

    const db = getDb();
    const check = enforceTenantOperation(db, schoolId, 'write', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    const now = new Date().toISOString();
    const id = body.id ? String(body.id) : `attm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const attempt = {
      ...body,
      id,
      schoolId,
      examId: body.examId || body.examinationId || '',
      studentId: String(body.studentId || ctx.userId),
      score: Number(body.score ?? 0),
      submittedAt: body.submittedAt || now,
    };

    db.prepare(`
      INSERT OR REPLACE INTO online_exam_attempts (id, school_id, exam_id, student_id, score, payload, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(attempt.id, schoolId, attempt.examId, attempt.studentId, attempt.score, JSON.stringify(attempt), attempt.submittedAt);

    return NextResponse.json({ success: true, attempt }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to submit exam attempt' }, { status: 500 });
  }
}
