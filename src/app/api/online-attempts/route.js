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
      moduleKey: 'examinations',
      action: 'view',
      targetSchoolId: requestedSchoolId,
      tenantOp: 'read',
    });
    if (guard.errorResponse) return guard.errorResponse;
    const { ctx, isSuperAdmin, schoolId, linkedStudentIds } = guard;

    const filter = isSuperAdmin && !requestedSchoolId ? {} : { schoolId };
    let attempts = await listCollection('online_exam_attempts', filter, { sort: { createdAt: -1 } });
    if (ctx.role === 'parent') {
      attempts = filterRecordsForParent(attempts, linkedStudentIds, { idField: 'studentId' });
    }
    return NextResponse.json({ success: true, attempts });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load attempts' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = sanitizePayload(await request.json()) || {};
    const guard = await requireModulePermission(request, {
      moduleKey: 'examinations',
      action: 'create',
      targetSchoolId: body.schoolId || null,
      tenantOp: 'write',
      allowSelfRoles: ['parent'],
    });
    if (guard.errorResponse) return guard.errorResponse;
    const { ctx, schoolId, linkedStudentIds, effectivePermissions } = guard;

    let studentId = safeString(body.studentId || '', 80);
    if (ctx.role === 'parent') {
      if (!effectivePermissions?.examinations?.view) {
        return NextResponse.json(
          { success: false, code: 'PERMISSION_DENIED', error: 'Examinations access is disabled for your account.' },
          { status: 403 }
        );
      }
      if (!studentId) studentId = linkedStudentIds[0] || '';
      if (!studentId || !linkedStudentIds.includes(studentId)) {
        return NextResponse.json(
          { success: false, error: 'Parents can only submit exam attempts for their linked children.' },
          { status: 403 }
        );
      }
    } else if (!studentId) {
      studentId = ctx.userId;
    }

    const now = new Date().toISOString();
    const id = body.id ? safeString(body.id, 80) : `attm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const attempt = {
      ...body,
      id,
      schoolId,
      examId: safeString(body.examId || body.examinationId || '', 80),
      studentId,
      score: Number(body.score ?? 0),
      submittedAt: body.submittedAt || now,
      createdAt: body.createdAt || body.submittedAt || now,
    };

    await upsertDoc('online_exam_attempts', { id, schoolId }, attempt);
    return NextResponse.json({ success: true, attempt }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to submit exam attempt' }, { status: 500 });
  }
}
