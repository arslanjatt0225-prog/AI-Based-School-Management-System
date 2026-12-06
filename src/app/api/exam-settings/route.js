import { NextResponse } from 'next/server';
import {
  findOneDoc,
  upsertDoc,
  enforceMongoTenantOperation,
} from '@/lib/mongodb/repo';
import { sanitizePayload } from '@/lib/mongodb/tenantScope';
import { requireSchoolScope } from '@/lib/server/auth';
import { mockExamSettings } from '@/services/mockData';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, searchParams.get('schoolId'));
    if (errorResponse) return errorResponse;

    const accessCheck = await enforceMongoTenantOperation(schoolId, 'read', ctx.role);
    if (!accessCheck.allowed) {
      return NextResponse.json({ success: false, code: accessCheck.code, error: accessCheck.error, contactPhone: accessCheck.contactPhone, whatsappUrl: accessCheck.whatsappUrl }, { status: accessCheck.status || 403 });
    }

    const doc = await findOneDoc('exam_settings', { schoolId });
    const settings = doc ? { ...mockExamSettings, ...doc } : mockExamSettings;
    return NextResponse.json({ success: true, settings });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load exam settings' }, { status: 500 });
  }
}

export async function PATCH(request) {
  try {
    const body = sanitizePayload(await request.json()) || {};
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, body.schoolId || null, [
      'super-admin',
      'school-admin',
    ]);
    if (errorResponse) return errorResponse;

    const check = await enforceMongoTenantOperation(schoolId, 'write', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    const existing = await findOneDoc('exam_settings', { schoolId });
    const current = existing ? { ...mockExamSettings, ...existing } : { ...mockExamSettings };
    const { schoolId: _ignored, id: _id, _id: _mongoId, ...patch } = body;
    const now = new Date().toISOString();
    const updated = { ...current, ...patch, schoolId, updatedAt: now };

    await upsertDoc('exam_settings', { schoolId }, updated);
    return NextResponse.json({ success: true, settings: updated });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update exam settings' }, { status: 500 });
  }
}
