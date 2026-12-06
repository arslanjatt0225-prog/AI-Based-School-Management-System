import { NextResponse } from 'next/server';
import { getDb, parsePayload } from '@/lib/server/db';
import { requireSchoolScope } from '@/lib/server/auth';
import { enforceTenantOperation } from '@/lib/server/saas';
import { mockExamSettings } from '@/services/mockData';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const { schoolId, errorResponse } = requireSchoolScope(request, searchParams.get('schoolId'));
  if (errorResponse) return errorResponse;

  const db = getDb();
  const row = db.prepare('SELECT payload FROM exam_settings WHERE school_id = ?').get(schoolId);
  return NextResponse.json({ success: true, settings: parsePayload(row) || mockExamSettings });
}

export async function PATCH(request) {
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

    const row = db.prepare('SELECT payload FROM exam_settings WHERE school_id = ?').get(schoolId);
    const current = parsePayload(row) || mockExamSettings;
    const { schoolId: _ignored, ...patch } = body;
    const updated = { ...current, ...patch };
    const now = new Date().toISOString();

    db.prepare('INSERT OR REPLACE INTO exam_settings (school_id, payload, updated_at) VALUES (?, ?, ?)').run(
      schoolId,
      JSON.stringify(updated),
      now
    );
    return NextResponse.json({ success: true, settings: updated });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update exam settings' }, { status: 500 });
  }
}
