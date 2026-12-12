import { NextResponse } from 'next/server';
import { listCollection, upsertDoc } from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import { requireModulePermission, filterRecordsForParent } from '@/lib/server/permissionGuard';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedSchoolId = searchParams.get('schoolId');
    const guard = await requireModulePermission(request, {
      moduleKey: 'results_reports',
      action: 'view',
      targetSchoolId: requestedSchoolId,
      tenantOp: 'read',
    });
    if (guard.errorResponse) return guard.errorResponse;
    const { ctx, isSuperAdmin, schoolId, linkedStudentIds } = guard;

    const filter = isSuperAdmin && !requestedSchoolId ? {} : { schoolId };
    let marks = await listCollection('marks_records', filter, { sort: { updatedAt: -1 } });
    if (ctx.role === 'parent') {
      marks = filterRecordsForParent(marks, linkedStudentIds, { idField: 'studentId' });
    }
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
    const guard = await requireModulePermission(request, {
      moduleKey: 'results_reports',
      action: 'create',
      targetSchoolId,
      tenantOp: 'write',
    });
    if (guard.errorResponse) return guard.errorResponse;
    const { schoolId } = guard;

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
