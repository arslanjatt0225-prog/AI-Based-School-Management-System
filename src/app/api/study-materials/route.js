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
    const materials = await listCollection('study_materials', filter, { sort: { createdAt: -1 } });
    return NextResponse.json({ success: true, materials });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load study materials' }, { status: 500 });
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
    const id = body.id ? safeString(body.id, 80) : `mat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const material = {
      ...body,
      id,
      schoolId,
      title: safeString(body.title || 'Study Material', 200),
      subject: safeString(body.subject || '', 120),
      grade: safeString(body.grade || body.class || '', 64),
      createdAt: body.createdAt || now,
      updatedAt: now,
    };

    await upsertDoc('study_materials', { id, schoolId }, material);
    return NextResponse.json({ success: true, material }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to save material' }, { status: 500 });
  }
}
