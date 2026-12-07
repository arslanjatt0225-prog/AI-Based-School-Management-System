import { NextResponse } from 'next/server';
import { cleanDoc, appendMongoAuditLog } from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import {
  authorizeHrFinance,
  derivePaymentStatus,
  roundMoney,
  runInMongoTransaction,
} from '@/lib/server/hrFinanceEngine';

export const dynamic = 'force-dynamic';

/**
 * POST /api/hr/payroll/transactions/[txId]/reverse
 * Creates an immutable reversal transaction instead of deleting payment history.
 */
export async function POST(request, context) {
  try {
    const { txId } = await context.params;
    const safeTxId = safeString(txId, 120);
    const body = sanitizePayload(await request.json().catch(() => null)) || {};
    const auth = await authorizeHrFinance(request, 'payroll:reverse', body.schoolId, 'write');
    if (auth.errorResponse) return auth.errorResponse;

    const reason = safeString(String(body.reason || 'Payment reversal / correction'), 400);

    const txResult = await runInMongoTransaction(async (db, session) => {
      const opts = session ? { session } : {};
      const orig = await db.collection('salary_payment_transactions').findOne(
        { schoolId: auth.schoolId, id: safeTxId },
        opts
      );
      if (!orig) return { errorStatus: 404, error: 'Payment transaction not found.' };
      if (orig.type === 'reversal') {
        return { errorStatus: 400, error: 'Cannot reverse a reversal entry.' };
      }
      if (orig.isReversed) {
        return { errorStatus: 400, error: 'This payment transaction has already been reversed.' };
      }

      const payroll = await db.collection('monthly_payroll').findOne(
        { schoolId: auth.schoolId, id: orig.payrollId },
        opts
      );
      if (!payroll) return { errorStatus: 404, error: 'Parent payroll record not found.' };

      const allTxs = await db
        .collection('salary_payment_transactions')
        .find({ schoolId: auth.schoolId, payrollId: orig.payrollId }, opts)
        .toArray();
      const currentPaid = roundMoney(allTxs.reduce((s, t) => s + (Number(t.amount) || 0), 0));
      const reversalAmount = roundMoney(-Math.abs(Number(orig.amount) || 0));
      const totalPaidAfter = roundMoney(Math.max(0, currentPaid + reversalAmount));
      const derived = derivePaymentStatus(payroll.netPayableSalary, totalPaidAfter);
      const now = new Date().toISOString();

      const revDoc = {
        id: `srev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        schoolId: auth.schoolId,
        payrollId: orig.payrollId,
        employeeId: orig.employeeId,
        employeeCode: orig.employeeCode || '',
        employeeName: orig.employeeName,
        salaryMonth: orig.salaryMonth,
        salaryYear: orig.salaryYear,
        type: 'reversal',
        reversedTransactionId: orig.id,
        amount: reversalAmount,
        paymentDate: now.slice(0, 10),
        paymentMethod: orig.paymentMethod,
        transactionReference: orig.receiptNumber || orig.id,
        remarks: `Reversal of ${orig.receiptNumber || orig.id}: ${reason}`,
        recordedBy: auth.ctx.userName || auth.ctx.email || '',
        recordedById: auth.ctx.userId || '',
        receiptNumber: `REV-${orig.receiptNumber || orig.id.slice(-6).toUpperCase()}`,
        totalPaidAfter,
        balanceAfter: derived.remainingBalance,
        statusAfter: derived.paymentStatus,
        isReversed: false,
        createdAt: now,
        updatedAt: now,
      };

      await db.collection('salary_payment_transactions').updateOne(
        { schoolId: auth.schoolId, id: safeTxId },
        { $set: { isReversed: true, updatedAt: now } },
        opts
      );
      await db.collection('salary_payment_transactions').insertOne(revDoc, opts);

      const payrollPatch = {
        amountPaid: totalPaidAfter,
        remainingBalance: derived.remainingBalance,
        paymentStatus: derived.paymentStatus,
        transactionCount: allTxs.length + 1,
        updatedAt: now,
      };
      await db.collection('monthly_payroll').updateOne(
        { schoolId: auth.schoolId, id: orig.payrollId },
        { $set: payrollPatch },
        opts
      );

      return {
        reversal: cleanDoc(revDoc),
        payroll: { ...cleanDoc(payroll), ...payrollPatch },
      };
    });

    if (txResult?.errorStatus) {
      return NextResponse.json({ success: false, error: txResult.error }, { status: txResult.errorStatus });
    }

    await appendMongoAuditLog({
      schoolId: auth.schoolId,
      schoolName: auth.school.name,
      actorId: auth.ctx.userId,
      actorName: auth.ctx.userName,
      actorRole: auth.ctx.role,
      action: `Reversed salary transaction ${safeTxId} (${txResult.reversal.amount}) — ${reason}`,
      module: 'Payroll',
      severity: 'warning',
      targetType: 'salary_payment_transaction',
      targetId: txResult.reversal.id,
      ipAddress: auth.ctx.ip,
    });

    return NextResponse.json({ success: true, ...txResult });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to reverse payment transaction.' }, { status: 500 });
  }
}
