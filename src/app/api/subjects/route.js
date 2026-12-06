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
      ? db.prepare('SELECT payload FROM subjects ORDER BY grade ASC, title ASC').all()
      : db.prepare('SELECT payload FROM subjects WHERE school_id = ? ORDER BY grade ASC, title ASC').all(schoolId);
  return NextResponse.json({ success: true, subjects: rows.map(parsePayload) });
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

    const title = String(body.title || body.name || '').trim();
    if (!title) return NextResponse.json({ success: false, error: 'Subject title is required.' }, { status: 400 });

    const now = new Date().toISOString();
    const id = body.id ? String(body.id) : `subj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const subject = {
      ...body,
      id,
      schoolId,
      code: String(body.code || title.slice(0, 3).toUpperCase() + '-10').trim(),
      title,
      grade: String(body.grade || 'Grade 10').trim(),
      theory: Number(body.theory ?? 75),
      practical: Number(body.practical ?? 0),
      book: String(body.book || '').trim(),
      createdAt: now,
      updatedAt: now,
    };

    db.prepare(`
      INSERT OR REPLACE INTO subjects (id, school_id, code, title, grade, payload, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(subject.id, schoolId, subject.code, subject.title, subject.grade, JSON.stringify(subject), now, now);

    return NextResponse.json({ success: true, subject }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to save subject' }, { status: 500 });
  }
}
