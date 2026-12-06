import { NextResponse } from 'next/server';
import { getDb, appendAuditLog } from '@/lib/server/db';
import { requireSuperAdmin } from '@/lib/server/auth';
import { getAllPlans } from '@/lib/server/saas';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { errorResponse } = requireSuperAdmin(request);
  if (errorResponse) return errorResponse;
  const db = getDb();
  return NextResponse.json({ success: true, plans: getAllPlans(db) });
}

export async function POST(request) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const body = await request.json();
    const name = String(body.name || '').trim();
    const code = String(body.code || name.toLowerCase().replace(/[^a-z0-9]+/g, '_')).trim();
    if (!name || !code) {
      return NextResponse.json({ success: false, error: 'Plan name and code are required.' }, { status: 400 });
    }

    const db = getDb();
    const dup = db.prepare('SELECT id FROM subscription_plans WHERE LOWER(code) = ?').get(code.toLowerCase());
    if (dup) {
      return NextResponse.json({ success: false, error: 'A subscription plan with this code already exists.' }, { status: 409 });
    }

    const now = new Date().toISOString();
    const id = `plan-${Date.now()}`;
    const plan = {
      ...body,
      id,
      code,
      name,
      monthlyPrice: Number(body.monthlyPrice || 0),
      annualPrice: Number(body.annualPrice || 0),
      maxStudents: Number(body.maxStudents || 250),
      maxTeachers: Number(body.maxTeachers || 30),
      maxBranches: Number(body.maxBranches || 1),
      storageLimitMb: Number(body.storageLimitMb || 2048),
      trialDays: Number(body.trialDays || 14),
      isActive: body.isActive !== false,
      enabledModules: Array.isArray(body.enabledModules) ? body.enabledModules : [],
      features: Array.isArray(body.features) ? body.features : [],
      updatedAt: now,
    };

    db.prepare(`
      INSERT INTO subscription_plans
      (id, code, name, monthly_price, annual_price, max_students, max_teachers, max_branches, storage_limit_mb, trial_days, is_active, payload, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      plan.id,
      plan.code,
      plan.name,
      plan.monthlyPrice,
      plan.annualPrice,
      plan.maxStudents,
      plan.maxTeachers,
      plan.maxBranches,
      plan.storageLimitMb,
      plan.trialDays,
      plan.isActive ? 1 : 0,
      JSON.stringify(plan),
      now
    );

    const auditLog = appendAuditLog(db, {
      actorName: ctx.userName,
      actorRole: 'Super Admin',
      action: `Created subscription plan "${plan.name}" (${plan.code})`,
      module: 'Plans',
      targetType: 'plan',
      targetId: plan.id,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, plan, auditLog }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to create plan' }, { status: 500 });
  }
}
