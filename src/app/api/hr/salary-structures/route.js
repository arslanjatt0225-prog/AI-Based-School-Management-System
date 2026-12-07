import { NextResponse } from 'next/server';
import { getMongoDb, cleanDoc, appendMongoAuditLog } from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import {
  authorizeHrFinance,
  parseNonNegativeMoney,
  normalizePaymentMethod,
} from '@/lib/server/hrFinanceEngine';

export const dynamic = 'force-dynamic';

/**
 * GET /api/hr/salary-structures?employeeId=&schoolId=
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const auth = await authorizeHrFinance(request, 'salary:read', searchParams.get('schoolId'), 'read');
    if (auth.errorResponse) return auth.errorResponse;

    const db = await getMongoDb();
    let employeeId = String(searchParams.get('employeeId') || '').trim();
    if (auth.selfOnly) {
      if (!auth.linkedEmployee) {
        return NextResponse.json({ success: true, selfOnly: true, structures: [] });
      }
      employeeId = auth.linkedEmployee.id;
    }

    const filter = { schoolId: auth.schoolId, ...(employeeId ? { employeeId } : {}) };
    const [structures, staff] = await Promise.all([
      db.collection('salary_structures').find(filter).toArray(),
      db.collection('teachers').find({ schoolId: auth.schoolId, ...(employeeId ? { id: employeeId } : {}) }).sort({ name: 1 }).toArray(),
    ]);

    const sMap = new Map(structures.map((s) => [s.employeeId, cleanDoc(s)]));
    const merged = staff.map((raw) => {
      const emp = cleanDoc(raw);
      const existing = sMap.get(emp.id);
      const basic = existing ? Number(existing.basicSalary) || 0 : Number(emp.salary) || 0;
      const allowances = existing ? Number(existing.allowances) || 0 : 0;
      const defaultBonus = existing ? Number(existing.defaultBonus) || 0 : 0;
      const defaultDeductions = existing ? Number(existing.defaultDeductions) || 0 : 0;
      const defaultAdvanceDeduction = existing ? Number(existing.defaultAdvanceDeduction) || 0 : 0;
      const estimatedNet = Math.max(0, basic + allowances + defaultBonus - defaultDeductions - defaultAdvanceDeduction);
      return {
        ...(existing || {
          id: `salst-${emp.id}`,
          schoolId: auth.schoolId,
          employeeId: emp.id,
          salaryType: auth.settings.salaryPolicy.defaultCalculationMode || 'fixed_monthly',
          allowanceBreakdown: [],
          deductionBreakdown: [],
          defaultOvertimeRate: 0,
          advanceBalance: 0,
          preferredPaymentMethod: 'Cash',
          bankName: '',
          bankAccountTitle: '',
          bankAccountNumber: '',
          notes: '',
        }),
        employeeCode: emp.employeeId || emp.employeeCode || '',
        employeeName: emp.name,
        designation: emp.designation || 'Teacher',
        department: emp.department || 'General',
        status: emp.status || 'Active',
        basicSalary: basic,
        allowances,
        defaultBonus,
        defaultDeductions,
        defaultAdvanceDeduction,
        estimatedNet,
      };
    });

    return NextResponse.json(
      { success: true, selfOnly: auth.selfOnly, structures: merged },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load salary structures.' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/hr/salary-structures
 * Creates or updates an employee's salary structure and syncs basic salary to teachers.salary.
 */
export async function POST(request) {
  try {
    const body = sanitizePayload(await request.json().catch(() => null)) || {};
    const auth = await authorizeHrFinance(request, 'salary:write', body.schoolId, 'write');
    if (auth.errorResponse) return auth.errorResponse;

    const employeeId = safeString(String(body.employeeId || ''), 64);
    if (!employeeId) {
      return NextResponse.json({ success: false, error: 'employeeId is required.' }, { status: 400 });
    }

    const db = await getMongoDb();
    const emp = await db.collection('teachers').findOne({ schoolId: auth.schoolId, id: employeeId });
    if (!emp) {
      return NextResponse.json({ success: false, error: 'Employee not found in this school.' }, { status: 404 });
    }

    const basicSalary = parseNonNegativeMoney(body.basicSalary, emp.salary || 0);
    const allowances = parseNonNegativeMoney(body.allowances, 0);
    const defaultBonus = parseNonNegativeMoney(body.defaultBonus, 0);
    const defaultOvertimeRate = parseNonNegativeMoney(body.defaultOvertimeRate, 0);
    const defaultDeductions = parseNonNegativeMoney(body.defaultDeductions, 0);
    const advanceBalance = parseNonNegativeMoney(body.advanceBalance, 0);
    const defaultAdvanceDeduction = parseNonNegativeMoney(body.defaultAdvanceDeduction, 0);

    if (
      basicSalary === null ||
      allowances === null ||
      defaultBonus === null ||
      defaultOvertimeRate === null ||
      defaultDeductions === null ||
      advanceBalance === null ||
      defaultAdvanceDeduction === null
    ) {
      return NextResponse.json(
        { success: false, error: 'All salary amounts must be valid non-negative numbers.' },
        { status: 400 }
      );
    }

    const salaryType = body.salaryType === 'per_day' ? 'per_day' : 'fixed_monthly';
    const preferredPaymentMethod = normalizePaymentMethod(body.preferredPaymentMethod) || 'Cash';

    const cleanBreakdown = (arr) =>
      Array.isArray(arr)
        ? arr
            .map((item) => ({
              label: safeString(String(item?.label || ''), 80),
              amount: parseNonNegativeMoney(item?.amount, 0) || 0,
            }))
            .filter((item) => item.label)
        : [];

    const allowanceBreakdown = cleanBreakdown(body.allowanceBreakdown);
    const deductionBreakdown = cleanBreakdown(body.deductionBreakdown);
    const computedAllowances =
      allowanceBreakdown.length > 0 && body.allowances === undefined
        ? allowanceBreakdown.reduce((s, a) => s + a.amount, 0)
        : allowances;
    const computedDeductions =
      deductionBreakdown.length > 0 && body.defaultDeductions === undefined
        ? deductionBreakdown.reduce((s, d) => s + d.amount, 0)
        : defaultDeductions;

    const now = new Date().toISOString();
    const doc = {
      id: `salst-${employeeId}`,
      schoolId: auth.schoolId,
      employeeId,
      employeeCode: emp.employeeId || emp.employeeCode || '',
      employeeName: emp.name,
      salaryType,
      basicSalary,
      allowances: computedAllowances,
      allowanceBreakdown,
      defaultBonus,
      defaultOvertimeRate,
      defaultDeductions: computedDeductions,
      deductionBreakdown,
      advanceBalance,
      defaultAdvanceDeduction,
      bankName: safeString(String(body.bankName || ''), 100),
      bankAccountTitle: safeString(String(body.bankAccountTitle || ''), 120),
      bankAccountNumber: safeString(String(body.bankAccountNumber || ''), 80),
      preferredPaymentMethod,
      effectiveFrom: safeString(String(body.effectiveFrom || now.slice(0, 10)), 20),
      notes: safeString(String(body.notes || ''), 500),
      updatedBy: auth.ctx.userName || auth.ctx.email || '',
      updatedAt: now,
    };

    await Promise.all([
      db.collection('salary_structures').updateOne(
        { schoolId: auth.schoolId, employeeId },
        { $set: doc, $setOnInsert: { createdAt: now } },
        { upsert: true }
      ),
      db.collection('teachers').updateOne(
        { schoolId: auth.schoolId, id: employeeId },
        { $set: { salary: basicSalary, updatedAt: now } }
      ),
    ]);

    await appendMongoAuditLog({
      schoolId: auth.schoolId,
      schoolName: auth.school.name,
      actorId: auth.ctx.userId,
      actorName: auth.ctx.userName,
      actorRole: auth.ctx.role,
      action: `Updated salary structure for "${emp.name}" (Basic: ${basicSalary}, Allowances: ${computedAllowances}, Type: ${salaryType})`,
      module: 'Payroll',
      targetType: 'salary_structure',
      targetId: doc.id,
      ipAddress: auth.ctx.ip,
    });

    return NextResponse.json({ success: true, structure: doc });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to save salary structure.' },
      { status: 500 }
    );
  }
}
