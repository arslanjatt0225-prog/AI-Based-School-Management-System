import { NextResponse } from 'next/server';
import { getMongoDb, enforceMongoTenantOperation, cleanDoc } from '@/lib/mongodb/repo';
import { requireSchoolScope } from '@/lib/server/auth';
import { ensurePermissionIndexes } from '@/lib/server/permissionGuard';

export const dynamic = 'force-dynamic';

/**
 * Read-only immutable Permission Audit History endpoint.
 * No PUT/PATCH/DELETE handlers are exposed to preserve audit integrity.
 */
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedSchoolId = searchParams.get('schoolId');
  const { ctx, schoolId, errorResponse } = requireSchoolScope(request, requestedSchoolId, [
    'super-admin',
    'school-admin',
  ]);
  if (errorResponse) return errorResponse;

  if (ctx.role !== 'super-admin') {
    const check = await enforceMongoTenantOperation(schoolId, 'read', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, error: check.error }, { status: check.status || 403 });
    }
  }

  await ensurePermissionIndexes();
  const db = await getMongoDb();
  const limit = Math.min(300, Math.max(10, Number(searchParams.get('limit')) || 100));
  const filter = ctx.role === 'super-admin' && !requestedSchoolId ? {} : { schoolId };
  const targetUserId = String(searchParams.get('userId') || '').trim();
  const changedModule = String(searchParams.get('module') || '').trim();
  if (targetUserId) filter.targetUserId = targetUserId;
  if (changedModule) filter.changedModule = changedModule;

  const logs = await db
    .collection('permission_audit_logs')
    .find(filter)
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();

  return NextResponse.json(
    { success: true, logs: logs.map(cleanDoc) },
    { headers: { 'Cache-Control': 'no-store' } }
  );
}
