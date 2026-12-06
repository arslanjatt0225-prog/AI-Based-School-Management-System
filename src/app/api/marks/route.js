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
      ? db.prepare('SELECT payload FROM marks_records ORDER BY updated_at DESC').all()
      : db.prepare('SELECT payload FROM marks_records WHERE school_id = ? ORDER BY updated_at DESC').all(schoolId);
  return NextResponse.json({ success: true, marks: rows.map(parsePayload) });
}

export async function POST(request) {
  try {
    const body = await request.json();
    const items = Array.isArray(body.records) ? body.records : [body];
    const targetSchoolId = body.schoolId || items[0]?.schoolId || null;
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, targetSchoolId, [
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
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO marks_records
      (id, school_id, exam_id, student_id, subject, marks_obtained, total_marks, payload, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const saved = [];
    for (const item of items) {
      const id = item.id ? String(item.id) : `mrk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const rec = {
        ...item,
        id,
        schoolId,
        updatedAt: now,
      };
      stmt.run(
        rec.id,
        schoolId,
        rec.examinationId || rec.examId || '',
        String(rec.studentId || ''),
        rec.subjectName || rec.subject || '',
        Number(rec.obtainedMarks ?? rec.marksObtained ?? 0),
        Number(rec.totalMarks ?? 100),
        JSON.stringify(rec),
        now
      );
      saved.push(rec);
    }

    return NextResponse.json({ success: true, records: saved, record: saved[0] }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to save marks' }, { status: 500 });
  }
}
