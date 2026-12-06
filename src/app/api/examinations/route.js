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
    const examinations = await listCollection('examinations', filter, { sort: { createdAt: -1 } });
    return NextResponse.json({ success: true, examinations });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load examinations' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const rawBody = await request.json();
    const body = sanitizePayload(rawBody) || {};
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
    const id = body.id ? safeString(body.id, 80) : `exm-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const examination = {
      ...body,
      id,
      schoolId,
      title: safeString(body.title || body.name || 'Term Examination', 200),
      session: safeString(body.session || '2026–2027', 64),
      status: safeString(body.status || 'scheduled', 40),
      createdAt: body.createdAt || now,
      updatedAt: now,
    };

    await upsertDoc('examinations', { id, schoolId }, examination);
    return NextResponse.json({ success: true, examination }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to create examination' }, { status: 500 });
  }
}
