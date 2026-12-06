import { NextResponse } from 'next/server';
import { getDb, parsePayload, appendAuditLog } from '@/lib/server/db';
import { requireSuperAdmin } from '@/lib/server/auth';

export async function PATCH(request, context) {
  const { ctx, errorResponse } = requireSuperAdmin(request);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const db = getDb();
  const row = db.prepare('SELECT payload FROM subscription_plans WHERE id = ?').get(id);
  if (!row) return NextResponse.json({ success: false, error: 'Plan not found.' }, { status: 404 });

  const existing = parsePayload(row);
  const body = await request.json();
  const now = new Date().toISOString();
  const updated = {
    ...existing,
    ...body,
    id: existing.id,
    monthlyPrice: Number(body.monthlyPrice ?? existing.monthlyPrice ?? 0),
    annualPrice: Number(body.annualPrice ?? existing.annualPrice ?? 0),
    maxStudents: Number(body.maxStudents ?? existing.maxStudents ?? 150),
    maxTeachers: Number(body.maxTeachers ?? existing.maxTeachers ?? 25),
    maxBranches: Number(body.maxBranches ?? existing.maxBranches ?? 1),
    storageLimitMb: Number(body.storageLimitMb ?? existing.storageLimitMb ?? 1024),
    trialDays: Number(body.trialDays ?? existing.trialDays ?? 14),
    isActive: body.isActive !== undefined ? Boolean(body.isActive) : existing.isActive !== false,
    updatedAt: now,
  };

  db.prepare(`
    UPDATE subscription_plans
    SET code = ?, name = ?, monthly_price = ?, annual_price = ?, max_students = ?, max_teachers = ?, max_branches = ?, storage_limit_mb = ?, trial_days = ?, is_active = ?, payload = ?, updated_at = ?
    WHERE id = ?
  `).run(
    updated.code,
    updated.name,
    updated.monthlyPrice,
    updated.annualPrice,
    updated.maxStudents,
    updated.maxTeachers,
    updated.maxBranches,
    updated.storageLimitMb,
    updated.trialDays,
    updated.isActive ? 1 : 0,
    JSON.stringify(updated),
    now,
    id
  );

  const auditLog = appendAuditLog(db, {
    actorName: ctx.userName,
    actorRole: 'Super Admin',
    action: `Updated subscription plan "${updated.name}"`,
    module: 'Plans',
    targetType: 'plan',
    targetId: id,
    ipAddress: ctx.ip,
  });

  return NextResponse.json({ success: true, plan: updated, auditLog });
}
