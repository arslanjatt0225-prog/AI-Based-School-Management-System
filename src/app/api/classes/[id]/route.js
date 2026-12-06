import { NextResponse } from 'next/server';
import { getDb, parsePayload, appendAuditLog } from '@/lib/server/db';
import { requireSchoolScope } from '@/lib/server/auth';
import { enforceTenantOperation, getSchoolById } from '@/lib/server/saas';

export const dynamic = 'force-dynamic';

export async function GET(request, context) {
  const { id } = await context.params;
  const db = getDb();
  const row = db.prepare('SELECT school_id, payload FROM classes WHERE id = ?').get(id);
  if (!row) return NextResponse.json({ success: false, error: 'Class not found.' }, { status: 404 });
  const { errorResponse } = requireSchoolScope(request, row.school_id);
  if (errorResponse) return errorResponse;
  return NextResponse.json({ success: true, classItem: parsePayload(row) });
}

export async function PATCH(request, context) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const row = db.prepare('SELECT school_id, payload FROM classes WHERE id = ?').get(id);
    if (!row) return NextResponse.json({ success: false, error: 'Class not found.' }, { status: 404 });
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, row.school_id, ['super-admin', 'school-admin']);
    if (errorResponse) return errorResponse;

    const check = enforceTenantOperation(db, schoolId, 'write', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    const body = await request.json();
    const existing = parsePayload(row);
    const now = new Date().toISOString();
    const updated = { ...existing, ...body, id: existing.id, schoolId: existing.schoolId || schoolId, updatedAt: now };

    db.prepare(`
      UPDATE classes
      SET name = ?, section = ?, grade_level = ?, academic_session = ?, payload = ?, updated_at = ?
      WHERE id = ? AND school_id = ?
    `).run(
      updated.name,
      updated.section || 'A',
      updated.gradeLevel || updated.name,
      updated.academicSession || '2026–2027',
      JSON.stringify(updated),
      now,
      id,
      row.school_id
    );

    return NextResponse.json({ success: true, classItem: updated });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update class' }, { status: 500 });
  }
}

export async function DELETE(request, context) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const row = db.prepare('SELECT school_id, payload FROM classes WHERE id = ?').get(id);
    if (!row) return NextResponse.json({ success: false, error: 'Class not found.' }, { status: 404 });
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, row.school_id, ['super-admin', 'school-admin']);
    if (errorResponse) return errorResponse;

    const check = enforceTenantOperation(db, schoolId, 'write', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    const existing = parsePayload(row);
    db.prepare('DELETE FROM classes WHERE id = ? AND school_id = ?').run(id, row.school_id);
    db.prepare('DELETE FROM teaching_assignments WHERE class_id = ? AND school_id = ?').run(id, row.school_id);

    const school = getSchoolById(db, row.school_id);
    appendAuditLog(db, {
      schoolId: row.school_id,
      schoolName: school?.name || 'School',
      actorName: ctx.userName,
      actorRole: ctx.role,
      action: `Deleted class ${existing?.name || id}-${existing?.section || ''}`,
      module: 'Classes',
      targetType: 'class',
      targetId: id,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, deletedId: id });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to delete class' }, { status: 500 });
  }
}
