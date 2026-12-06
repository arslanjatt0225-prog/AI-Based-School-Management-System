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
    const papers = await listCollection('generated_papers', filter, { sort: { createdAt: -1 } });
    return NextResponse.json({ success: true, papers });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load papers' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = sanitizePayload(await request.json()) || {};
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, body.schoolId || null, [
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
    const id = body.id ? safeString(body.id, 80) : `pap-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const paper = {
      ...body,
      id,
      schoolId,
      examinationId: safeString(body.examinationId || '', 80),
      subject: safeString(body.subject || '', 120),
      status: safeString(body.status || 'draft', 40),
      createdAt: body.createdAt || now,
      updatedAt: now,
    };

    await upsertDoc('generated_papers', { id, schoolId }, paper);
    return NextResponse.json({ success: true, paper }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to save paper' }, { status: 500 });
  }
}
