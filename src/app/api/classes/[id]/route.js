import { NextResponse } from 'next/server';
import {
  findOneDoc,
  upsertDoc,
  deleteOneDoc,
  getMongoSchoolById,
  appendMongoAuditLog,
} from '@/lib/mongodb/repo';
import { requireModulePermission } from '@/lib/server/permissionGuard';
import { sanitizePayload } from '@/lib/mongodb/tenantScope';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  const { id } = await params;
  const existing = await findOneDoc('classes', { id: String(id) });
  if (!existing) return NextResponse.json({ success: false, error: 'Class not found.' }, { status: 404 });
  const guard = await requireModulePermission(request, {
    moduleKey: 'classes',
    action: 'view',
    targetSchoolId: existing.schoolId,
    tenantOp: 'read',
  });
  if (guard.errorResponse) return guard.errorResponse;
  return NextResponse.json({ success: true, class: existing, schoolClass: existing });
}

export async function PATCH(request, { params }) {
  try {
    const { id } = await params;
    const existing = await findOneDoc('classes', { id: String(id) });
    if (!existing) return NextResponse.json({ success: false, error: 'Class not found.' }, { status: 404 });
    const guard = await requireModulePermission(request, {
      moduleKey: 'classes',
      action: 'edit',
      targetSchoolId: existing.schoolId,
      tenantOp: 'update_class',
    });
    if (guard.errorResponse) return guard.errorResponse;
    const { ctx } = guard;

    const body = sanitizePayload(await request.json()) || {};
    const updated = {
      ...existing,
      ...body,
      id: existing.id,
      schoolId: existing.schoolId,
      updatedAt: new Date().toISOString(),
    };
    await upsertDoc('classes', { id: existing.id, schoolId: existing.schoolId }, updated);

    const school = await getMongoSchoolById(existing.schoolId);
    await appendMongoAuditLog({
      schoolId: existing.schoolId,
      schoolName: school?.name || 'School',
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: ctx.role,
      action: `Updated class "${updated.name}"`,
      module: 'Classes',
      targetType: 'class',
      targetId: existing.id,
      ipAddress: ctx.ip,
    });
    return NextResponse.json({ success: true, class: updated, schoolClass: updated });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update class' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const existing = await findOneDoc('classes', { id: String(id) });
    if (!existing) return NextResponse.json({ success: false, error: 'Class not found.' }, { status: 404 });
    const guard = await requireModulePermission(request, {
      moduleKey: 'classes',
      action: 'delete',
      targetSchoolId: existing.schoolId,
      tenantOp: 'delete_class',
    });
    if (guard.errorResponse) return guard.errorResponse;
    const { ctx } = guard;

    await deleteOneDoc('classes', { id: existing.id, schoolId: existing.schoolId });
    const school = await getMongoSchoolById(existing.schoolId);
    await appendMongoAuditLog({
      schoolId: existing.schoolId,
      schoolName: school?.name || 'School',
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: ctx.role,
      action: `Deleted class "${existing.name}"`,
      module: 'Classes',
      targetType: 'class',
      targetId: existing.id,
      ipAddress: ctx.ip,
    });
    return NextResponse.json({ success: true, deletedId: existing.id });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to delete class' }, { status: 500 });
  }
}

