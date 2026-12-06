import { NextResponse } from 'next/server';
import { getDb, parsePayload, appendAuditLog } from '@/lib/server/db';
import { requireSchoolScope } from '@/lib/server/auth';
import { enforceTenantOperation, getSchoolById } from '@/lib/server/saas';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedSchoolId = searchParams.get('schoolId');
  const { ctx, schoolId, errorResponse } = requireSchoolScope(request, requestedSchoolId);
  if (errorResponse) return errorResponse;

  const db = getDb();
  const rows =
    ctx.role === 'super-admin' && !requestedSchoolId
      ? db.prepare('SELECT payload FROM classes ORDER BY name ASC, section ASC').all()
      : db.prepare('SELECT payload FROM classes WHERE school_id = ? ORDER BY name ASC, section ASC').all(schoolId);
  return NextResponse.json({ success: true, classes: rows.map(parsePayload) });
}

export async function POST(request) {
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

    const name = String(body.name || '').trim();
    const section = String(body.section || 'A').trim();
    if (!name) {
      return NextResponse.json({ success: false, error: 'Class name is required.' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const id = body.id ? String(body.id) : `cls-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const classItem = {
      ...body,
      id,
      schoolId,
      name,
      section,
      gradeLevel: body.gradeLevel || name,
      academicSession: body.academicSession || '2026–2027',
      createdAt: body.createdAt || now,
      updatedAt: now,
    };

    db.prepare(`
      INSERT OR REPLACE INTO classes
      (id, school_id, name, section, grade_level, academic_session, payload, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      classItem.id,
      schoolId,
      classItem.name,
      classItem.section,
      classItem.gradeLevel,
      classItem.academicSession,
      JSON.stringify(classItem),
      classItem.createdAt,
      now
    );

    const school = getSchoolById(db, schoolId);
    appendAuditLog(db, {
      schoolId,
      schoolName: school?.name || 'School',
      actorName: ctx.userName,
      actorRole: ctx.role,
      action: `Created class ${classItem.name} - Section ${classItem.section}`,
      module: 'Classes',
      targetType: 'class',
      targetId: classItem.id,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, classItem }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to create class' }, { status: 500 });
  }
}
