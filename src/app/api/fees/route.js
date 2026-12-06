import { NextResponse } from 'next/server';
import {
  listCollection,
  upsertDoc,
  patchDoc,
  enforceMongoTenantOperation,
  getMongoSchoolById,
  appendMongoAuditLog,
} from '@/lib/mongodb/repo';
import { requireSchoolScope } from '@/lib/server/auth';
import { sortAndPaginate } from '@/lib/server/query';
import { sanitizePayload } from '@/lib/mongodb/tenantScope';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedSchoolId = searchParams.get('schoolId');
  const { ctx, schoolId, errorResponse } = requireSchoolScope(request, requestedSchoolId);
  if (errorResponse) return errorResponse;

  const accessCheck = await enforceMongoTenantOperation(schoolId, 'read', ctx.role);
  if (!accessCheck.allowed) {
    return NextResponse.json({ success: false, code: accessCheck.code, error: accessCheck.error, contactPhone: accessCheck.contactPhone, whatsappUrl: accessCheck.whatsappUrl }, { status: accessCheck.status || 403 });
  }

  const isAll = ctx.role === 'super-admin' && !requestedSchoolId;
  const [challansRaw, payments] = await Promise.all([
    listCollection('fee_challans', isAll ? {} : { schoolId }, { sort: { createdAt: -1 } }),
    listCollection('payments', isAll ? {} : { schoolId }, { sort: { paidAt: -1 } }),
  ]);

  let items = challansRaw;
  const status = String(searchParams.get('status') || '').toLowerCase();
  const studentId = searchParams.get('studentId');
  const q = String(searchParams.get('q') || '').trim().toLowerCase();
  if (status && status !== 'all') items = items.filter((f) => String(f.status || '').toLowerCase() === status);
  if (studentId) items = items.filter((f) => f.studentId === studentId);
  if (q) {
    items = items.filter((f) =>
      [f.challanNo, f.studentName, f.rollNo, f.className, f.month]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }

  const paged = sortAndPaginate(items, searchParams, {
    allowedSortFields: ['amount', 'paidAmount', 'dueDate', 'status', 'month', 'studentName', 'createdAt'],
  });

  return NextResponse.json({
    success: true,
    fees: paged.items,
    challans: paged.items,
    feeChallans: paged.items,
    payments,
    total: paged.total,
    pagination: paged.pagination,
  });
}

export async function POST(request) {
  try {
    const body = sanitizePayload(await request.json()) || {};
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, body.schoolId || null, [
      'super-admin',
      'school-admin',
      'accountant',
    ]);
    if (errorResponse) return errorResponse;

    const check = await enforceMongoTenantOperation(schoolId, 'create_fee', ctx.role);
    if (!check.allowed) return NextResponse.json({ success: false, error: check.error }, { status: check.status || 403 });

    const now = new Date().toISOString();
    const id = body.id ? String(body.id) : `fee-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const challan = {
      ...body,
      id,
      schoolId,
      studentId: String(body.studentId || ''),
      challanNo: String(body.challanNo || `CH-${Date.now().toString().slice(-6)}`),
      amount: Number(body.amount ?? body.totalAmount ?? 0),
      paidAmount: Number(body.paidAmount ?? 0),
      status: body.status || 'Pending',
      createdAt: body.createdAt || now,
      updatedAt: now,
    };

    await upsertDoc('fee_challans', { id, schoolId }, challan);

    if (challan.studentId) {
      const normalized = String(challan.status).toLowerCase();
      await patchDoc('students', { id: challan.studentId, schoolId }, {
        feeStatus: normalized === 'paid' ? 'Paid' : normalized === 'partial' ? 'Partial' : 'Pending',
        updatedAt: now,
      });
    }

    const school = await getMongoSchoolById(schoolId);
    await appendMongoAuditLog({
      schoolId,
      schoolName: school?.name || 'School',
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: ctx.role,
      action: `Generated fee challan ${challan.challanNo} (${challan.amount})`,
      module: 'Fees',
      targetType: 'fee_challan',
      targetId: id,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, challan, fee: challan }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to create fee challan' }, { status: 500 });
  }
}
