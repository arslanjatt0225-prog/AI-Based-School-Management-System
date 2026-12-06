import { NextResponse } from 'next/server';
import {
  findOneDoc,
  upsertDoc,
  deleteOneDoc,
  enforceMongoTenantOperation,
  appendMongoAuditLog,
  getMongoSchoolById,
} from '@/lib/mongodb/repo';
import { requireSchoolScope } from '@/lib/server/auth';
import { sanitizePayload } from '@/lib/mongodb/tenantScope';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  const { id } = await params;
  const existing = await findOneDoc('subjects', { id: String(id) });
  if (!existing) return NextResponse.json({ success: false, error: 'Subject not found.' }, { status: 404 });
  const { errorResponse } = requireSchoolScope(request, existing.schoolId);
  if (errorResponse) return errorResponse;
  return NextResponse.json({ success: true, subject: existing });
}

export async function PATCH(request, { params }) {
  try {
    const { id } = await params;
    const existing = await findOneDoc('subjects', { id: String(id) });
    if (!existing) return NextResponse.json({ success: false, error: 'Subject not found.' }, { status: 404 });

    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, existing.schoolId, [
      'super-admin',
      'school-admin',
      'teacher',
    ]);
    if (errorResponse) return errorResponse;

    const check = await enforceMongoTenantOperation(schoolId, 'update_subject', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    const body = sanitizePayload(await request.json()) || {};
    const title = String(body.title || body.name || existing.title || existing.name || '').trim();
    const updated = {
      ...existing,
      ...body,
      id: existing.id,
      schoolId: existing.schoolId,
      title,
      name: title,
      updatedAt: new Date().toISOString(),
    };

    await upsertDoc('subjects', { id: existing.id, schoolId: existing.schoolId }, updated);

    const school = await getMongoSchoolById(existing.schoolId);
    await appendMongoAuditLog({
      schoolId: existing.schoolId,
      schoolName: school?.name || 'School',
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: ctx.role,
      action: `Updated subject "${updated.title}"`,
      module: 'Curriculum',
      targetType: 'subject',
      targetId: existing.id,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, subject: updated });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update subject' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const existing = await findOneDoc('subjects', { id: String(id) });
    if (!existing) return NextResponse.json({ success: false, error: 'Subject not found.' }, { status: 404 });

    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, existing.schoolId, [
      'super-admin',
      'school-admin',
    ]);
    if (errorResponse) return errorResponse;

    const check = await enforceMongoTenantOperation(schoolId, 'delete_subject', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    await deleteOneDoc('subjects', { id: existing.id, schoolId: existing.schoolId });
    return NextResponse.json({ success: true, deletedId: existing.id });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to delete subject' }, { status: 500 });
  }
}
