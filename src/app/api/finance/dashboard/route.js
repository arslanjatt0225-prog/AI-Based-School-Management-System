import { NextResponse } from 'next/server';
import { getMongoDb, cleanDoc } from '@/lib/mongodb/repo';
import {
  authorizeHrFinance,
  parseMonthYear,
  computeSchoolFinancialSummary,
} from '@/lib/server/hrFinanceEngine';

export const dynamic = 'force-dynamic';

/**
 * GET /api/finance/dashboard?month=&year=&from=&to=&schoolId=
 * Authoritative school-specific Financial Dashboard metrics & chart datasets.
 * Zero double counting: approved payroll = recognized salary expense;
 * salary payment transactions reduce outstanding liability only.
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const auth = await authorizeHrFinance(request, 'finance:read', searchParams.get('schoolId'), 'read');
    if (auth.errorResponse) return auth.errorResponse;

    const ym = parseMonthYear(searchParams.get('month'), searchParams.get('year'));
    if (!ym) {
      return NextResponse.json({ success: false, error: 'Invalid month or year.' }, { status: 400 });
    }

    const fromDate = String(searchParams.get('from') || '').trim();
    const toDate = String(searchParams.get('to') || '').trim();

    const db = await getMongoDb();
    const [summary, recentExpenses, recentSalaryTx] = await Promise.all([
      computeSchoolFinancialSummary(auth.schoolId, {
        month: ym.month,
        year: ym.year,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      }),
      db
        .collection('school_expenses')
        .find({ schoolId: auth.schoolId, status: 'active' })
        .sort({ expenseDate: -1, createdAt: -1 })
        .limit(8)
        .toArray(),
      db
        .collection('salary_payment_transactions')
        .find({ schoolId: auth.schoolId })
        .sort({ paymentDate: -1, createdAt: -1 })
        .limit(8)
        .toArray(),
    ]);

    return NextResponse.json(
      {
        success: true,
        school: {
          id: auth.school.id,
          name: auth.school.name,
          campusName: auth.school.campusName || '',
          logoUrl: auth.school.logoUrl || '',
        },
        currencySymbol: auth.settings.currencySymbol || 'Rs.',
        currencyCode: auth.settings.currencyCode || 'PKR',
        ...summary,
        recentExpenses: recentExpenses.map(cleanDoc),
        recentSalaryTransactions: recentSalaryTx.map(cleanDoc),
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to compute financial dashboard.' },
      { status: 500 }
    );
  }
}
