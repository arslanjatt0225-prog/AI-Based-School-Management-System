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
      ? db.prepare('SELECT payload FROM generated_papers ORDER BY created_at DESC').all()
      : db.prepare('SELECT payload FROM generated_papers WHERE school_id = ? ORDER BY created_at DESC').all(schoolId);
  return NextResponse.json({ success: true, papers: rows.map(parsePayload) });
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
    const id = body.id ? String(body.id) : `pap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const paper = {
      ...body,
      id,
      schoolId,
      examinationId: body.examinationId || '',
      subject: body.subject || '',
      status: body.status || 'draft',
      createdAt: body.createdAt || now,
      updatedAt: now,
    };

    db.prepare(`
      INSERT OR REPLACE INTO generated_papers (id, school_id, examination_id, subject, status, payload, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(paper.id, schoolId, paper.examinationId, paper.subject, paper.status, JSON.stringify(paper), paper.createdAt, now);

    return NextResponse.json({ success: true, paper }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to save paper' }, { status: 500 });
  }
}
