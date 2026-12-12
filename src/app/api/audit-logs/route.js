import { NextResponse } from 'next/server';
import { listCollection } from '@/lib/mongodb/repo';
import { requireModulePermission } from '@/lib/server/permissionGuard';
import { sortAndPaginate } from '@/lib/server/query';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedSchoolId = searchParams.get('schoolId');
  const guard = await requireModulePermission(request, {
    moduleKey: 'audit_logs',
    action: 'view',
    targetSchoolId: requestedSchoolId,
    tenantOp: 'read',
  });
  if (guard.errorResponse) return guard.errorResponse;
  const { isSuperAdmin, schoolId } = guard;

  const isAll = isSuperAdmin && !requestedSchoolId;
  const logs = await listCollection('audit_logs', isAll ? {} : { schoolId }, {
    sort: { timestamp: -1, createdAt: -1 },
    limit: 300,
  });

  const paged = sortAndPaginate(logs, searchParams, {
    allowedSortFields: ['timestamp', 'createdAt', 'module', 'actorRole', 'action'],
  });
  return NextResponse.json({
    success: true,
    auditLogs: paged.items,
    logs: paged.items,
    total: paged.total,
    pagination: paged.pagination,
  });
}
