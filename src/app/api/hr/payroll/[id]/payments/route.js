import { NextResponse } from 'next/server';
import { getMongoDb, cleanDoc, appendMongoAuditLog } from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import {
  authorizeHrFinance,
  isValidIsoDate,
  normalizePaymentMethod,
  derivePaymentStatus,
  roundMoney,
  runInMongoTransaction,
  MONTH_NAMES,
} from '@/lib/server/hrFinanceEngine';

export const dynamic = 'force-dynamic';

/**
 * GET /api/hr/payroll/[id]/payments
 * Lists all immutable salary payment & reversal transactions for a monthly payroll record.
 */
export async function GET(request, context) {
  try {
    const { id } = await context.params;
    const safeId = safeString(id, 120);
    const { searchParams } = new URL(request.url);
    const auth = await authorizeHrFinance(request, 'salary:read', searchParams.get('schoolId'), 'read');
    if (auth.errorResponse) return auth.errorResponse;

    const db = await getMongoDb();
    const payroll = await db.collection('monthly_payroll').findOne({ schoolId: auth.schoolId, id: safeId });
    if (!payroll) {
      return NextResponse.json({ success: false, error: 'Payroll record not found.' }, { status: 404 });
    }
    if (auth.selfOnly && (!auth.linkedEmployee || payroll.employeeId !== auth.linkedEmployee.id)) {
      return NextResponse.json({ success: false, error: 'Access denied.' }, { status: 403 });
    }

    const transactions = (
      await db
        .collection('salary_payment_transactions')
        .find({ schoolId: auth.schoolId, payrollId: safeId })
        .sort({ paymentDate: 1, createdAt: 1 })
        .toArray()
    ).map(cleanDoc);

    return NextResponse.json({ success: true, transactions });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load salary transactions.' }, { status: 500 });
  }
}

/**
 * POST /api/hr/payroll/[id]/payments
 * Records a full or partial salary payment transaction inside a MongoDB transaction.
 * APPEND-ONLY: Never overwrites previous payment transactions.
 * NEVER creates a duplicate row in school_expenses (salary expense is recognized once on payroll approval).
 */
export async function POST(request, context) {
  try {
    const { id } = await context.params;
    const safeId = safeString(id, 120);
    const body = sanitizePayload(await request.json().catch(() => null)) || {};
    const auth = await authorizeHrFinance(request, 'payroll:pay', body.schoolId, 'write');
    if (auth.errorResponse) return auth.errorResponse;

    const amount = roundMoney(Number(body.amount));
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ success: false, error: 'Payment amount must be greater than zero.' }, { status: 400 });
    }

    const paymentDate = String(body.paymentDate || new Date().toISOString().slice(0, 10)).trim();
    if (!isValidIsoDate(paymentDate)) {
      return NextResponse.json({ success: false, error: 'Payment Date must be a valid date (YYYY-MM-DD).' }, { status: 400 });
    }

    const paymentMethod = normalizePaymentMethod(body.paymentMethod);
    if (!paymentMethod) {
      return NextResponse.json(
        { success: false, error: 'Invalid Payment Method. Allowed: Cash, Bank Transfer, JazzCash, EasyPaisa, Cheque, Other.' },
        { status: 400 }
      );
    }

    const transactionReference = safeString(String(body.transactionReference || ''), 140);
    const remarks = safeString(String(body.remarks || ''), 500);

    const txResult = await runInMongoTransaction(async (db, session) => {
      const opts = session ? { session } : {};
      const payroll = await db.collection('monthly_payroll').findOne(
        { schoolId: auth.schoolId, id: safeId },
        opts
      );
      if (!payroll) {
        return { errorStatus: 404, error: 'Payroll record not found.' };
      }
      if (payroll.approvalStatus !== 'approved') {
        return {
          errorStatus: 400,
          code: 'PAYROLL_NOT_APPROVED',
          error: 'Payroll must be approved before recording salary payments.',
        };
      }

      const existingTxs = await db
        .collection('salary_payment_transactions')
        .find({ schoolId: auth.schoolId, payrollId: safeId }, opts)
        .toArray();
      const alreadyPaid = roundMoney(existingTxs.reduce((s, t) => s + (Number(t.amount) || 0), 0));
      const remainingBefore = roundMoney(Math.max(0, (Number(payroll.netPayableSalary) || 0) - alreadyPaid));

      if (remainingBefore <= 0) {
        return {
          errorStatus: 400,
          code: 'ALREADY_PAID',
          error: 'This employee salary for the month is already fully paid.',
        };
      }
      if (amount > remainingBefore + 0.009) {
        return {
          errorStatus: 400,
          code: 'OVERPAYMENT_BLOCKED',
          error: `Payment amount (${amount}) exceeds the remaining salary balance (${remainingBefore}).`,
        };
      }

      const totalPaidAfter = roundMoney(alreadyPaid + amount);
      const derived = derivePaymentStatus(payroll.netPayableSalary, totalPaidAfter);
      const now = new Date().toISOString();
      const txId = `sptx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const receiptNumber = `SAL-${payroll.year}${String(payroll.month).padStart(2, '0')}-${String(existingTxs.length + 1).padStart(2, '0')}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`;

      const txDoc = {
        id: txId,
        schoolId: auth.schoolId,
        payrollId: safeId,
        employeeId: payroll.employeeId,
        employeeCode: payroll.employeeCode || '',
        employeeName: payroll.employeeName,
        salaryMonth: payroll.month,
        salaryYear: payroll.year,
        type: 'payment',
        reversedTransactionId: '',
        amount,
        paymentDate,
        paymentMethod,
        transactionReference,
        remarks,
        recordedBy: auth.ctx.userName || auth.ctx.email || '',
        recordedById: auth.ctx.userId || '',
        receiptNumber,
        totalPaidAfter,
        balanceAfter: derived.remainingBalance,
        statusAfter: derived.paymentStatus,
        isReversed: false,
        createdAt: now,
        updatedAt: now,
      };

      await db.collection('salary_payment_transactions').insertOne(txDoc, opts);

      const payrollPatch = {
        amountPaid: totalPaidAfter,
        remainingBalance: derived.remainingBalance,
        paymentStatus: derived.paymentStatus,
        transactionCount: existingTxs.length + 1,
        lastPaymentDate: paymentDate,
        lastPaymentMethod: paymentMethod,
        updatedAt: now,
      };
      await db.collection('monthly_payroll').updateOne(
        { schoolId: auth.schoolId, id: safeId },
        { $set: payrollPatch },
        opts
      );

      // Deduct advance balance only on final settlement if advanceAdjustment > 0
      if (
        payroll.advanceAdjustment > 0 &&
        derived.paymentStatus === 'paid' &&
        payroll.paymentStatus !== 'paid'
      ) {
        const st = await db.collection('salary_structures').findOne(
          { schoolId: auth.schoolId, employeeId: payroll.employeeId },
          opts
        );
        if (st && Number(st.advanceBalance) > 0) {
          const nextAdv = roundMoney(Math.max(0, Number(st.advanceBalance) - Number(payroll.advanceAdjustment)));
          await db.collection('salary_structures').updateOne(
            { schoolId: auth.schoolId, employeeId: payroll.employeeId },
            { $set: { advanceBalance: nextAdv, updatedAt: now } },
            opts
          );
        }
      }

      const updatedPayroll = {
        ...cleanDoc(payroll),
        ...payrollPatch,
        transactions: [...existingTxs.map(cleanDoc), cleanDoc(txDoc)],
      };

      return { transaction: cleanDoc(txDoc), payroll: updatedPayroll };
    });

    if (txResult?.errorStatus) {
      return NextResponse.json(
        { success: false, code: txResult.code, error: txResult.error },
        { status: txResult.errorStatus }
      );
    }

    await appendMongoAuditLog({
      schoolId: auth.schoolId,
      schoolName: auth.school.name,
      actorId: auth.ctx.userId,
      actorName: auth.ctx.userName,
      actorRole: auth.ctx.role,
      action: `Recorded salary payment ${txResult.transaction.receiptNumber} for "${txResult.payroll.employeeName}" (${MONTH_NAMES[txResult.payroll.month - 1]} ${txResult.payroll.year}): ${amount} via ${paymentMethod} (Balance: ${txResult.payroll.remainingBalance})`,
      module: 'Payroll',
      targetType: 'salary_payment_transaction',
      targetId: txResult.transaction.id,
      ipAddress: auth.ctx.ip,
    });

    return NextResponse.json(
      {
        success: true,
        transaction: txResult.transaction,
        payroll: txResult.payroll,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to record salary payment.' }, { status: 500 });
  }
}
