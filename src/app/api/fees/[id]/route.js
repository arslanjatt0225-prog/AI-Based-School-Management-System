import { NextResponse } from 'next/server';
import {
  findOneDoc,
  upsertDoc,
  patchDoc,
  deleteOneDoc,
  listCollection,
  enforceMongoTenantOperation,
  getMongoSchoolById,
  appendMongoAuditLog,
} from '@/lib/mongodb/repo';
import { requireSchoolScope } from '@/lib/server/auth';
import { sanitizePayload } from '@/lib/mongodb/tenantScope';

export const dynamic = 'force-dynamic';

export async function PATCH(request, { params }) {
  try {
    const { id } = await params;
    const existing = await findOneDoc('fee_challans', { id: String(id) });
    if (!existing) return NextResponse.json({ success: false, error: 'Fee challan not found.' }, { status: 404 });

    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, existing.schoolId, [
      'super-admin',
      'school-admin',
      'accountant',
    ]);
    if (errorResponse) return errorResponse;

    const check = await enforceMongoTenantOperation(schoolId, 'update_fee', ctx.role);
    if (!check.allowed) return NextResponse.json({ success: false, error: check.error }, { status: check.status || 403 });

    const body = sanitizePayload(await request.json()) || {};
    const now = new Date().toISOString();
    const prevPaid = Number(existing.paidAmount || 0);
    const totalAmount = Number(body.amount ?? existing.amount ?? existing.totalAmount ?? 0);
    let nextPaid = body.paidAmount !== undefined ? Number(body.paidAmount) : prevPaid;
    if (String(body.status || '').toLowerCase() === 'paid' && body.paidAmount === undefined) {
      nextPaid = totalAmount;
    }

    const updated = {
      ...existing,
      ...body,
      id: existing.id,
      schoolId: existing.schoolId,
      amount: totalAmount,
      paidAmount: nextPaid,
      paidDate: String(body.status || '').toLowerCase() === 'paid' ? body.paidDate || now.slice(0, 10) : existing.paidDate || '',
      updatedAt: now,
    };

    await upsertDoc('fee_challans', { id: existing.id, schoolId: existing.schoolId }, updated);

    let payment = null;
    const delta = nextPaid - prevPaid;
    if (delta > 0) {
      const payId = `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      payment = {
        id: payId,
        schoolId: existing.schoolId,
        challanId: existing.id,
        studentId: existing.studentId || '',
        amount: delta,
        method: body.paymentMethod || body.method || 'cash',
        referenceNo: body.referenceNo || '',
        receivedBy: ctx.userName,
        paidAt: now,
        createdAt: now,
      };
      await upsertDoc('payments', { id: payId, schoolId: existing.schoolId }, payment);
    }

    if (existing.studentId) {
      const allStudentChallans = await listCollection('fee_challans', {
        schoolId: existing.schoolId,
        studentId: existing.studentId,
      });
      const allPaid = allStudentChallans.every((c) => String(c.status || '').toLowerCase() === 'paid');
      const anyOverdue = allStudentChallans.some((c) => String(c.status || '').toLowerCase() === 'overdue');
      const anyPartial = allStudentChallans.some((c) => String(c.status || '').toLowerCase() === 'partial');
      const feeStatus = allPaid ? 'Paid' : anyOverdue ? 'Overdue' : anyPartial ? 'Partial' : 'Pending';
      await patchDoc('students', { id: existing.studentId, schoolId: existing.schoolId }, { feeStatus, updatedAt: now });
    }

    const school = await getMongoSchoolById(existing.schoolId);
    await appendMongoAuditLog({
      schoolId: existing.schoolId,
      schoolName: school?.name || 'School',
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: ctx.role,
      action: `Updated fee challan ${updated.challanNo || existing.id} (${updated.status})`,
      module: 'Fees',
      targetType: 'fee_challan',
      targetId: existing.id,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, challan: updated, fee: updated, payment });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update fee challan' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    const existing = await findOneDoc('fee_challans', { id: String(id) });
    if (!existing) return NextResponse.json({ success: false, error: 'Fee challan not found.' }, { status: 404 });

    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, existing.schoolId, ['super-admin', 'school-admin', 'accountant']);
    if (errorResponse) return errorResponse;
    const check = await enforceMongoTenantOperation(schoolId, 'delete_fee', ctx.role);
    if (!check.allowed) return NextResponse.json({ success: false, error: check.error }, { status: check.status || 403 });

    await deleteOneDoc('fee_challans', { id: existing.id, schoolId: existing.schoolId });
    return NextResponse.json({ success: true, deletedId: existing.id });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to delete fee challan' }, { status: 500 });
  }
}
