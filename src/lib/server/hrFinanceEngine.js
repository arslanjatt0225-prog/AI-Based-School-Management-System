import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { connectMongo } from '@/lib/mongodb/connection';
import {
  getMongoDb,
  getMongoSchoolById,
  enforceMongoTenantOperation,
  cleanDoc,
} from '@/lib/mongodb/repo';
import { getAuthContext } from '@/lib/server/auth';
import { safeString } from '@/lib/mongodb/tenantScope';
import { detectImageMimeFromMagicBytes } from '@/lib/server/logoValidator';
import {
  DEFAULT_EXPENSE_CATEGORIES,
  FACULTY_ATTENDANCE_STATUSES,
  PAYMENT_METHODS,
} from '@/lib/mongodb/models/hrFinanceModels';

export const MAX_RECEIPT_BYTES = 500 * 1024; // 500 KB max receipt image

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

export const DEFAULT_FINANCIAL_SETTINGS = {
  currencyCode: 'PKR',
  currencySymbol: 'Rs.',
  workingDaysOfWeek: [1, 2, 3, 4, 5, 6], // Mon-Sat (Sunday=0 excluded by default)
  holidays: [],
  salaryPolicy: {
    defaultCalculationMode: 'fixed_monthly',
    deductUnapprovedAbsences: false, // Never auto-deduct without explicit school policy
    deductApprovedLeaves: false,
    deductHalfDays: false,
    halfDayDeductionRatio: 0.5,
    lateToAbsentThreshold: 0,
    perDayDivisorMode: 'working_days',
    freePaidLeavesPerMonth: 2,
  },
  permissions: {
    principalCanMarkAttendance: true,
    principalCanViewAttendanceReports: true,
    principalCanViewFinance: false,
    principalCanRecordPayments: false,
    teacherCanViewOwnAttendance: true,
    teacherCanViewOwnSalary: true,
  },
};

export function roundMoney(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return 0;
  return Math.round(n * 100) / 100;
}

export function parseNonNegativeMoney(val, fallback = 0) {
  if (val === '' || val === null || val === undefined) return roundMoney(fallback);
  const n = Number(val);
  if (!Number.isFinite(n) || n < 0) return null;
  return roundMoney(n);
}

export function parseSignedMoney(val, fallback = 0) {
  if (val === '' || val === null || val === undefined) return roundMoney(fallback);
  const n = Number(val);
  if (!Number.isFinite(n)) return null;
  return roundMoney(n);
}

export function isValidIsoDate(str) {
  if (typeof str !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(str)) return false;
  const [y, m, d] = str.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function parseMonthYear(monthRaw, yearRaw) {
  const now = new Date();
  const month = monthRaw !== undefined && monthRaw !== null && monthRaw !== ''
    ? Number(monthRaw)
    : now.getUTCMonth() + 1;
  const year = yearRaw !== undefined && yearRaw !== null && yearRaw !== ''
    ? Number(yearRaw)
    : now.getUTCFullYear();
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return null;
  return { month, year };
}

export function normalizePaymentMethod(raw) {
  const str = String(raw || '').trim();
  const found = PAYMENT_METHODS.find((m) => m.toLowerCase() === str.toLowerCase());
  return found || null;
}

export function normalizeAttendanceStatus(raw) {
  const s = String(raw || '').trim().toLowerCase();
  if (s === 'p' || s === 'present') return 'present';
  if (s === 'a' || s === 'absent') return 'absent';
  if (s === 'l' || s === 'late') return 'late';
  if (s === 'hd' || s === 'half_day' || s === 'half day' || s === 'half-day') return 'half_day';
  if (s === 'lv' || s === 'leave') return 'leave';
  if (s === 'hol' || s === 'holiday') return 'holiday';
  if (FACULTY_ATTENDANCE_STATUSES.includes(s)) return s;
  return null;
}

export function isActiveEmployee(emp) {
  const s = String(emp?.status || 'active').trim().toLowerCase();
  return s === 'active' || s === 'on_leave';
}

export function inferStaffCategory(designation, explicit) {
  if (explicit === 'teaching' || explicit === 'non-teaching') return explicit;
  const d = String(designation || '').toLowerCase();
  if (
    d.includes('teacher') ||
    d.includes('lecturer') ||
    d.includes('instructor') ||
    d.includes('professor') ||
    d.includes('tutor') ||
    d.includes('hod') ||
    d.includes('head of department')
  ) {
    return 'teaching';
  }
  if (
    d.includes('accountant') ||
    d.includes('reception') ||
    d.includes('office') ||
    d.includes('clerk') ||
    d.includes('support') ||
    d.includes('peon') ||
    d.includes('guard') ||
    d.includes('security') ||
    d.includes('driver') ||
    d.includes('clean') ||
    d.includes('librarian') ||
    d.includes('lab') ||
    d.includes('admin') ||
    d.includes('it ')
  ) {
    return 'non-teaching';
  }
  return 'teaching';
}

let indexesPromise = null;

export async function ensureHrFinanceIndexes() {
  if (indexesPromise) return indexesPromise;
  indexesPromise = (async () => {
    try {
      const db = await getMongoDb();
      await Promise.all([
        db.collection('faculty_attendance').createIndex(
          { schoolId: 1, employeeId: 1, date: 1 },
          { unique: true, name: 'uniq_school_emp_date' }
        ),
        db.collection('faculty_attendance').createIndex(
          { schoolId: 1, year: 1, month: 1, employeeId: 1 },
          { name: 'idx_school_ym_emp' }
        ),
        db.collection('salary_structures').createIndex(
          { schoolId: 1, employeeId: 1 },
          { unique: true, name: 'uniq_school_emp_salary_struct' }
        ),
        db.collection('monthly_payroll').createIndex(
          { schoolId: 1, employeeId: 1, month: 1, year: 1 },
          { unique: true, name: 'uniq_school_emp_month_year' }
        ),
        db.collection('monthly_payroll').createIndex(
          { schoolId: 1, year: 1, month: 1, approvalStatus: 1, paymentStatus: 1 },
          { name: 'idx_school_payroll_period' }
        ),
        db.collection('salary_payment_transactions').createIndex(
          { schoolId: 1, payrollId: 1, createdAt: 1 },
          { name: 'idx_school_payroll_tx' }
        ),
        db.collection('salary_payment_transactions').createIndex(
          { schoolId: 1, employeeId: 1, salaryYear: -1, salaryMonth: -1 },
          { name: 'idx_school_emp_tx' }
        ),
        db.collection('expense_categories').createIndex(
          { schoolId: 1, name: 1 },
          { unique: true, name: 'uniq_school_expense_cat' }
        ),
        db.collection('school_expenses').createIndex(
          { schoolId: 1, expenseDate: -1, status: 1 },
          { name: 'idx_school_expense_date' }
        ),
        db.collection('school_expenses').createIndex(
          { schoolId: 1, year: 1, month: 1, categoryId: 1, status: 1 },
          { name: 'idx_school_expense_period' }
        ),
        db.collection('financial_settings').createIndex(
          { schoolId: 1 },
          { unique: true, name: 'uniq_school_fin_settings' }
        ),
      ]);
    } catch {
      indexesPromise = null;
    }
  })();
  return indexesPromise;
}

export async function getOrCreateFinancialSettings(schoolId) {
  await ensureHrFinanceIndexes();
  const db = await getMongoDb();
  const existing = await db.collection('financial_settings').findOne({ schoolId });
  if (existing) {
    const cleaned = cleanDoc(existing);
    return {
      ...DEFAULT_FINANCIAL_SETTINGS,
      ...cleaned,
      salaryPolicy: {
        ...DEFAULT_FINANCIAL_SETTINGS.salaryPolicy,
        ...(cleaned.salaryPolicy || {}),
      },
      permissions: {
        ...DEFAULT_FINANCIAL_SETTINGS.permissions,
        ...(cleaned.permissions || {}),
      },
      workingDaysOfWeek:
        Array.isArray(cleaned.workingDaysOfWeek) && cleaned.workingDaysOfWeek.length > 0
          ? cleaned.workingDaysOfWeek
          : DEFAULT_FINANCIAL_SETTINGS.workingDaysOfWeek,
      holidays: Array.isArray(cleaned.holidays) ? cleaned.holidays : [],
    };
  }
  const now = new Date().toISOString();
  const doc = {
    id: `fset-${schoolId}`,
    schoolId,
    ...DEFAULT_FINANCIAL_SETTINGS,
    createdAt: now,
    updatedAt: now,
  };
  await db.collection('financial_settings').updateOne(
    { schoolId },
    { $setOnInsert: doc },
    { upsert: true }
  );
  return doc;
}

export async function ensureExpenseCategories(schoolId) {
  await ensureHrFinanceIndexes();
  const db = await getMongoDb();
  const col = db.collection('expense_categories');
  const existing = await col.find({ schoolId }).sort({ isDefault: -1, name: 1 }).toArray();
  if (existing.length > 0) {
    return existing.map(cleanDoc);
  }
  const now = new Date().toISOString();
  const docs = DEFAULT_EXPENSE_CATEGORIES.map((cat, idx) => ({
    id: `ecat-${schoolId}-${cat.code.toLowerCase()}-${idx + 1}`,
    schoolId,
    name: cat.name,
    code: cat.code,
    color: cat.color,
    isDefault: true,
    isSalarySystemCategory: Boolean(cat.isSalarySystemCategory),
    isActive: true,
    description: cat.isSalarySystemCategory
      ? 'System category aligned with approved Monthly Payroll (avoid manually re-entering payroll payments here).'
      : '',
    createdAt: now,
    updatedAt: now,
  }));
  try {
    await col.insertMany(docs, { ordered: false });
  } catch {
    // Ignore duplicate key race if two requests seed simultaneously
  }
  const seeded = await col.find({ schoolId }).sort({ isDefault: -1, name: 1 }).toArray();
  return seeded.map(cleanDoc);
}

export async function generateNextEmployeeId(schoolId) {
  const db = await getMongoDb();
  const rows = await db
    .collection('teachers')
    .find({ schoolId }, { projection: { employeeId: 1, employeeCode: 1 } })
    .toArray();
  let maxNum = 0;
  const used = new Set();
  for (const r of rows) {
    const code = String(r.employeeId || r.employeeCode || '').trim().toUpperCase();
    if (code) {
      used.add(code);
      const m = code.match(/^EMP-(\d+)$/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (Number.isFinite(n) && n > maxNum) maxNum = n;
      }
    }
  }
  let candidateNum = maxNum + 1;
  let candidate = `EMP-${String(candidateNum).padStart(4, '0')}`;
  while (used.has(candidate)) {
    candidateNum += 1;
    candidate = `EMP-${String(candidateNum).padStart(4, '0')}`;
  }
  return candidate;
}

/**
 * Find the employee (teachers doc) linked to a signed-in teacher account strictly within schoolId.
 */
export async function findLinkedEmployeeForUser(db, schoolId, ctx) {
  const user = await db.collection('users').findOne(
    { id: ctx.userId, schoolId },
    { projection: { linkedEntityId: 1, email: 1, name: 1 } }
  );
  if (user?.linkedEntityId) {
    const byId = await db.collection('teachers').findOne({
      schoolId,
      id: user.linkedEntityId,
    });
    if (byId) return cleanDoc(byId);
  }
  const email = String(user?.email || ctx.email || '').trim().toLowerCase();
  if (email) {
    const byEmail = await db.collection('teachers').findOne({
      schoolId,
      email,
    });
    if (byEmail) return cleanDoc(byEmail);
  }
  return null;
}

/**
 * Unified, strict RBAC & Tenant Isolation Guard for HR & Finance endpoints.
 * NEVER trusts schoolId from frontend for non-super-admin users.
 *
 * capabilities:
 * - 'staff:read' | 'staff:write'
 * - 'attendance:read' | 'attendance:write' | 'attendance:reports'
 * - 'salary:read' | 'salary:write' | 'payroll:manage' | 'payroll:pay' | 'payroll:reverse'
 * - 'expenses:read' | 'expenses:write' | 'expenses:void'
 * - 'finance:read' | 'settings:read' | 'settings:write'
 */
export async function authorizeHrFinance(request, capability, requestedSchoolId = null, tenantOp = 'read') {
  const ctx = getAuthContext(request);
  if (!ctx?.authenticated) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: 'Authentication required. Please sign in to continue.' },
        { status: 401 }
      ),
    };
  }

  // Parents NEVER have access to faculty attendance, payroll, salaries, or school expenses
  if (ctx.role === 'parent') {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: 'Parents do not have access to faculty, payroll, or school expense records.' },
        { status: 403 }
      ),
    };
  }

  // Determine authoritative schoolId
  let schoolId = '';
  if (ctx.role === 'super-admin') {
    schoolId = safeString(requestedSchoolId || '', 64);
    if (!schoolId) {
      return {
        errorResponse: NextResponse.json(
          { success: false, error: 'Please select a specific school (schoolId) to view isolated HR & financial records.' },
          { status: 400 }
        ),
      };
    }
  } else {
    schoolId = safeString(ctx.schoolId || '', 64);
    if (!schoolId || schoolId === 'platform') {
      return {
        errorResponse: NextResponse.json(
          { success: false, error: 'No school tenant is assigned to your account.' },
          { status: 403 }
        ),
      };
    }
    // Reject cross-school probing explicitly with 403
    if (requestedSchoolId && String(requestedSchoolId).trim() !== '' && String(requestedSchoolId).trim() !== schoolId) {
      return {
        errorResponse: NextResponse.json(
          { success: false, error: 'Cross-school access denied. You can only access your own school records.' },
          { status: 403 }
        ),
      };
    }
  }

  const school = await getMongoSchoolById(schoolId);
  if (!school || school.status === 'deleted') {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: 'School not found.' },
        { status: 404 }
      ),
    };
  }

  const accessCheck = await enforceMongoTenantOperation(schoolId, tenantOp, ctx.role);
  if (!accessCheck.allowed) {
    return {
      errorResponse: NextResponse.json(
        {
          success: false,
          code: accessCheck.code,
          error: accessCheck.error || 'Action restricted by school approval or subscription policy.',
          contactPhone: accessCheck.contactPhone,
          whatsappUrl: accessCheck.whatsappUrl,
        },
        { status: accessCheck.status || 403 }
      ),
    };
  }

  const settings = await getOrCreateFinancialSettings(schoolId);
  const perms = settings.permissions || DEFAULT_FINANCIAL_SETTINGS.permissions;

  let selfOnly = false;
  let linkedEmployee = null;

  if (ctx.role === 'super-admin' || ctx.role === 'school-admin') {
    // Full school-scoped control
  } else if (ctx.role === 'principal') {
    const allowed =
      (capability === 'staff:read') ||
      (capability === 'settings:read') ||
      (capability === 'attendance:read' && perms.principalCanViewAttendanceReports !== false) ||
      (capability === 'attendance:reports' && perms.principalCanViewAttendanceReports !== false) ||
      (capability === 'attendance:write' && perms.principalCanMarkAttendance !== false) ||
      ((capability === 'salary:read' || capability === 'expenses:read' || capability === 'finance:read') &&
        perms.principalCanViewFinance === true) ||
      ((capability === 'payroll:pay' || capability === 'expenses:write') &&
        perms.principalCanRecordPayments === true);

    if (!allowed) {
      return {
        errorResponse: NextResponse.json(
          {
            success: false,
            error: 'Your Principal account does not have permission for this financial or payroll operation.',
          },
          { status: 403 }
        ),
      };
    }
  } else if (ctx.role === 'teacher') {
    const canSelfAtt =
      (capability === 'attendance:read' || capability === 'attendance:reports') &&
      perms.teacherCanViewOwnAttendance !== false;
    const canSelfSal =
      capability === 'salary:read' && perms.teacherCanViewOwnSalary !== false;

    if (!canSelfAtt && !canSelfSal) {
      return {
        errorResponse: NextResponse.json(
          {
            success: false,
            error: 'Teachers can only view their own attendance and salary history when enabled by the school.',
          },
          { status: 403 }
        ),
      };
    }
    selfOnly = true;
    const db = await getMongoDb();
    linkedEmployee = await findLinkedEmployeeForUser(db, schoolId, ctx);
  } else {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: 'Unauthorized role.' },
        { status: 403 }
      ),
    };
  }

  return { ctx, schoolId, school, settings, selfOnly, linkedEmployee };
}

/**
 * Validate optional receipt/bill image data URL (PNG/JPG/JPEG/WebP, strict magic bytes, <= 500 KB).
 */
export function validateReceiptImageInput(rawValue) {
  const val = String(rawValue ?? '').trim();
  if (!val) return { valid: true, cleared: true, dataUrl: '', meta: null };

  const match = val.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!match) {
    return {
      valid: false,
      code: 'INVALID_RECEIPT_TYPE',
      error: 'Receipt image must be a valid PNG, JPG, JPEG, or WebP file.',
    };
  }
  const base64Body = match[2].replace(/\s+/g, '');
  if (base64Body.length > Math.ceil((MAX_RECEIPT_BYTES * 4) / 3) + 16) {
    return {
      valid: false,
      code: 'RECEIPT_TOO_LARGE',
      error: 'Receipt image exceeds the maximum allowed size of 500 KB.',
    };
  }
  const buffer = Buffer.from(base64Body, 'base64');
  if (buffer.length === 0 || buffer.length > MAX_RECEIPT_BYTES) {
    return {
      valid: false,
      code: 'RECEIPT_TOO_LARGE',
      error: `Receipt image size (${Math.round(buffer.length / 1024)} KB) exceeds the 500 KB limit.`,
    };
  }
  const detectedMime = detectImageMimeFromMagicBytes(buffer);
  if (!detectedMime || !['image/png', 'image/jpeg', 'image/webp'].includes(detectedMime)) {
    return {
      valid: false,
      code: 'INVALID_RECEIPT_MAGIC',
      error: 'File contents do not match a valid PNG, JPG, or WebP image.',
    };
  }
  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  return {
    valid: true,
    dataUrl: `data:${detectedMime};base64,${buffer.toString('base64')}`,
    meta: {
      mimeType: detectedMime,
      sizeBytes: buffer.length,
      sha256,
      uploadedAt: new Date().toISOString(),
    },
  };
}

/**
 * Compute working days in a month/year excluding non-working weekdays (e.g. Sunday) and configured school holidays.
 */
export function getWorkingDaysInfo(year, month, settings, markedHolidayDates = new Set()) {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const workingSet = new Set(
    Array.isArray(settings?.workingDaysOfWeek) && settings.workingDaysOfWeek.length > 0
      ? settings.workingDaysOfWeek.map(Number)
      : [1, 2, 3, 4, 5, 6]
  );
  const configuredHolidaySet = new Set(
    (settings?.holidays || [])
      .map((h) => String(h?.date || '').trim())
      .filter((d) => isValidIsoDate(d))
  );

  let workingDays = 0;
  let weekendDays = 0;
  let holidayDays = 0;

  const ymPrefix = `${year}-${String(month).padStart(2, '0')}-`;

  for (let day = 1; day <= daysInMonth; day++) {
    const iso = `${ymPrefix}${String(day).padStart(2, '0')}`;
    const dow = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
    if (!workingSet.has(dow)) {
      weekendDays += 1;
      continue;
    }
    if (configuredHolidaySet.has(iso) || markedHolidayDates.has(iso)) {
      holidayDays += 1;
      continue;
    }
    workingDays += 1;
  }

  return {
    daysInMonth,
    workingDays,
    weekendDays,
    holidayDays,
    workingDaysOfWeek: Array.from(workingSet).sort(),
  };
}

/**
 * Compute attendance summary for a single employee in a given month/year.
 */
export function computeEmployeeAttendanceSummary(records, year, month, settings) {
  const markedHolidayDates = new Set();
  let presentDays = 0;
  let absentDays = 0;
  let lateDays = 0;
  let halfDays = 0;
  let approvedLeaveDays = 0;
  let unapprovedLeaveDays = 0;
  let holidayRecords = 0;

  for (const r of records) {
    const st = String(r.status || '').toLowerCase();
    if (st === 'present') presentDays += 1;
    else if (st === 'absent') absentDays += 1;
    else if (st === 'late') lateDays += 1;
    else if (st === 'half_day') halfDays += 1;
    else if (st === 'leave') {
      if (r.isApprovedLeave !== false) approvedLeaveDays += 1;
      else unapprovedLeaveDays += 1;
    } else if (st === 'holiday') {
      holidayRecords += 1;
      if (isValidIsoDate(r.date)) markedHolidayDates.add(r.date);
    }
  }

  const info = getWorkingDaysInfo(year, month, settings, markedHolidayDates);
  const totalWorkingDays = info.workingDays;
  const effectivePresent = presentDays + lateDays + halfDays * 0.5;
  const markedWorkingDays =
    presentDays + lateDays + halfDays + absentDays + approvedLeaveDays + unapprovedLeaveDays;
  const denom = totalWorkingDays > 0 ? totalWorkingDays : markedWorkingDays;
  const attendancePercentage =
    denom > 0 ? Math.min(100, Math.round((effectivePresent / denom) * 1000) / 10) : 0;

  return {
    daysInMonth: info.daysInMonth,
    totalWorkingDays,
    weekendDays: info.weekendDays,
    holidayDays: info.holidayDays,
    holidayRecords,
    presentDays,
    absentDays,
    lateDays,
    halfDays,
    approvedLeaveDays,
    unapprovedLeaveDays,
    unapprovedAbsences: absentDays + unapprovedLeaveDays,
    markedDays: markedWorkingDays,
    attendancePercentage,
  };
}

/**
 * Authoritative backend payroll calculation respecting school salary policy.
 * Never auto-deducts absences unless deductUnapprovedAbsences is explicitly enabled.
 */
export function computePayrollAmounts({
  salaryType = 'fixed_monthly',
  basicSalary = 0,
  allowances = 0,
  bonuses = 0,
  overtime = 0,
  deductions = 0,
  advanceAdjustment = 0,
  otherAdjustment = 0,
  attendanceSummary = {},
  salaryPolicy = {},
  overrideAttendanceDeduction = null,
}) {
  const policy = {
    ...DEFAULT_FINANCIAL_SETTINGS.salaryPolicy,
    ...(salaryPolicy || {}),
  };

  const basic = roundMoney(Math.max(0, Number(basicSalary) || 0));
  const allow = roundMoney(Math.max(0, Number(allowances) || 0));
  const bonus = roundMoney(Math.max(0, Number(bonuses) || 0));
  const ot = roundMoney(Math.max(0, Number(overtime) || 0));
  const manualDed = roundMoney(Math.max(0, Number(deductions) || 0));
  const advAdj = roundMoney(Math.max(0, Number(advanceAdjustment) || 0));
  const otherAdj = roundMoney(Number(otherAdjustment) || 0);

  const workingDays = Math.max(1, Number(attendanceSummary.totalWorkingDays) || 26);
  const calendarDays = Math.max(28, Number(attendanceSummary.daysInMonth) || 30);
  const divisor =
    policy.perDayDivisorMode === 'fixed_30'
      ? 30
      : policy.perDayDivisorMode === 'calendar_days'
        ? calendarDays
        : workingDays;
  const perDayRate = basic / divisor;

  let attendanceDeduction = 0;

  if (overrideAttendanceDeduction !== null && overrideAttendanceDeduction !== undefined) {
    attendanceDeduction = roundMoney(Math.max(0, Number(overrideAttendanceDeduction) || 0));
  } else if (salaryType === 'per_day') {
    const present = Number(attendanceSummary.presentDays) || 0;
    const late = Number(attendanceSummary.lateDays) || 0;
    const half = Number(attendanceSummary.halfDays) || 0;
    const approvedLeave = Number(attendanceSummary.approvedLeaveDays) || 0;
    const paidLeaveCredit = policy.deductApprovedLeaves
      ? 0
      : Math.min(approvedLeave, Number(policy.freePaidLeavesPerMonth ?? approvedLeave));
    const halfCredit = policy.deductHalfDays
      ? half * (1 - Number(policy.halfDayDeductionRatio ?? 0.5))
      : half;
    const payableDays = Math.min(divisor, present + late + halfCredit + paidLeaveCredit);
    const earnedBasic = perDayRate * payableDays;
    attendanceDeduction = roundMoney(Math.max(0, basic - earnedBasic));
  } else {
    // fixed_monthly: ONLY deduct when explicitly enabled in school salary policy
    let deductibleDays = 0;
    const unapproved =
      (Number(attendanceSummary.absentDays) || 0) +
      (Number(attendanceSummary.unapprovedLeaveDays) || 0);

    if (policy.deductUnapprovedAbsences && unapproved > 0) {
      deductibleDays += unapproved;
    }
    if (policy.deductApprovedLeaves) {
      const approved = Number(attendanceSummary.approvedLeaveDays) || 0;
      const freeLeaves = Math.max(0, Number(policy.freePaidLeavesPerMonth) || 0);
      if (approved > freeLeaves) {
        deductibleDays += approved - freeLeaves;
      }
    }
    if (policy.deductHalfDays) {
      const half = Number(attendanceSummary.halfDays) || 0;
      const ratio = Math.min(1, Math.max(0, Number(policy.halfDayDeductionRatio ?? 0.5)));
      deductibleDays += half * ratio;
    }
    const lateThresh = Math.max(0, Number(policy.lateToAbsentThreshold) || 0);
    if (lateThresh > 0) {
      const late = Number(attendanceSummary.lateDays) || 0;
      deductibleDays += Math.floor(late / lateThresh);
    }
    attendanceDeduction = roundMoney(Math.min(basic, deductibleDays * perDayRate));
  }

  const grossSalary = roundMoney(basic + allow + bonus + ot);
  const totalDeductions = roundMoney(manualDed + attendanceDeduction + advAdj);
  const netPayableSalary = roundMoney(Math.max(0, grossSalary - totalDeductions + otherAdj));

  return {
    basicSalary: basic,
    allowances: allow,
    bonuses: bonus,
    overtime: ot,
    attendanceDeduction,
    deductions: manualDed,
    advanceAdjustment: advAdj,
    otherAdjustment: otherAdj,
    grossSalary,
    totalDeductions,
    netPayableSalary,
    perDayRate: roundMoney(perDayRate),
    divisor,
  };
}

export function derivePaymentStatus(netPayable, amountPaid) {
  const payable = roundMoney(Math.max(0, netPayable));
  const paid = roundMoney(Math.max(0, amountPaid));
  const remainingBalance = roundMoney(Math.max(0, payable - paid));
  if (paid <= 0) {
    return { paymentStatus: payable === 0 ? 'paid' : 'unpaid', remainingBalance };
  }
  if (remainingBalance <= 0.009) {
    return { paymentStatus: 'paid', remainingBalance: 0 };
  }
  return { paymentStatus: 'partially_paid', remainingBalance };
}

/**
 * Execute a multi-document financial write atomically inside a MongoDB transaction.
 */
export async function runInMongoTransaction(workFn) {
  const conn = await connectMongo();
  const client = conn.connection.getClient();
  const db = conn.connection.db;
  const session = client.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await workFn(db, session);
    });
    return result;
  } catch (err) {
    const msg = String(err?.message || '');
    // Only fall back when connected to a standalone non-replica-set local mongod
    if (msg.includes('Transaction numbers are only allowed on a replica set member')) {
      return await workFn(db, undefined);
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

/**
 * Compute authoritative school financial summary with ZERO double-counting.
 * - Salary Expense (Recognized) = sum of netPayableSalary for APPROVED monthly_payroll records.
 * - Salary Payments Made = sum of net recorded salary_payment_transactions (payments - reversals) for those payrolls.
 * - Outstanding Salary Liability = Total Approved Salary Payable - Total Recorded Salary Payments.
 * - Other School Expenses = sum of ACTIVE school_expenses (excluding isSalaryCategory to prevent double counting;
 *   any legacy/manual Faculty Salaries rows are reported separately in `manualSalaryExpensesExcluded`).
 * - Total Recognized Expenses = Salary Expense (Recognized) + Other School Expenses.
 * - Total Recorded Income = actual saved fee payment transactions from `payments` (or paid `fee_challans` if no payments doc exists).
 */
export async function computeSchoolFinancialSummary(schoolId, { month, year, fromDate, toDate } = {}) {
  const db = await getMongoDb();
  const now = new Date();
  const targetYear = year || now.getUTCFullYear();
  const targetMonth = month || now.getUTCMonth() + 1;
  const todayIso = now.toISOString().slice(0, 10);

  const hasRange = isValidIsoDate(fromDate) && isValidIsoDate(toDate) && fromDate <= toDate;

  const [
    yearPayrollsRaw,
    allActiveExpensesYearRaw,
    categories,
    feePaymentsRaw,
    feeChallansRaw,
    txYearRaw,
  ] = await Promise.all([
    db.collection('monthly_payroll').find({ schoolId, year: targetYear }).toArray(),
    db.collection('school_expenses').find({ schoolId, year: targetYear, status: 'active' }).toArray(),
    ensureExpenseCategories(schoolId),
    db.collection('payments').find({ schoolId }).toArray(),
    db.collection('fee_challans').find({ schoolId }).toArray(),
    db.collection('salary_payment_transactions').find({ schoolId, salaryYear: targetYear }).toArray(),
  ]);

  const catColorMap = new Map(categories.map((c) => [c.id, c.color || '#4F46E5']));
  const salaryCatIds = new Set(categories.filter((c) => c.isSalarySystemCategory).map((c) => c.id));

  // If custom date range crosses years, query expenses & payrolls for that range directly
  let rangeExpenses = allActiveExpensesYearRaw;
  if (hasRange) {
    rangeExpenses = await db
      .collection('school_expenses')
      .find({ schoolId, status: 'active', expenseDate: { $gte: fromDate, $lte: toDate } })
      .toArray();
  }

  // Monthly payroll metrics for selected month/year
  const monthPayrolls = yearPayrollsRaw.filter((p) => Number(p.month) === Number(targetMonth));
  const approvedMonthPayrolls = monthPayrolls.filter((p) => p.approvalStatus === 'approved');
  const draftMonthPayrolls = monthPayrolls.filter((p) => p.approvalStatus !== 'approved');

  const monthlySalaryPayable = roundMoney(
    approvedMonthPayrolls.reduce((s, p) => s + (Number(p.netPayableSalary) || 0), 0)
  );
  const monthlyDraftSalary = roundMoney(
    draftMonthPayrolls.reduce((s, p) => s + (Number(p.netPayableSalary) || 0), 0)
  );

  // Authoritative sum from salary_payment_transactions for approved month payrolls
  const approvedMonthIds = new Set(approvedMonthPayrolls.map((p) => p.id));
  const monthlySalaryPaid = roundMoney(
    txYearRaw
      .filter((t) => approvedMonthIds.has(t.payrollId))
      .reduce((s, t) => s + (Number(t.amount) || 0), 0)
  );
  const monthlySalaryOutstanding = roundMoney(Math.max(0, monthlySalaryPayable - monthlySalaryPaid));

  // Yearly payroll metrics
  const approvedYearPayrolls = yearPayrollsRaw.filter((p) => p.approvalStatus === 'approved');
  const approvedYearIds = new Set(approvedYearPayrolls.map((p) => p.id));
  const yearlySalaryPayable = roundMoney(
    approvedYearPayrolls.reduce((s, p) => s + (Number(p.netPayableSalary) || 0), 0)
  );
  const yearlySalaryPaid = roundMoney(
    txYearRaw
      .filter((t) => approvedYearIds.has(t.payrollId))
      .reduce((s, t) => s + (Number(t.amount) || 0), 0)
  );
  const yearlySalaryOutstanding = roundMoney(Math.max(0, yearlySalaryPayable - yearlySalaryPaid));

  // Separate non-salary expenses from any manual salary-category entry (ZERO double counting)
  const isManualSalaryExpense = (e) =>
    Boolean(e.isSalaryCategory) || salaryCatIds.has(e.categoryId);

  const todayExpenses = roundMoney(
    allActiveExpensesYearRaw
      .filter((e) => e.expenseDate === todayIso && !isManualSalaryExpense(e))
      .reduce((s, e) => s + (Number(e.amount) || 0), 0)
  );

  const monthExpensesDocs = hasRange
    ? rangeExpenses
    : allActiveExpensesYearRaw.filter((e) => Number(e.month) === Number(targetMonth));

  const monthlyOtherExpenses = roundMoney(
    monthExpensesDocs
      .filter((e) => !isManualSalaryExpense(e))
      .reduce((s, e) => s + (Number(e.amount) || 0), 0)
  );
  const monthlyManualSalaryExcluded = roundMoney(
    monthExpensesDocs
      .filter((e) => isManualSalaryExpense(e))
      .reduce((s, e) => s + (Number(e.amount) || 0), 0)
  );

  const yearlyOtherExpenses = roundMoney(
    allActiveExpensesYearRaw
      .filter((e) => !isManualSalaryExpense(e))
      .reduce((s, e) => s + (Number(e.amount) || 0), 0)
  );
  const yearlyManualSalaryExcluded = roundMoney(
    allActiveExpensesYearRaw
      .filter((e) => isManualSalaryExpense(e))
      .reduce((s, e) => s + (Number(e.amount) || 0), 0)
  );

  // Category-wise breakdown (for selected month/range, including recognized payroll as Faculty Salaries ONCE)
  const catTotals = new Map();
  if (monthlySalaryPayable > 0 && !hasRange) {
    catTotals.set('__payroll__', {
      categoryId: '__payroll__',
      categoryName: 'Faculty Salaries (Approved Payroll)',
      color: '#4F46E5',
      amount: monthlySalaryPayable,
      count: approvedMonthPayrolls.length,
      source: 'approved_payroll',
    });
  }
  for (const e of monthExpensesDocs) {
    if (isManualSalaryExpense(e)) continue;
    const key = e.categoryId || e.categoryName;
    const prev = catTotals.get(key) || {
      categoryId: e.categoryId,
      categoryName: e.categoryName || 'Other Expenses',
      color: catColorMap.get(e.categoryId) || '#64748B',
      amount: 0,
      count: 0,
      source: 'school_expense',
    };
    prev.amount = roundMoney(prev.amount + (Number(e.amount) || 0));
    prev.count += 1;
    catTotals.set(key, prev);
  }
  const categoryBreakdown = Array.from(catTotals.values()).sort((a, b) => b.amount - a.amount);

  // Yearly category breakdown (includes yearly approved payroll ONCE)
  const yearlyCatTotals = new Map();
  if (yearlySalaryPayable > 0) {
    yearlyCatTotals.set('__payroll__', {
      categoryId: '__payroll__',
      categoryName: 'Faculty Salaries (Approved Payroll)',
      color: '#4F46E5',
      amount: yearlySalaryPayable,
      count: approvedYearPayrolls.length,
      source: 'approved_payroll',
    });
  }
  for (const e of allActiveExpensesYearRaw) {
    if (isManualSalaryExpense(e)) continue;
    const key = e.categoryId || e.categoryName;
    const prev = yearlyCatTotals.get(key) || {
      categoryId: e.categoryId,
      categoryName: e.categoryName || 'Other Expenses',
      color: catColorMap.get(e.categoryId) || '#64748B',
      amount: 0,
      count: 0,
      source: 'school_expense',
    };
    prev.amount = roundMoney(prev.amount + (Number(e.amount) || 0));
    prev.count += 1;
    yearlyCatTotals.set(key, prev);
  }
  const yearlyCategoryBreakdown = Array.from(yearlyCatTotals.values()).sort((a, b) => b.amount - a.amount);

  // Payment method breakdown (cash outflows: other expenses + actual salary payments made)
  const methodMap = new Map();
  const addMethod = (method, amount, kind) => {
    const label = normalizePaymentMethod(method) || 'Other';
    const prev = methodMap.get(label) || { method: label, expenseAmount: 0, salaryPaidAmount: 0, total: 0 };
    if (kind === 'salary') prev.salaryPaidAmount = roundMoney(prev.salaryPaidAmount + amount);
    else prev.expenseAmount = roundMoney(prev.expenseAmount + amount);
    prev.total = roundMoney(prev.expenseAmount + prev.salaryPaidAmount);
    methodMap.set(label, prev);
  };
  for (const e of monthExpensesDocs) {
    if (!isManualSalaryExpense(e)) addMethod(e.paymentMethod, Number(e.amount) || 0, 'expense');
  }
  for (const t of txYearRaw) {
    if (hasRange) {
      if (t.paymentDate >= fromDate && t.paymentDate <= toDate) {
        addMethod(t.paymentMethod, Number(t.amount) || 0, 'salary');
      }
    } else if (approvedMonthIds.has(t.payrollId)) {
      addMethod(t.paymentMethod, Number(t.amount) || 0, 'salary');
    }
  }
  const paymentMethodBreakdown = Array.from(methodMap.values()).sort((a, b) => b.total - a.total);

  // Fee income (actual saved MongoDB records only — NEVER invented)
  const monthPrefix = `${targetYear}-${String(targetMonth).padStart(2, '0')}`;
  const yearPrefix = `${targetYear}-`;

  let monthlyRecordedIncome = 0;
  let yearlyRecordedIncome = 0;
  let hasIncomeRecords = false;

  if (feePaymentsRaw.length > 0) {
    hasIncomeRecords = true;
    for (const p of feePaymentsRaw) {
      const dt = String(p.paidAt || p.paymentDate || p.createdAt || '').slice(0, 10);
      const amt = Number(p.amount) || 0;
      if (dt.startsWith(yearPrefix)) yearlyRecordedIncome += amt;
      if (hasRange ? dt >= fromDate && dt <= toDate : dt.startsWith(monthPrefix)) {
        monthlyRecordedIncome += amt;
      }
    }
  } else if (feeChallansRaw.some((c) => Number(c.paidAmount) > 0)) {
    hasIncomeRecords = true;
    for (const c of feeChallansRaw) {
      const amt = Number(c.paidAmount) || 0;
      if (amt <= 0) continue;
      const dt = String(c.paidDate || c.updatedAt || '').slice(0, 10);
      if (dt.startsWith(yearPrefix)) yearlyRecordedIncome += amt;
      if (hasRange ? dt >= fromDate && dt <= toDate : dt.startsWith(monthPrefix)) {
        monthlyRecordedIncome += amt;
      }
    }
  }
  monthlyRecordedIncome = roundMoney(monthlyRecordedIncome);
  yearlyRecordedIncome = roundMoney(yearlyRecordedIncome);

  // 12-month trend for the selected year
  const monthlyTrend = [];
  for (let m = 1; m <= 12; m++) {
    const mApproved = approvedYearPayrolls.filter((p) => Number(p.month) === m);
    const mApprovedIds = new Set(mApproved.map((p) => p.id));
    const salExpense = roundMoney(mApproved.reduce((s, p) => s + (Number(p.netPayableSalary) || 0), 0));
    const salPaid = roundMoney(
      txYearRaw.filter((t) => mApprovedIds.has(t.payrollId)).reduce((s, t) => s + (Number(t.amount) || 0), 0)
    );
    const salOut = roundMoney(Math.max(0, salExpense - salPaid));
    const otherExp = roundMoney(
      allActiveExpensesYearRaw
        .filter((e) => Number(e.month) === m && !isManualSalaryExpense(e))
        .reduce((s, e) => s + (Number(e.amount) || 0), 0)
    );
    const pref = `${targetYear}-${String(m).padStart(2, '0')}`;
    let inc = 0;
    if (feePaymentsRaw.length > 0) {
      inc = feePaymentsRaw
        .filter((p) => String(p.paidAt || p.paymentDate || p.createdAt || '').startsWith(pref))
        .reduce((s, p) => s + (Number(p.amount) || 0), 0);
    } else {
      inc = feeChallansRaw
        .filter((c) => Number(c.paidAmount) > 0 && String(c.paidDate || c.updatedAt || '').startsWith(pref))
        .reduce((s, c) => s + (Number(c.paidAmount) || 0), 0);
    }
    monthlyTrend.push({
      month: m,
      label: MONTH_NAMES[m - 1].slice(0, 3),
      fullLabel: `${MONTH_NAMES[m - 1]} ${targetYear}`,
      salaryExpense: salExpense,
      salaryPaid: salPaid,
      salaryOutstanding: salOut,
      otherExpenses: otherExp,
      totalRecognizedExpenses: roundMoney(salExpense + otherExp),
      totalPaymentsMade: roundMoney(salPaid + otherExp),
      recordedIncome: roundMoney(inc),
    });
  }

  // Status counts for selected month payroll
  const salaryStatusCounts = {
    totalEmployees: monthPayrolls.length,
    approvedCount: approvedMonthPayrolls.length,
    draftCount: draftMonthPayrolls.length,
    paidCount: approvedMonthPayrolls.filter((p) => p.paymentStatus === 'paid').length,
    partiallyPaidCount: approvedMonthPayrolls.filter((p) => p.paymentStatus === 'partially_paid').length,
    unpaidCount: approvedMonthPayrolls.filter((p) => p.paymentStatus === 'unpaid').length,
  };

  const totalMonthlyRecognizedExpenses = roundMoney(monthlySalaryPayable + monthlyOtherExpenses);
  const totalMonthlyPaymentsMade = roundMoney(monthlySalaryPaid + monthlyOtherExpenses);
  const totalYearlyRecognizedExpenses = roundMoney(yearlySalaryPayable + yearlyOtherExpenses);
  const totalYearlyPaymentsMade = roundMoney(yearlySalaryPaid + yearlyOtherExpenses);

  return {
    period: {
      month: targetMonth,
      monthName: MONTH_NAMES[targetMonth - 1],
      year: targetYear,
      fromDate: hasRange ? fromDate : null,
      toDate: hasRange ? toDate : null,
      todayIso,
    },
    monthly: {
      salaryExpenseRecognized: monthlySalaryPayable,
      salaryDraftPendingApproval: monthlyDraftSalary,
      salaryPaymentsMade: monthlySalaryPaid,
      salaryOutstandingLiability: monthlySalaryOutstanding,
      otherSchoolExpenses: monthlyOtherExpenses,
      manualSalaryExpensesExcluded: monthlyManualSalaryExcluded,
      totalRecognizedExpenses: totalMonthlyRecognizedExpenses,
      totalPaymentsMade: totalMonthlyPaymentsMade,
      todayExpenses,
      recordedIncome: monthlyRecordedIncome,
      netFinancialResult: hasIncomeRecords
        ? roundMoney(monthlyRecordedIncome - totalMonthlyRecognizedExpenses)
        : null,
      hasIncomeRecords,
    },
    yearly: {
      salaryExpenseRecognized: yearlySalaryPayable,
      salaryPaymentsMade: yearlySalaryPaid,
      salaryOutstandingLiability: yearlySalaryOutstanding,
      otherSchoolExpenses: yearlyOtherExpenses,
      manualSalaryExpensesExcluded: yearlyManualSalaryExcluded,
      totalRecognizedExpenses: totalYearlyRecognizedExpenses,
      totalPaymentsMade: totalYearlyPaymentsMade,
      recordedIncome: yearlyRecordedIncome,
      netFinancialResult: hasIncomeRecords
        ? roundMoney(yearlyRecordedIncome - totalYearlyRecognizedExpenses)
        : null,
      hasIncomeRecords,
    },
    salaryStatusCounts,
    categoryBreakdown,
    yearlyCategoryBreakdown,
    paymentMethodBreakdown,
    monthlyTrend,
    accountingNote:
      'Salary expenses are recognized ONCE when monthly payroll is approved. Individual salary payment transactions reduce Outstanding Salary Liabilities and are never double-counted as expenses.',
  };
}
