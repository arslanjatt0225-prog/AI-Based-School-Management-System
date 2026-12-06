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
    const attempts = await listCollection('online_exam_attempts', filter, { sort: { createdAt: -1 } });
    return NextResponse.json({ success: true, attempts });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load attempts' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = sanitizePayload(await request.json()) || {};
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, body.schoolId || null);
    if (errorResponse) return errorResponse;

    const check = await enforceMongoTenantOperation(schoolId, 'write', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    const now = new Date().toISOString();
    const id = body.id ? safeString(body.id, 80) : `attm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const attempt = {
      ...body,
      id,
      schoolId,
      examId: safeString(body.examId || body.examinationId || '', 80),
      studentId: safeString(body.studentId || ctx.userId, 80),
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
