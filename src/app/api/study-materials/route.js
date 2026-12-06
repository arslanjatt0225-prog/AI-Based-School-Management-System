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
      ? db.prepare('SELECT payload FROM study_materials ORDER BY created_at DESC').all()
      : db.prepare('SELECT payload FROM study_materials WHERE school_id = ? ORDER BY created_at DESC').all(schoolId);
  return NextResponse.json({ success: true, materials: rows.map(parsePayload) });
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
    const id = body.id ? String(body.id) : `mat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const material = {
      ...body,
      id,
      schoolId,
      title: String(body.title || 'Study Material').trim(),
      subject: String(body.subject || '').trim(),
      grade: String(body.grade || body.class || '').trim(),
      createdAt: body.createdAt || now,
      updatedAt: now,
    };

    db.prepare(`
      INSERT OR REPLACE INTO study_materials (id, school_id, title, subject, grade, payload, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(material.id, schoolId, material.title, material.subject, material.grade, JSON.stringify(material), material.createdAt, now);

    return NextResponse.json({ success: true, material }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to save material' }, { status: 500 });
  }
}
