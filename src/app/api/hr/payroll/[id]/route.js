import { NextResponse } from 'next/server';
import { getMongoDb, cleanDoc, appendMongoAuditLog } from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import {
  authorizeHrFinance,
  parseNonNegativeMoney,
  parseSignedMoney,
  computePayrollAmounts,
  computeEmployeeAttendanceSummary,
  derivePaymentStatus,
  roundMoney,
  MONTH_NAMES,
} from '@/lib/server/hrFinanceEngine';

export const dynamic = 'force-dynamic';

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
      return NextResponse.json({ success: false, error: 'Access denied. You can only view your own payslip.' }, { status: 403 });
    }

    const txs = (
      await db
        .collection('salary_payment_transactions')
        .find({ schoolId: auth.schoolId, payrollId: safeId })
        .sort({ paymentDate: 1, createdAt: 1 })
        .toArray()
    ).map(cleanDoc);

    const paidSum = roundMoney(txs.reduce((s, t) => s + (Number(t.amount) || 0), 0));
    const derived = derivePaymentStatus(payroll.netPayableSalary, paidSum);

    return NextResponse.json({
      success: true,
      payroll: {
        ...cleanDoc(payroll),
        amountPaid: paidSum,
        remainingBalance: derived.remainingBalance,
        paymentStatus: derived.paymentStatus,
        transactions: txs,
      },
      school: {
        id: auth.school.id,
        name: auth.school.name,
        campusName: auth.school.campusName || '',
        address: auth.school.address || '',
        contactPhone: auth.school.contactPhone || '',
        contactEmail: auth.school.contactEmail || '',
        logoUrl: auth.school.logoUrl || '',
        logoShape: auth.school.logoShape || 'square',
      },
      currencySymbol: auth.settings.currencySymbol || 'Rs.',
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load payroll details.' }, { status: 500 });
  }
}

export async function PATCH(request, context) {
  try {
    const { id } = await context.params;
    const safeId = safeString(id, 120);
    const body = sanitizePayload(await request.json().catch(() => null)) || {};
    const auth = await authorizeHrFinance(request, 'payroll:manage', body.schoolId, 'write');
    if (auth.errorResponse) return auth.errorResponse;

    const db = await getMongoDb();
    const existing = await db.collection('monthly_payroll').findOne({ schoolId: auth.schoolId, id: safeId });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Payroll record not found.' }, { status: 404 });
    }

    // Recompute authoritative attendance if requested
    let attendanceSummary = existing.attendanceSummary || {};
    if (body.recalculateAttendance === true) {
      const attDocs = (
        await db
          .collection('faculty_attendance')
          .find({ schoolId: auth.schoolId, employeeId: existing.employeeId, month: existing.month, year: existing.year })
          .toArray()
      ).map(cleanDoc);
      attendanceSummary = computeEmployeeAttendanceSummary(attDocs, existing.year, existing.month, auth.settings);
    }

    const basicSalary = body.basicSalary !== undefined ? parseNonNegativeMoney(body.basicSalary, 0) : existing.basicSalary;
    const allowances = body.allowances !== undefined ? parseNonNegativeMoney(body.allowances, 0) : existing.allowances;
    const bonuses = body.bonuses !== undefined ? parseNonNegativeMoney(body.bonuses, 0) : existing.bonuses;
    const overtime = body.overtime !== undefined ? parseNonNegativeMoney(body.overtime, 0) : existing.overtime;
    const deductions = body.deductions !== undefined ? parseNonNegativeMoney(body.deductions, 0) : existing.deductions;
    const advanceAdjustment = body.advanceAdjustment !== undefined ? parseNonNegativeMoney(body.advanceAdjustment, 0) : existing.advanceAdjustment;
    const otherAdjustment = body.otherAdjustment !== undefined ? parseSignedMoney(body.otherAdjustment, 0) : (existing.otherAdjustment || 0);
    const overrideAttDed =
      body.attendanceDeduction !== undefined
        ? parseNonNegativeMoney(body.attendanceDeduction, 0)
        : body.recalculateAttendance === true
          ? null
          : existing.attendanceDeduction;

    if (
      basicSalary === null ||
      allowances === null ||
      bonuses === null ||
      overtime === null ||
      deductions === null ||
      advanceAdjustment === null ||
      otherAdjustment === null ||
      (overrideAttDed !== null && overrideAttDed === null)
    ) {
      return NextResponse.json({ success: false, error: 'Invalid numeric salary amount supplied.' }, { status: 400 });
    }

    const salaryType =
      body.salaryType === 'per_day' || body.salaryType === 'fixed_monthly'
        ? body.salaryType
        : existing.salaryType || 'fixed_monthly';

    const calc = computePayrollAmounts({
      salaryType,
      basicSalary,
      allowances,
      bonuses,
      overtime,
      deductions,
      advanceAdjustment,
      otherAdjustment,
      attendanceSummary,
      salaryPolicy: auth.settings.salaryPolicy,
      overrideAttendanceDeduction: overrideAttDed,
    });

    // Authoritative sum from immutable transaction ledger
    const txs = await db
      .collection('salary_payment_transactions')
      .find({ schoolId: auth.schoolId, payrollId: safeId })
      .toArray();
    const amountPaid = roundMoney(txs.reduce((s, t) => s + (Number(t.amount) || 0), 0));

    // Prevent lowering netPayableSalary below already recorded payments
    if (calc.netPayableSalary < amountPaid) {
      return NextResponse.json(
        {
          success: false,
          error: `Net Payable Salary (${calc.netPayableSalary}) cannot be lower than already recorded payments (${amountPaid}). Reverse a payment transaction first if needed.`,
        },
        { status: 400 }
      );
    }

    const derived = derivePaymentStatus(calc.netPayableSalary, amountPaid);
    const now = new Date().toISOString();
    let approvalStatus = existing.approvalStatus || 'draft';
    let approvedAt = existing.approvedAt || '';
    let approvedBy = existing.approvedBy || '';

    if (body.approvalStatus === 'approved' && approvalStatus !== 'approved') {
      approvalStatus = 'approved';
      approvedAt = now;
      approvedBy = auth.ctx.userName || auth.ctx.email || '';
    } else if (body.approvalStatus === 'draft' && amountPaid === 0) {
      approvalStatus = 'draft';
      approvedAt = '';
      approvedBy = '';
    }

    const historyEntry = {
      editedAt: now,
      editedBy: auth.ctx.userName || auth.ctx.email || '',
      previousNetPayable: existing.netPayableSalary,
      newNetPayable: calc.netPayableSalary,
      previousApproval: existing.approvalStatus,
      newApproval: approvalStatus,
      remarks: safeString(String(body.adjustmentRemarks ?? existing.adjustmentRemarks ?? ''), 400),
    };

    const nextDoc = {
      ...cleanDoc(existing),
      salaryType,
      attendanceSummary,
      basicSalary: calc.basicSalary,
      allowances: calc.allowances,
      bonuses: calc.bonuses,
      overtime: calc.overtime,
      attendanceDeduction: calc.attendanceDeduction,
      deductions: calc.deductions,
      advanceAdjustment: calc.advanceAdjustment,
      otherAdjustment: calc.otherAdjustment,
      adjustmentRemarks: safeString(String(body.adjustmentRemarks ?? existing.adjustmentRemarks ?? ''), 500),
      grossSalary: calc.grossSalary,
      totalDeductions: calc.totalDeductions,
      netPayableSalary: calc.netPayableSalary,
      amountPaid,
      remainingBalance: derived.remainingBalance,
      paymentStatus: derived.paymentStatus,
      approvalStatus,
      approvedAt,
      approvedBy,
      editHistory: [...(existing.editHistory || []).slice(-24), historyEntry],
      updatedAt: now,
    };

    await db.collection('monthly_payroll').updateOne(
      { schoolId: auth.schoolId, id: safeId },
      { $set: nextDoc }
    );

    await appendMongoAuditLog({
      schoolId: auth.schoolId,
      schoolName: auth.school.name,
      actorId: auth.ctx.userId,
      actorName: auth.ctx.userName,
      actorRole: auth.ctx.role,
      action: `Updated payroll for "${existing.employeeName}" (${MONTH_NAMES[existing.month - 1]} ${existing.year}) — Net: ${calc.netPayableSalary}, Status: ${approvalStatus}`,
      module: 'Payroll',
      targetType: 'monthly_payroll',
      targetId: safeId,
      ipAddress: auth.ctx.ip,
    });

    return NextResponse.json({
      success: true,
      payroll: { ...nextDoc, transactions: txs.map(cleanDoc) },
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update payroll record.' }, { status: 500 });
  }
}
