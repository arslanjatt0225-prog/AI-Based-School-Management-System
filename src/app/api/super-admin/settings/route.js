import { NextResponse } from 'next/server';
import {
  saveMongoPlatformSettings,
  appendMongoAuditLog,
} from '@/lib/mongodb/repo';
import { sanitizePayload } from '@/lib/mongodb/tenantScope';
import { requireSuperAdmin } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function PATCH(request) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const body = sanitizePayload(await request.json()) || {};
    const updated = await saveMongoPlatformSettings(body, ctx.userName);

    const auditLog = await appendMongoAuditLog({
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: 'Super Admin',
      action: 'Updated global SaaS platform governance settings',
      module: 'Settings',
      targetType: 'platform_settings',
      targetId: 'default',
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, platformSettings: updated, auditLog });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update platform settings' }, { status: 500 });
  }
}
