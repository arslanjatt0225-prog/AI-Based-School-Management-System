import { NextResponse } from 'next/server';
import { getDb, parsePayload, appendAuditLog } from '@/lib/server/db';
import { requireSchoolScope } from '@/lib/server/auth';
import { getSchoolById } from '@/lib/server/saas';
import { sortAndPaginate } from '@/lib/server/query';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedSchoolId = searchParams.get('schoolId');
  const { ctx, schoolId, errorResponse } = requireSchoolScope(request, requestedSchoolId, [
    'super-admin',
    'school-admin',
    'accountant',
  ]);
  if (errorResponse) return errorResponse;

  const db = getDb();
  const rows =
    ctx.role === 'super-admin' && !requestedSchoolId
      ? db.prepare('SELECT payload FROM audit_logs ORDER BY timestamp DESC LIMIT 500').all()
      : db.prepare('SELECT payload FROM audit_logs WHERE school_id = ? ORDER BY timestamp DESC LIMIT 500').all(schoolId);

  let items = rows.map(parsePayload).filter(Boolean);
  const q = String(searchParams.get('q') || '').trim().toLowerCase();
  const mod = String(searchParams.get('module') || '').trim().toLowerCase();
  if (q) {
    items = items.filter((l) =>
      [l.action, l.actorName, l.actorRole, l.module, l.schoolName]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }
  if (mod && mod !== 'all') {
    items = items.filter((l) => String(l.module || '').toLowerCase() === mod);
  }
  const paged = sortAndPaginate(items, searchParams, {
    allowedSortFields: ['timestamp', 'module', 'actorName', 'status'],
    defaultSortField: 'timestamp',
    defaultSortOrder: 'desc',
  });
  return NextResponse.json({
    success: true,
    logs: paged.items,
    total: paged.total,
    pagination: paged.pagination,
  });
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, body.schoolId || null);
    if (errorResponse) return errorResponse;

    const db = getDb();
    const school = getSchoolById(db, schoolId);
    const log = appendAuditLog(db, {
      schoolId,
      schoolName: body.schoolName || school?.name || 'School',
      actorName: body.actorName || ctx.userName,
      actorRole: body.actorRole || ctx.role,
      action: String(body.action || 'Action recorded').slice(0, 400),
      module: String(body.module || 'System').slice(0, 80),
      status: body.status || 'success',
      targetType: body.targetType || null,
      targetId: body.targetId || null,
      ipAddress: ctx.ip,
    });
    return NextResponse.json({ success: true, log }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to record audit log' }, { status: 500 });
  }
}
