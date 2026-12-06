import { NextResponse } from 'next/server';
import { listCollection } from '@/lib/mongodb/repo';
import { requireSchoolScope } from '@/lib/server/auth';
import { sortAndPaginate } from '@/lib/server/query';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedSchoolId = searchParams.get('schoolId');
  const { ctx, schoolId, errorResponse } = requireSchoolScope(request, requestedSchoolId, [
    'super-admin',
    'school-admin',
  ]);
  if (errorResponse) return errorResponse;

  const isAll = ctx.role === 'super-admin' && !requestedSchoolId;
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
