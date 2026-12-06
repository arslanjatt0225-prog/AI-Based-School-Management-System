import { NextResponse } from 'next/server';
import { getDb, parsePayload, appendAuditLog } from '@/lib/server/db';
import { requireSchoolScope, sanitizeUrl } from '@/lib/server/auth';
import { enforceTenantOperation, getSchoolById } from '@/lib/server/saas';

export const dynamic = 'force-dynamic';

export async function GET(request, context) {
  const { id } = await context.params;
  const db = getDb();
  const row = db.prepare('SELECT school_id, payload FROM teachers WHERE id = ?').get(id);
  if (!row) return NextResponse.json({ success: false, error: 'Teacher not found.' }, { status: 404 });
  const { errorResponse } = requireSchoolScope(request, row.school_id);
  if (errorResponse) return errorResponse;
  return NextResponse.json({ success: true, teacher: parsePayload(row) });
}

export async function PATCH(request, context) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const row = db.prepare('SELECT school_id, payload FROM teachers WHERE id = ?').get(id);
    if (!row) return NextResponse.json({ success: false, error: 'Teacher not found.' }, { status: 404 });
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, row.school_id, ['super-admin', 'school-admin']);
    if (errorResponse) return errorResponse;

    const check = enforceTenantOperation(db, schoolId, 'write', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    const body = await request.json();
    const existing = parsePayload(row);
    const now = new Date().toISOString();
    const updated = {
      ...existing,
      ...body,
      id: existing.id,
      schoolId: existing.schoolId || schoolId,
      updatedAt: now,
    };
    if (body.photoUrl !== undefined) updated.photoUrl = sanitizeUrl(body.photoUrl);

    db.prepare(`
      UPDATE teachers
      SET employee_id = ?, name = ?, email = ?, role = ?, status = ?, payload = ?, updated_at = ?
      WHERE id = ? AND school_id = ?
    `).run(
      updated.employeeId || '',
      updated.name || '',
      String(updated.email || '').toLowerCase(),
      updated.role || 'Teacher',
      updated.status || 'active',
      JSON.stringify(updated),
      now,
      id,
      row.school_id
    );

    const school = getSchoolById(db, row.school_id);
    appendAuditLog(db, {
      schoolId: row.school_id,
      schoolName: school?.name || 'School',
      actorName: ctx.userName,
      actorRole: ctx.role,
      action: `Updated faculty profile "${updated.name}"`,
      module: 'Faculty',
      targetType: 'teacher',
      targetId: id,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, teacher: updated });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update teacher' }, { status: 500 });
  }
}

export async function DELETE(request, context) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const row = db.prepare('SELECT school_id, payload FROM teachers WHERE id = ?').get(id);
    if (!row) return NextResponse.json({ success: false, error: 'Teacher not found.' }, { status: 404 });
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, row.school_id, ['super-admin', 'school-admin']);
    if (errorResponse) return errorResponse;

    const check = enforceTenantOperation(db, schoolId, 'write', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    const existing = parsePayload(row);
    db.prepare('DELETE FROM teachers WHERE id = ? AND school_id = ?').run(id, row.school_id);
    db.prepare('DELETE FROM teaching_assignments WHERE teacher_id = ? AND school_id = ?').run(id, row.school_id);

    const school = getSchoolById(db, row.school_id);
    appendAuditLog(db, {
      schoolId: row.school_id,
      schoolName: school?.name || 'School',
      actorName: ctx.userName,
      actorRole: ctx.role,
      action: `Removed faculty member "${existing?.name || id}"`,
      module: 'Faculty',
      targetType: 'teacher',
      targetId: id,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, deletedId: id });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to delete teacher' }, { status: 500 });
  }
}
