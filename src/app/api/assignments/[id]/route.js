import { NextResponse } from 'next/server';
import { getDb } from '@/lib/server/db';
import { requireSchoolScope } from '@/lib/server/auth';
import { enforceTenantOperation } from '@/lib/server/saas';

export async function DELETE(request, context) {
  const { id } = await context.params;
  const db = getDb();
  const row = db.prepare('SELECT school_id FROM teaching_assignments WHERE id = ?').get(id);
  if (!row) return NextResponse.json({ success: false, error: 'Assignment not found.' }, { status: 404 });

  const { ctx, schoolId, errorResponse } = requireSchoolScope(request, row.school_id, ['super-admin', 'school-admin']);
  if (errorResponse) return errorResponse;

  const check = enforceTenantOperation(db, schoolId, 'write', ctx.role);
  if (!check.allowed) {
    return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
  }

  db.prepare('DELETE FROM teaching_assignments WHERE id = ? AND school_id = ?').run(id, row.school_id);
  return NextResponse.json({ success: true, deletedId: id });
}
