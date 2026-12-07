import { NextResponse } from 'next/server';
import { getMongoDb, appendMongoAuditLog } from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import {
  authorizeHrFinance,
  DEFAULT_FINANCIAL_SETTINGS,
  isValidIsoDate,
} from '@/lib/server/hrFinanceEngine';

export const dynamic = 'force-dynamic';

/**
 * GET /api/hr/settings?schoolId=<optional for super-admin>
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const auth = await authorizeHrFinance(request, 'settings:read', searchParams.get('schoolId'), 'read');
    if (auth.errorResponse) return auth.errorResponse;

    return NextResponse.json(
      {
        success: true,
        schoolId: auth.schoolId,
        schoolName: auth.school.name,
        settings: auth.settings,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load financial settings.' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/hr/settings
 * Updates school-specific working days, holiday calendar, salary calculation policy, and role permissions.
 */
export async function PATCH(request) {
  try {
    const body = sanitizePayload(await request.json().catch(() => null)) || {};
    const auth = await authorizeHrFinance(request, 'settings:write', body.schoolId, 'update_settings');
    if (auth.errorResponse) return auth.errorResponse;

    const current = auth.settings;
    const next = {
      ...current,
      schoolId: auth.schoolId,
    };

    if (body.currencyCode !== undefined) {
      const code = safeString(String(body.currencyCode || 'PKR'), 10).toUpperCase();
      if (code) next.currencyCode = code;
    }
    if (body.currencySymbol !== undefined) {
      const sym = safeString(String(body.currencySymbol || 'Rs.'), 10);
      if (sym) next.currencySymbol = sym;
    }

    if (Array.isArray(body.workingDaysOfWeek)) {
      const validDays = Array.from(
        new Set(
          body.workingDaysOfWeek
            .map((d) => Number(d))
            .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6)
        )
      ).sort();
      if (validDays.length === 0) {
        return NextResponse.json(
          { success: false, error: 'At least one working day per week must be selected.' },
          { status: 400 }
        );
      }
      next.workingDaysOfWeek = validDays;
    }

    if (Array.isArray(body.holidays)) {
      const seen = new Set();
      const cleanedHolidays = [];
      for (const h of body.holidays) {
        const dt = String(h?.date || '').trim();
        if (!isValidIsoDate(dt) || seen.has(dt)) continue;
        seen.add(dt);
        cleanedHolidays.push({
          date: dt,
          title: safeString(String(h?.title || 'School Holiday'), 120) || 'School Holiday',
        });
      }
      cleanedHolidays.sort((a, b) => a.date.localeCompare(b.date));
      next.holidays = cleanedHolidays;
    }

    if (body.salaryPolicy && typeof body.salaryPolicy === 'object') {
      const sp = body.salaryPolicy;
      const prevSp = current.salaryPolicy || DEFAULT_FINANCIAL_SETTINGS.salaryPolicy;
      const mode =
        sp.defaultCalculationMode === 'per_day' || sp.defaultCalculationMode === 'fixed_monthly'
          ? sp.defaultCalculationMode
          : prevSp.defaultCalculationMode;
      const divisorMode =
        ['working_days', 'calendar_days', 'fixed_30'].includes(sp.perDayDivisorMode)
          ? sp.perDayDivisorMode
          : prevSp.perDayDivisorMode;
      const halfRatio =
        sp.halfDayDeductionRatio !== undefined
          ? Math.min(1, Math.max(0, Number(sp.halfDayDeductionRatio) || 0))
          : prevSp.halfDayDeductionRatio;
      const lateThresh =
        sp.lateToAbsentThreshold !== undefined
          ? Math.min(31, Math.max(0, Math.floor(Number(sp.lateToAbsentThreshold) || 0)))
          : prevSp.lateToAbsentThreshold;
      const freeLeaves =
        sp.freePaidLeavesPerMonth !== undefined
          ? Math.min(31, Math.max(0, Math.floor(Number(sp.freePaidLeavesPerMonth) || 0)))
          : prevSp.freePaidLeavesPerMonth;

      next.salaryPolicy = {
        defaultCalculationMode: mode,
        deductUnapprovedAbsences:
          sp.deductUnapprovedAbsences !== undefined
            ? Boolean(sp.deductUnapprovedAbsences)
            : Boolean(prevSp.deductUnapprovedAbsences),
        deductApprovedLeaves:
          sp.deductApprovedLeaves !== undefined
            ? Boolean(sp.deductApprovedLeaves)
            : Boolean(prevSp.deductApprovedLeaves),
        deductHalfDays:
          sp.deductHalfDays !== undefined ? Boolean(sp.deductHalfDays) : Boolean(prevSp.deductHalfDays),
        halfDayDeductionRatio: Math.round(halfRatio * 100) / 100,
        lateToAbsentThreshold: lateThresh,
        perDayDivisorMode: divisorMode,
        freePaidLeavesPerMonth: freeLeaves,
      };
    }

    if (body.permissions && typeof body.permissions === 'object') {
      const pm = body.permissions;
      const prevPm = current.permissions || DEFAULT_FINANCIAL_SETTINGS.permissions;
      next.permissions = {
        principalCanMarkAttendance:
          pm.principalCanMarkAttendance !== undefined
            ? Boolean(pm.principalCanMarkAttendance)
            : prevPm.principalCanMarkAttendance,
        principalCanViewAttendanceReports:
          pm.principalCanViewAttendanceReports !== undefined
            ? Boolean(pm.principalCanViewAttendanceReports)
            : prevPm.principalCanViewAttendanceReports,
        principalCanViewFinance:
          pm.principalCanViewFinance !== undefined
            ? Boolean(pm.principalCanViewFinance)
            : prevPm.principalCanViewFinance,
        principalCanRecordPayments:
          pm.principalCanRecordPayments !== undefined
            ? Boolean(pm.principalCanRecordPayments)
            : prevPm.principalCanRecordPayments,
        teacherCanViewOwnAttendance:
          pm.teacherCanViewOwnAttendance !== undefined
            ? Boolean(pm.teacherCanViewOwnAttendance)
            : prevPm.teacherCanViewOwnAttendance,
        teacherCanViewOwnSalary:
          pm.teacherCanViewOwnSalary !== undefined
            ? Boolean(pm.teacherCanViewOwnSalary)
            : prevPm.teacherCanViewOwnSalary,
      };
    }

    next.updatedBy = auth.ctx.userName || auth.ctx.email || '';
    next.updatedAt = new Date().toISOString();

    const db = await getMongoDb();
    await db.collection('financial_settings').updateOne(
      { schoolId: auth.schoolId },
      { $set: next },
      { upsert: true }
    );

    await appendMongoAuditLog({
      schoolId: auth.schoolId,
      schoolName: auth.school.name,
      actorId: auth.ctx.userId,
      actorName: auth.ctx.userName,
      actorRole: auth.ctx.role,
      action: 'Updated school attendance, holiday, salary, and finance permission policies',
      module: 'HR & Finance',
      targetType: 'financial_settings',
      targetId: next.id,
      ipAddress: auth.ctx.ip,
    });

    return NextResponse.json(
      { success: true, settings: next },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update financial settings.' },
      { status: 500 }
    );
  }
}
