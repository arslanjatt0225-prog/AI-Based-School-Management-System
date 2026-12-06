import { NextResponse } from 'next/server';
import { getDb, parsePayload } from '@/lib/server/db';
import { requireSchoolScope } from '@/lib/server/auth';
import { enforceTenantOperation } from '@/lib/server/saas';

export async function PATCH(request, context) {
  const { id } = await context.params;
  const db = getDb();
  const row = db.prepare('SELECT school_id, payload FROM study_materials WHERE id = ?').get(id);
  if (!row) return NextResponse.json({ success: false, error: 'Material not found.' }, { status: 404 });

  const { ctx, schoolId, errorResponse } = requireSchoolScope(request, row.school_id, ['super-admin', 'school-admin', 'teacher']);
  if (errorResponse) return errorResponse;

  const check = enforceTenantOperation(db, schoolId, 'write', ctx.role);
  if (!check.allowed) {
    return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
  }

  const body = await request.json();
  const existing = parsePayload(row);
  const now = new Date().toISOString();
  const updated = { ...existing, ...body, id: existing.id, schoolId: row.school_id, updatedAt: now };

  db.prepare(`
    UPDATE study_materials SET title = ?, subject = ?, grade = ?, payload = ?, updated_at = ?
    WHERE id = ? AND school_id = ?
  `).run(updated.title || '', updated.subject || '', updated.grade || '', JSON.stringify(updated), now, id, row.school_id);

  return NextResponse.json({ success: true, material: updated });
}

export async function DELETE(request, context) {
  const { id } = await context.params;
  const db = getDb();
  const row = db.prepare('SELECT school_id FROM study_materials WHERE id = ?').get(id);
  if (!row) return NextResponse.json({ success: false, error: 'Material not found.' }, { status: 404 });

  const { ctx, schoolId, errorResponse } = requireSchoolScope(request, row.school_id, ['super-admin', 'school-admin', 'teacher']);
  if (errorResponse) return errorResponse;

  const check = enforceTenantOperation(db, schoolId, 'write', ctx.role);
  if (!check.allowed) {
    return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
  }

  db.prepare('DELETE FROM study_materials WHERE id = ? AND school_id = ?').run(id, row.school_id);
  return NextResponse.json({ success: true, deletedId: id });
}
