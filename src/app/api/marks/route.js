import { NextResponse } from 'next/server';
import {
  listCollection,
  upsertDoc,
  enforceMongoTenantOperation,
} from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import { requireSchoolScope } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedSchoolId = searchParams.get('schoolId');
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, requestedSchoolId);
    if (errorResponse) return errorResponse;

    const accessCheck = await enforceMongoTenantOperation(schoolId, 'read', ctx.role);
    if (!accessCheck.allowed) {
      return NextResponse.json({ success: false, code: accessCheck.code, error: accessCheck.error, contactPhone: accessCheck.contactPhone, whatsappUrl: accessCheck.whatsappUrl }, { status: accessCheck.status || 403 });
    }

    const filter = ctx.role === 'super-admin' && !requestedSchoolId ? {} : { schoolId };
    const marks = await listCollection('marks_records', filter, { sort: { updatedAt: -1 } });
    return NextResponse.json({ success: true, marks });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load marks' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = sanitizePayload(await request.json()) || {};
    const items = Array.isArray(body.records) ? body.records : [body];
    const targetSchoolId = body.schoolId || items[0]?.schoolId || null;
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, targetSchoolId, [
      'super-admin',
      'school-admin',
      'teacher',
    ]);
    if (errorResponse) return errorResponse;

    const check = await enforceMongoTenantOperation(schoolId, 'write', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    const now = new Date().toISOString();
    const saved = [];
    for (const rawItem of items) {
      const item = sanitizePayload(rawItem) || {};
      const id = item.id ? safeString(item.id, 80) : `mrk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const rec = {
        ...item,
        id,
        schoolId,
        examId: safeString(item.examinationId || item.examId || '', 80),
        studentId: safeString(item.studentId || '', 80),
        subject: safeString(item.subjectName || item.subject || '', 120),
        marksObtained: Number(item.obtainedMarks ?? item.marksObtained ?? 0),
        totalMarks: Number(item.totalMarks ?? 100),
        updatedAt: now,
      };
      await upsertDoc('marks_records', { id, schoolId }, rec);
      saved.push(rec);
    }

    return NextResponse.json({ success: true, records: saved, record: saved[0] }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to save marks' }, { status: 500 });
  }
}
