import { NextResponse } from 'next/server';
import {
  getMongoDb,
  getAllMongoPlans,
  upsertDoc,
  appendMongoAuditLog,
} from '@/lib/mongodb/repo';
import { sanitizePayload, safeString, escapeRegex } from '@/lib/mongodb/tenantScope';
import { requireSuperAdmin } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;
    const plans = await getAllMongoPlans();
    return NextResponse.json({ success: true, plans });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load plans' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const body = sanitizePayload(await request.json()) || {};
    const name = safeString(body.name || '', 120);
    const code = safeString(body.code || name.toLowerCase().replace(/[^a-z0-9]+/g, '_'), 64);
    if (!name || !code) {
      return NextResponse.json({ success: false, error: 'Plan name and code are required.' }, { status: 400 });
    }

    const db = await getMongoDb();
    const dup = await db.collection('subscription_plans').findOne({
      code: new RegExp(`^${escapeRegex(code)}$`, 'i'),
    });
    if (dup) {
      return NextResponse.json(
        { success: false, error: 'A subscription plan with this code already exists.' },
        { status: 409 }
      );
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
      createdAt: now,
      updatedAt: now,
    };

    await upsertDoc('subscription_plans', { id }, plan);

    const auditLog = await appendMongoAuditLog({
      actorId: ctx.userId,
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
