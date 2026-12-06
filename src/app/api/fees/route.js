import { NextResponse } from 'next/server';
import { getDb, parsePayload, appendAuditLog } from '@/lib/server/db';
import { requireSchoolScope } from '@/lib/server/auth';
import { enforceTenantOperation, getSchoolById } from '@/lib/server/saas';
import { sortAndPaginate } from '@/lib/server/query';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedSchoolId = searchParams.get('schoolId');
  const { ctx, schoolId, errorResponse } = requireSchoolScope(request, requestedSchoolId);
  if (errorResponse) return errorResponse;

  const db = getDb();
  const rows =
    ctx.role === 'super-admin' && !requestedSchoolId
      ? db.prepare('SELECT payload FROM fee_challans ORDER BY created_at DESC').all()
      : db.prepare('SELECT payload FROM fee_challans WHERE school_id = ? ORDER BY created_at DESC').all(schoolId);

  let items = rows.map(parsePayload).filter(Boolean);
  const q = String(searchParams.get('q') || '').trim().toLowerCase();
  const status = String(searchParams.get('status') || '').trim().toLowerCase();
  const month = String(searchParams.get('month') || '').trim().toLowerCase();
  if (q) {
    items = items.filter((f) =>
      [f.studentName, f.challanNumber, f.challanNo, f.rollNo, f.class]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }
  if (status && status !== 'all') {
    items = items.filter((f) => String(f.status || '').toLowerCase() === status);
  }
  if (month && month !== 'all') {
    items = items.filter((f) => String(f.month || '').toLowerCase().includes(month));
  }

  const paged = sortAndPaginate(items, searchParams, {
    allowedSortFields: ['studentName', 'challanNumber', 'amount', 'dueDate', 'status', 'month'],
  });
  return NextResponse.json({
    success: true,
    challans: paged.items,
    total: paged.total,
    pagination: paged.pagination,
  });
}

export async function POST(request) {
  try {
    const body = await request.json();
    const items = Array.isArray(body.challans) ? body.challans : [body];
    const targetSchoolId = body.schoolId || items[0]?.schoolId || null;
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, targetSchoolId, [
      'super-admin',
      'school-admin',
      'accountant',
    ]);
    if (errorResponse) return errorResponse;

    const db = getDb();
    const check = enforceTenantOperation(db, schoolId, 'write', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    const now = new Date().toISOString();
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO fee_challans
      (id, school_id, student_id, month, status, amount_due, amount_paid, payload, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const saved = [];
    for (const item of items) {
      const id = item.id ? String(item.id) : `chl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const amountDue = Number(item.amount ?? item.amountDue ?? item.totalAmount ?? 0);
      const amountPaid = Number(item.paidAmount ?? item.amountPaid ?? 0);
      const rec = {
        ...item,
        id,
        schoolId,
        studentId: String(item.studentId || ''),
        month: String(item.month || item.billingMonth || ''),
        status: item.status || 'pending',
        createdAt: item.createdAt || now,
        updatedAt: now,
      };
      stmt.run(rec.id, schoolId, rec.studentId, rec.month, rec.status, amountDue, amountPaid, JSON.stringify(rec), rec.createdAt, now);
      saved.push(rec);
    }

    const school = getSchoolById(db, schoolId);
    appendAuditLog(db, {
      schoolId,
      schoolName: school?.name || 'School',
      actorName: ctx.userName,
      actorRole: ctx.role,
      action: saved.length > 1 ? `Generated ${saved.length} fee challans` : `Created fee challan ${saved[0]?.challanNo || saved[0]?.id}`,
      module: 'Finance',
      targetType: 'fee_challan',
      targetId: saved[0]?.id || '',
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, challans: saved, challan: saved[0] }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to save fee challan' }, { status: 500 });
  }
}
