import { NextResponse } from 'next/server';
import { getMongoDb, cleanDoc, appendMongoAuditLog } from '@/lib/mongodb/repo';
import { sanitizePayload } from '@/lib/mongodb/tenantScope';
import {
  authorizeHrFinance,
  parseMonthYear,
  isActiveEmployee,
  inferStaffCategory,
  computeEmployeeAttendanceSummary,
  computePayrollAmounts,
  derivePaymentStatus,
  roundMoney,
  MONTH_NAMES,
} from '@/lib/server/hrFinanceEngine';

export const dynamic = 'force-dynamic';

/**
 * GET /api/hr/payroll?month=&year=&employeeId=&status=&approvalStatus=&schoolId=&includeTransactions=true
 * For teachers (selfOnly): returns ONLY their own payroll history & payment transactions.
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const auth = await authorizeHrFinance(request, 'salary:read', searchParams.get('schoolId'), 'read');
    if (auth.errorResponse) return auth.errorResponse;

    const db = await getMongoDb();
    let employeeId = String(searchParams.get('employeeId') || '').trim();
    const allPeriods = searchParams.get('allPeriods') === 'true';

    if (auth.selfOnly) {
      if (!auth.linkedEmployee) {
        return NextResponse.json({
          success: true,
          selfOnly: true,
          payrolls: [],
          transactions: [],
          summary: {
            totalPayable: 0,
            approvedPayable: 0,
            draftPayable: 0,
            totalPaid: 0,
            totalRemaining: 0,
            employeeCount: 0,
          },
          message: 'Your teacher account is not linked to a faculty profile yet.',
        });
      }
      employeeId = auth.linkedEmployee.id;
    }

    const filter = { schoolId: auth.schoolId };
    if (employeeId) filter.employeeId = employeeId;

    let ym = null;
    if (!allPeriods) {
      ym = parseMonthYear(searchParams.get('month'), searchParams.get('year'));
      if (!ym) {
        return NextResponse.json({ success: false, error: 'Invalid month or year.' }, { status: 400 });
      }
      filter.month = ym.month;
      filter.year = ym.year;
    } else if (searchParams.get('year')) {
      const y = Number(searchParams.get('year'));
      if (Number.isInteger(y) && y >= 2000 && y <= 2100) filter.year = y;
    }

    const statusFilter = String(searchParams.get('paymentStatus') || '').trim().toLowerCase();
    const approvalFilter = String(searchParams.get('approvalStatus') || '').trim().toLowerCase();
    if (statusFilter && statusFilter !== 'all') filter.paymentStatus = statusFilter;
    if (approvalFilter && approvalFilter !== 'all') filter.approvalStatus = approvalFilter;

    const payrollRaw = await db
      .collection('monthly_payroll')
      .find(filter)
      .sort({ year: -1, month: -1, employeeName: 1 })
      .toArray();

    const payrollIds = payrollRaw.map((p) => p.id);
    const txRaw =
      payrollIds.length > 0
        ? await db
            .collection('salary_payment_transactions')
            .find({ schoolId: auth.schoolId, payrollId: { $in: payrollIds } })
            .sort({ paymentDate: 1, createdAt: 1 })
            .toArray()
        : [];

    const txByPayroll = new Map();
    for (const rawTx of txRaw) {
      const t = cleanDoc(rawTx);
      if (!txByPayroll.has(t.payrollId)) txByPayroll.set(t.payrollId, []);
      txByPayroll.get(t.payrollId).push(t);
    }

    const payrolls = payrollRaw.map((raw) => {
      const p = cleanDoc(raw);
      const txs = txByPayroll.get(p.id) || [];
      // Reconcile display totals from immutable transaction ledger
      const paidSum = roundMoney(txs.reduce((s, t) => s + (Number(t.amount) || 0), 0));
      const derived = derivePaymentStatus(p.netPayableSalary, paidSum);
      return {
        ...p,
        amountPaid: paidSum,
        remainingBalance: derived.remainingBalance,
        paymentStatus: derived.paymentStatus,
        transactionCount: txs.length,
        transactions: txs,
      };
    });

    const approvedList = payrolls.filter((p) => p.approvalStatus === 'approved');
    const draftList = payrolls.filter((p) => p.approvalStatus !== 'approved');

    const summary = {
      employeeCount: payrolls.length,
      approvedCount: approvedList.length,
      draftCount: draftList.length,
      totalPayable: roundMoney(payrolls.reduce((s, p) => s + (Number(p.netPayableSalary) || 0), 0)),
      approvedPayable: roundMoney(approvedList.reduce((s, p) => s + (Number(p.netPayableSalary) || 0), 0)),
      draftPayable: roundMoney(draftList.reduce((s, p) => s + (Number(p.netPayableSalary) || 0), 0)),
      totalPaid: roundMoney(approvedList.reduce((s, p) => s + (Number(p.amountPaid) || 0), 0)),
      totalRemaining: roundMoney(approvedList.reduce((s, p) => s + (Number(p.remainingBalance) || 0), 0)),
      paidCount: approvedList.filter((p) => p.paymentStatus === 'paid').length,
      partiallyPaidCount: approvedList.filter((p) => p.paymentStatus === 'partially_paid').length,
      unpaidCount: approvedList.filter((p) => p.paymentStatus === 'unpaid').length,
    };

    return NextResponse.json(
      {
        success: true,
        selfOnly: auth.selfOnly,
        period: ym
          ? { month: ym.month, monthName: MONTH_NAMES[ym.month - 1], year: ym.year }
          : { allPeriods: true },
        payrolls,
        summary,
        currencySymbol: auth.settings.currencySymbol || 'Rs.',
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load payroll records.' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/hr/payroll
 * Generates monthly payroll for all active staff (or specific employeeIds) for a given month/year.
 * Strictly avoids generating duplicate payroll records for the same (schoolId, employeeId, month, year).
 * Also supports action: 'approve_all' to batch-approve all draft records for the month.
 */
export async function POST(request) {
  try {
    const body = sanitizePayload(await request.json().catch(() => null)) || {};
    const auth = await authorizeHrFinance(request, 'payroll:manage', body.schoolId, 'write');
    if (auth.errorResponse) return auth.errorResponse;

    const ym = parseMonthYear(body.month, body.year);
    if (!ym) {
      return NextResponse.json({ success: false, error: 'Valid month (1-12) and year are required.' }, { status: 400 });
    }

    const db = await getMongoDb();
    const now = new Date().toISOString();

    if (body.action === 'approve_all') {
      const res = await db.collection('monthly_payroll').updateMany(
        { schoolId: auth.schoolId, month: ym.month, year: ym.year, approvalStatus: 'draft' },
        {
          $set: {
            approvalStatus: 'approved',
            approvedAt: now,
            approvedBy: auth.ctx.userName || auth.ctx.email || '',
            updatedAt: now,
          },
        }
      );
      await appendMongoAuditLog({
        schoolId: auth.schoolId,
        schoolName: auth.school.name,
        actorId: auth.ctx.userId,
        actorName: auth.ctx.userName,
        actorRole: auth.ctx.role,
        action: `Approved ${res.modifiedCount} payroll record(s) for ${MONTH_NAMES[ym.month - 1]} ${ym.year}`,
        module: 'Payroll',
        targetType: 'monthly_payroll',
        targetId: `${ym.year}-${ym.month}`,
        ipAddress: auth.ctx.ip,
      });
      return NextResponse.json({
        success: true,
        approvedCount: res.modifiedCount || 0,
      });
    }

    const requestedIds = Array.isArray(body.employeeIds)
      ? new Set(body.employeeIds.map((x) => String(x)))
      : null;
    const autoApprove = Boolean(body.autoApprove);

    const [allStaff, existingPayrolls, salaryStructures, attendanceDocs] = await Promise.all([
      db.collection('teachers').find({ schoolId: auth.schoolId }).toArray(),
      db.collection('monthly_payroll').find({ schoolId: auth.schoolId, month: ym.month, year: ym.year }).toArray(),
      db.collection('salary_structures').find({ schoolId: auth.schoolId }).toArray(),
      db.collection('faculty_attendance').find({ schoolId: auth.schoolId, month: ym.month, year: ym.year }).toArray(),
    ]);

    const existingEmpIds = new Set(existingPayrolls.map((p) => p.employeeId));
    const structMap = new Map(salaryStructures.map((s) => [s.employeeId, cleanDoc(s)]));
    const attByEmp = new Map();
    for (const a of attendanceDocs) {
      if (!attByEmp.has(a.employeeId)) attByEmp.set(a.employeeId, []);
      attByEmp.get(a.employeeId).push(cleanDoc(a));
    }

    const eligibleStaff = allStaff
      .map(cleanDoc)
      .filter((emp) => isActiveEmployee(emp))
      .filter((emp) => (!requestedIds ? true : requestedIds.has(emp.id)));

    if (eligibleStaff.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No active faculty or staff members found to generate payroll.' },
        { status: 400 }
      );
    }

    const created = [];
    let skippedDuplicates = 0;

    for (const emp of eligibleStaff) {
      if (existingEmpIds.has(emp.id)) {
        skippedDuplicates += 1;
        continue;
      }
      const st = structMap.get(emp.id);
      const empAtt = attByEmp.get(emp.id) || [];
      const attendanceSummary = computeEmployeeAttendanceSummary(empAtt, ym.year, ym.month, auth.settings);

      const salaryType =
        st?.salaryType || auth.settings.salaryPolicy?.defaultCalculationMode || 'fixed_monthly';
      const basicSalary = st ? Number(st.basicSalary) || 0 : Number(emp.salary) || 0;
      const allowances = st ? Number(st.allowances) || 0 : 0;
      const bonuses = st ? Number(st.defaultBonus) || 0 : 0;
      const deductions = st ? Number(st.defaultDeductions) || 0 : 0;
      const advanceAvailable = st ? Number(st.advanceBalance) || 0 : 0;
      const requestedAdv = st ? Number(st.defaultAdvanceDeduction) || 0 : 0;
      const advanceAdjustment = Math.min(advanceAvailable > 0 ? advanceAvailable : requestedAdv, requestedAdv);

      const calc = computePayrollAmounts({
        salaryType,
        basicSalary,
        allowances,
        bonuses,
        overtime: 0,
        deductions,
        advanceAdjustment,
        otherAdjustment: 0,
        attendanceSummary,
        salaryPolicy: auth.settings.salaryPolicy,
      });

      const id = `pay-${auth.schoolId}-${emp.id}-${ym.year}-${String(ym.month).padStart(2, '0')}`;
      const empCode = emp.employeeId || emp.employeeCode || emp.id.slice(-4).toUpperCase();
      const slipNumber = `SLIP-${ym.year}${String(ym.month).padStart(2, '0')}-${empCode}`;
      const derived = derivePaymentStatus(calc.netPayableSalary, 0);

      const doc = {
        id,
        schoolId: auth.schoolId,
        employeeId: emp.id,
        employeeCode: empCode,
        employeeName: emp.name,
        designation: emp.designation || 'Teacher',
        department: emp.department || 'General',
        staffCategory: inferStaffCategory(emp.designation, emp.staffCategory),
        month: ym.month,
        year: ym.year,
        salaryType,
        attendanceSummary,
        policySnapshot: { ...auth.settings.salaryPolicy, perDayRate: calc.perDayRate, divisor: calc.divisor },
        basicSalary: calc.basicSalary,
        allowances: calc.allowances,
        bonuses: calc.bonuses,
        overtime: calc.overtime,
        attendanceDeduction: calc.attendanceDeduction,
        deductions: calc.deductions,
        advanceAdjustment: calc.advanceAdjustment,
        otherAdjustment: calc.otherAdjustment,
        adjustmentRemarks: '',
        grossSalary: calc.grossSalary,
        totalDeductions: calc.totalDeductions,
        netPayableSalary: calc.netPayableSalary,
        amountPaid: 0,
        remainingBalance: derived.remainingBalance,
        paymentStatus: derived.paymentStatus,
        approvalStatus: autoApprove ? 'approved' : 'draft',
        approvedAt: autoApprove ? now : '',
        approvedBy: autoApprove ? auth.ctx.userName || auth.ctx.email || '' : '',
        generatedBy: auth.ctx.userName || auth.ctx.email || '',
        transactionCount: 0,
        lastPaymentDate: '',
        lastPaymentMethod: '',
        slipNumber,
        editHistory: [],
        createdAt: now,
        updatedAt: now,
      };

      try {
        await db.collection('monthly_payroll').insertOne(doc);
        created.push(cleanDoc(doc));
      } catch (insErr) {
        if (insErr?.code === 11000) {
          skippedDuplicates += 1;
        } else {
          throw insErr;
        }
      }
    }

    await appendMongoAuditLog({
      schoolId: auth.schoolId,
      schoolName: auth.school.name,
      actorId: auth.ctx.userId,
      actorName: auth.ctx.userName,
      actorRole: auth.ctx.role,
      action: `Generated payroll for ${MONTH_NAMES[ym.month - 1]} ${ym.year}: ${created.length} created, ${skippedDuplicates} existing skipped`,
      module: 'Payroll',
      targetType: 'monthly_payroll',
      targetId: `${ym.year}-${ym.month}`,
      ipAddress: auth.ctx.ip,
    });

    return NextResponse.json(
      {
        success: true,
        generatedCount: created.length,
        skippedDuplicates,
        payrolls: created,
        message:
          created.length > 0
            ? `Generated ${created.length} payroll record(s)${skippedDuplicates > 0 ? ` (${skippedDuplicates} already existed and were skipped)` : ''}.`
            : `All ${skippedDuplicates} active staff member(s) already have payroll records for ${MONTH_NAMES[ym.month - 1]} ${ym.year}.`,
      },
      { status: created.length > 0 ? 201 : 200 }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to generate monthly payroll.' },
      { status: 500 }
    );
  }
}
