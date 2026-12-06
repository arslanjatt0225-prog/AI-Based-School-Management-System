import { NextResponse } from 'next/server';
import { getDb, appendAuditLog } from '@/lib/server/db';
import { requireSuperAdmin } from '@/lib/server/auth';
import { getPlatformSettings } from '@/lib/server/saas';

export async function PATCH(request) {
  const { ctx, errorResponse } = requireSuperAdmin(request);
  if (errorResponse) return errorResponse;

  const db = getDb();
  const current = getPlatformSettings(db);
  const body = await request.json();
  const updated = { ...current, ...body };
  const now = new Date().toISOString();

  db.prepare("INSERT OR REPLACE INTO platform_settings (key, payload, updated_at) VALUES ('default', ?, ?)").run(
    JSON.stringify(updated),
    now
  );

  const auditLog = appendAuditLog(db, {
    actorName: ctx.userName,
    actorRole: 'Super Admin',
    action: 'Updated global SaaS platform governance settings',
    module: 'Settings',
    targetType: 'platform_settings',
    targetId: 'default',
    ipAddress: ctx.ip,
  });

  return NextResponse.json({ success: true, platformSettings: updated, auditLog });
}
