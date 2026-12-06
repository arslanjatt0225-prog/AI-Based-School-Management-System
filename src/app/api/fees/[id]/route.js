import { NextResponse } from 'next/server';
import { getDb, parsePayload, appendAuditLog } from '@/lib/server/db';
import { requireSchoolScope } from '@/lib/server/auth';
import { enforceTenantOperation, getSchoolById } from '@/lib/server/saas';

export async function PATCH(request, context) {
  try {
    const { id } = await context.params;
    const db = getDb();
    const row = db.prepare('SELECT school_id, payload FROM fee_challans WHERE id = ?').get(id);
    if (!row) return NextResponse.json({ success: false, error: 'Fee challan not found.' }, { status: 404 });

    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, row.school_id, [
      'super-admin',
      'school-admin',
      'accountant',
    ]);
    if (errorResponse) return errorResponse;

    const check = enforceTenantOperation(db, schoolId, 'write', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    const body = await request.json();
    const existing = parsePayload(row);
    const now = new Date().toISOString();
    const updated = {
      ...existing,
      ...body,
      id: existing.id,
      schoolId: row.school_id,
      updatedAt: now,
    };

    const amountDue = Number(updated.amount ?? updated.amountDue ?? updated.totalAmount ?? 0);
    const amountPaid = Number(updated.paidAmount ?? updated.amountPaid ?? (String(updated.status).toLowerCase() === 'paid' ? amountDue : 0));

    db.prepare(`
      UPDATE fee_challans SET status = ?, amount_due = ?, amount_paid = ?, payload = ?, updated_at = ?
      WHERE id = ? AND school_id = ?
    `).run(updated.status || 'pending', amountDue, amountPaid, JSON.stringify(updated), now, id, row.school_id);

    // Record payment ledger row when marking paid
    if (String(body.status || '').toLowerCase() === 'paid' && String(existing.status || '').toLowerCase() !== 'paid') {
      const paymentId = `pay-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const payment = {
        id: paymentId,
        schoolId: row.school_id,
        challanId: id,
        studentId: updated.studentId || '',
        amount: amountPaid || amountDue,
        method: body.paymentMethod || body.method || 'Bank Counter',
        paidAt: body.paidDate || now,
        reference: body.reference || updated.challanNo || id,
        recordedBy: ctx.userName,
      };
      db.prepare(`
        INSERT INTO payments (id, school_id, challan_id, student_id, amount, method, paid_at, reference, payload)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        payment.id,
        payment.schoolId,
        payment.challanId,
        payment.studentId,
        payment.amount,
        payment.method,
        payment.paidAt,
        payment.reference,
        JSON.stringify(payment)
      );

      // Sync student's feeStatus to Paid when all their challans are paid
      if (updated.studentId) {
        const unpaid = db
          .prepare("SELECT COUNT(*) AS c FROM fee_challans WHERE school_id = ? AND student_id = ? AND LOWER(status) != 'paid'")
          .get(row.school_id, updated.studentId);
        if (Number(unpaid?.c || 0) === 0) {
          const stuRow = db.prepare('SELECT payload FROM students WHERE id = ? AND school_id = ?').get(updated.studentId, row.school_id);
          if (stuRow) {
            const stu = parsePayload(stuRow);
            stu.feeStatus = 'Paid';
            db.prepare('UPDATE students SET fee_status = ?, payload = ?, updated_at = ? WHERE id = ?').run(
              'Paid',
              JSON.stringify(stu),
              now,
              updated.studentId
            );
          }
        }
      }

      const school = getSchoolById(db, row.school_id);
      appendAuditLog(db, {
        schoolId: row.school_id,
        schoolName: school?.name || 'School',
        actorName: ctx.userName,
        actorRole: ctx.role,
        action: `Recorded fee payment of PKR ${payment.amount.toLocaleString()} (${payment.reference})`,
        module: 'Finance',
        targetType: 'payment',
        targetId: payment.id,
        ipAddress: ctx.ip,
      });
    }

    return NextResponse.json({ success: true, challan: updated });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update fee challan' }, { status: 500 });
  }
}
