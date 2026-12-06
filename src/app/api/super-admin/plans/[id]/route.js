import { NextResponse } from 'next/server';
import {
  findOneDoc,
  upsertDoc,
  deleteOneDoc,
  countDocs,
  appendMongoAuditLog,
} from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import { requireSuperAdmin } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function PATCH(request, context) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const safeId = safeString(id, 64);
    const existing = await findOneDoc('subscription_plans', { id: safeId });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Plan not found.' }, { status: 404 });
    }

    const body = sanitizePayload(await request.json()) || {};
    const { id: _id, _id: _mongoId, ...rest } = body;
    const now = new Date().toISOString();
    const updated = {
      ...existing,
      ...rest,
      id: existing.id,
      monthlyPrice: Number(body.monthlyPrice ?? existing.monthlyPrice ?? 0),
      quarterlyPrice: Number(body.quarterlyPrice ?? existing.quarterlyPrice ?? 0),
      sixMonthlyPrice: Number(body.sixMonthlyPrice ?? existing.sixMonthlyPrice ?? 0),
      annualPrice: Number(body.annualPrice ?? existing.annualPrice ?? 0),
      maxStudents: Number(body.maxStudents ?? existing.maxStudents ?? 150),
      maxTeachers: Number(body.maxTeachers ?? existing.maxTeachers ?? 25),
      maxBranches: Number(body.maxBranches ?? existing.maxBranches ?? 1),
      storageLimitMb: Number(body.storageLimitMb ?? existing.storageLimitMb ?? 1024),
      trialDays: Number(body.trialDays ?? existing.trialDays ?? 14),
      isActive: body.isActive !== undefined ? Boolean(body.isActive) : existing.isActive !== false,
      updatedAt: now,
    };

    await upsertDoc('subscription_plans', { id: safeId }, updated);

    const auditLog = await appendMongoAuditLog({
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: 'Super Admin',
      action: `Updated subscription plan "${updated.name}"`,
      module: 'Plans',
      targetType: 'plan',
      targetId: safeId,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, plan: updated, auditLog });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update plan' }, { status: 500 });
  }
}

export async function DELETE(request, context) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const safeId = safeString(id, 64);
    const existing = await findOneDoc('subscription_plans', { id: safeId });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Plan not found.' }, { status: 404 });
    }

    const assignedCount = await countDocs('subscriptions', { planId: safeId });
    if (assignedCount > 0) {
      return NextResponse.json(
        {
          success: false,
          error: `Cannot delete "${existing.name}" because ${assignedCount} school${assignedCount === 1 ? ' is' : 's are'} currently assigned to it. Reassign those schools first.`,
        },
        { status: 409 }
      );
    }

    await deleteOneDoc('subscription_plans', { id: safeId });
    const auditLog = await appendMongoAuditLog({
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: 'Super Admin',
      action: `Deleted subscription plan "${existing.name}" (${existing.code})`,
      module: 'Plans',
      severity: 'warning',
      targetType: 'plan',
      targetId: safeId,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, deletedId: safeId, auditLog });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to delete plan' }, { status: 500 });
  }
}
