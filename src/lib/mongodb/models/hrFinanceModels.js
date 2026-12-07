import mongoose from 'mongoose';
import { baseSchemaOptions, TENANT_SCHOOL_ID_FIELD } from './schemaOptions.js';

const { Schema } = mongoose;

export const FACULTY_ATTENDANCE_STATUSES = [
  'present',
  'absent',
  'late',
  'half_day',
  'leave',
  'holiday',
];

export const PAYMENT_METHODS = [
  'Cash',
  'Bank Transfer',
  'JazzCash',
  'EasyPaisa',
  'Cheque',
  'Other',
];

export const PAYROLL_PAYMENT_STATUSES = ['unpaid', 'partially_paid', 'paid'];
export const PAYROLL_APPROVAL_STATUSES = ['draft', 'approved'];

export const STAFF_CATEGORIES = ['teaching', 'non-teaching'];

export const DEFAULT_EXPENSE_CATEGORIES = [
  { name: 'Faculty Salaries', code: 'SAL', isSalarySystemCategory: true, color: '#4F46E5' },
  { name: 'Electricity Bills', code: 'ELEC', isSalarySystemCategory: false, color: '#F59E0B' },
  { name: 'Gas Bills', code: 'GAS', isSalarySystemCategory: false, color: '#EA580C' },
  { name: 'Water Bills', code: 'WAT', isSalarySystemCategory: false, color: '#0EA5E9' },
  { name: 'Internet Bills', code: 'NET', isSalarySystemCategory: false, color: '#06B6D4' },
  { name: 'Rent', code: 'RENT', isSalarySystemCategory: false, color: '#7C3AED' },
  { name: 'Stationery', code: 'STAT', isSalarySystemCategory: false, color: '#10B981' },
  { name: 'Printing', code: 'PRNT', isSalarySystemCategory: false, color: '#14B8A6' },
  { name: 'Maintenance and Repairs', code: 'MNT', isSalarySystemCategory: false, color: '#64748B' },
  { name: 'Furniture', code: 'FURN', isSalarySystemCategory: false, color: '#92400E' },
  { name: 'Equipment', code: 'EQP', isSalarySystemCategory: false, color: '#334155' },
  { name: 'Cleaning', code: 'CLN', isSalarySystemCategory: false, color: '#22C55E' },
  { name: 'Security', code: 'SEC', isSalarySystemCategory: false, color: '#DC2626' },
  { name: 'Transportation', code: 'TRNS', isSalarySystemCategory: false, color: '#2563EB' },
  { name: 'Marketing and Advertising', code: 'MKT', isSalarySystemCategory: false, color: '#EC4899' },
  { name: 'Events and Functions', code: 'EVT', isSalarySystemCategory: false, color: '#A855F7' },
  { name: 'Sports Activities', code: 'SPRT', isSalarySystemCategory: false, color: '#84CC16' },
  { name: 'Educational Activities', code: 'EDU', isSalarySystemCategory: false, color: '#6366F1' },
  { name: 'Staff Welfare', code: 'WLF', isSalarySystemCategory: false, color: '#F43F5E' },
  { name: 'Other Expenses', code: 'OTH', isSalarySystemCategory: false, color: '#475569' },
];

/**
 * 1. FacultyAttendance — Unique per (schoolId, employeeId, date)
 */
const FacultyAttendanceSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    employeeId: { type: String, required: true, trim: true, index: true },
    employeeCode: { type: String, default: '', trim: true },
    employeeName: { type: String, default: '', trim: true },
    designation: { type: String, default: '', trim: true },
    department: { type: String, default: '', trim: true },
    staffCategory: { type: String, enum: STAFF_CATEGORIES, default: 'teaching' },
    date: { type: String, required: true, trim: true, index: true }, // YYYY-MM-DD
    month: { type: Number, required: true, min: 1, max: 12, index: true },
    year: { type: Number, required: true, min: 2000, max: 2100, index: true },
    status: { type: String, enum: FACULTY_ATTENDANCE_STATUSES, required: true },
    isApprovedLeave: { type: Boolean, default: false },
    checkInTime: { type: String, default: '', trim: true },
    checkOutTime: { type: String, default: '', trim: true },
    remarks: { type: String, default: '', trim: true, maxlength: 400 },
    markedBy: { type: String, default: '', trim: true },
    markedById: { type: String, default: '', trim: true },
    updatedBy: { type: String, default: '', trim: true },
  },
  baseSchemaOptions('faculty_attendance')
);

FacultyAttendanceSchema.index({ schoolId: 1, employeeId: 1, date: 1 }, { unique: true });
FacultyAttendanceSchema.index({ schoolId: 1, date: 1, department: 1 });
FacultyAttendanceSchema.index({ schoolId: 1, year: 1, month: 1, employeeId: 1 });

/**
 * 2. SalaryStructure — One active salary profile per (schoolId, employeeId)
 */
const SalaryStructureSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    employeeId: { type: String, required: true, trim: true },
    employeeCode: { type: String, default: '', trim: true },
    employeeName: { type: String, default: '', trim: true },
    salaryType: { type: String, enum: ['fixed_monthly', 'per_day'], default: 'fixed_monthly' },
    basicSalary: { type: Number, required: true, min: 0, default: 0 },
    allowances: { type: Number, min: 0, default: 0 },
    allowanceBreakdown: {
      type: [
        {
          label: { type: String, default: '' },
          amount: { type: Number, min: 0, default: 0 },
        },
      ],
      default: [],
    },
    defaultBonus: { type: Number, min: 0, default: 0 },
    defaultOvertimeRate: { type: Number, min: 0, default: 0 },
    defaultDeductions: { type: Number, min: 0, default: 0 },
    deductionBreakdown: {
      type: [
        {
          label: { type: String, default: '' },
          amount: { type: Number, min: 0, default: 0 },
        },
      ],
      default: [],
    },
    advanceBalance: { type: Number, min: 0, default: 0 },
    defaultAdvanceDeduction: { type: Number, min: 0, default: 0 },
    bankName: { type: String, default: '', trim: true },
    bankAccountTitle: { type: String, default: '', trim: true },
    bankAccountNumber: { type: String, default: '', trim: true },
    preferredPaymentMethod: { type: String, enum: PAYMENT_METHODS, default: 'Cash' },
    effectiveFrom: { type: String, default: '' },
    notes: { type: String, default: '', maxlength: 500 },
    updatedBy: { type: String, default: '' },
  },
  baseSchemaOptions('salary_structures')
);

SalaryStructureSchema.index({ schoolId: 1, employeeId: 1 }, { unique: true });

/**
 * 3. MonthlyPayroll — Unique per (schoolId, employeeId, month, year)
 * Authoritative payroll record. Salary expense is recognized ONCE when approved.
 */
const MonthlyPayrollSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    employeeId: { type: String, required: true, trim: true, index: true },
    employeeCode: { type: String, default: '', trim: true },
    employeeName: { type: String, required: true, trim: true },
    designation: { type: String, default: '', trim: true },
    department: { type: String, default: '', trim: true },
    staffCategory: { type: String, enum: STAFF_CATEGORIES, default: 'teaching' },
    month: { type: Number, required: true, min: 1, max: 12 },
    year: { type: Number, required: true, min: 2000, max: 2100 },
    salaryType: { type: String, enum: ['fixed_monthly', 'per_day'], default: 'fixed_monthly' },
    attendanceSummary: {
      totalWorkingDays: { type: Number, default: 0 },
      presentDays: { type: Number, default: 0 },
      absentDays: { type: Number, default: 0 },
      lateDays: { type: Number, default: 0 },
      halfDays: { type: Number, default: 0 },
      approvedLeaveDays: { type: Number, default: 0 },
      unapprovedLeaveDays: { type: Number, default: 0 },
      holidayDays: { type: Number, default: 0 },
      attendancePercentage: { type: Number, default: 0 },
    },
    policySnapshot: { type: Schema.Types.Mixed, default: {} },
    basicSalary: { type: Number, required: true, min: 0, default: 0 },
    allowances: { type: Number, min: 0, default: 0 },
    bonuses: { type: Number, min: 0, default: 0 },
    overtime: { type: Number, min: 0, default: 0 },
    attendanceDeduction: { type: Number, min: 0, default: 0 },
    deductions: { type: Number, min: 0, default: 0 },
    advanceAdjustment: { type: Number, min: 0, default: 0 },
    otherAdjustment: { type: Number, default: 0 },
    adjustmentRemarks: { type: String, default: '', maxlength: 500 },
    grossSalary: { type: Number, required: true, min: 0, default: 0 },
    totalDeductions: { type: Number, required: true, min: 0, default: 0 },
    netPayableSalary: { type: Number, required: true, min: 0, default: 0 },
    amountPaid: { type: Number, required: true, min: 0, default: 0 },
    remainingBalance: { type: Number, required: true, min: 0, default: 0 },
    paymentStatus: { type: String, enum: PAYROLL_PAYMENT_STATUSES, default: 'unpaid', index: true },
    approvalStatus: { type: String, enum: PAYROLL_APPROVAL_STATUSES, default: 'draft', index: true },
    approvedAt: { type: String, default: '' },
    approvedBy: { type: String, default: '' },
    generatedBy: { type: String, default: '' },
    transactionCount: { type: Number, default: 0 },
    lastPaymentDate: { type: String, default: '' },
    lastPaymentMethod: { type: String, default: '' },
    slipNumber: { type: String, default: '', trim: true },
    editHistory: { type: [Schema.Types.Mixed], default: [] },
  },
  baseSchemaOptions('monthly_payroll')
);

MonthlyPayrollSchema.index({ schoolId: 1, employeeId: 1, month: 1, year: 1 }, { unique: true });
MonthlyPayrollSchema.index({ schoolId: 1, year: 1, month: 1, approvalStatus: 1, paymentStatus: 1 });

/**
 * 4. SalaryPaymentTransaction — Append-only immutable salary payment history.
 * Never overwritten or hard-deleted. Corrections use type: 'reversal'.
 */
const SalaryPaymentTransactionSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    payrollId: { type: String, required: true, trim: true, index: true },
    employeeId: { type: String, required: true, trim: true, index: true },
    employeeCode: { type: String, default: '', trim: true },
    employeeName: { type: String, required: true, trim: true },
    salaryMonth: { type: Number, required: true, min: 1, max: 12 },
    salaryYear: { type: Number, required: true, min: 2000, max: 2100 },
    type: { type: String, enum: ['payment', 'reversal'], default: 'payment', index: true },
    reversedTransactionId: { type: String, default: '', trim: true },
    amount: { type: Number, required: true }, // positive for payment, negative for reversal
    paymentDate: { type: String, required: true, trim: true, index: true }, // YYYY-MM-DD
    paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true, default: 'Cash' },
    transactionReference: { type: String, default: '', trim: true, maxlength: 140 },
    remarks: { type: String, default: '', trim: true, maxlength: 500 },
    recordedBy: { type: String, default: '', trim: true },
    recordedById: { type: String, default: '', trim: true },
    receiptNumber: { type: String, default: '', trim: true },
    balanceAfter: { type: Number, default: 0 },
    totalPaidAfter: { type: Number, default: 0 },
    statusAfter: { type: String, enum: PAYROLL_PAYMENT_STATUSES, default: 'unpaid' },
    isReversed: { type: Boolean, default: false },
  },
  baseSchemaOptions('salary_payment_transactions')
);

SalaryPaymentTransactionSchema.index({ schoolId: 1, payrollId: 1, createdAt: 1 });
SalaryPaymentTransactionSchema.index({ schoolId: 1, employeeId: 1, salaryYear: -1, salaryMonth: -1 });
SalaryPaymentTransactionSchema.index({ schoolId: 1, paymentDate: -1 });

/**
 * 5. ExpenseCategory — Predefined + custom categories per school
 */
const ExpenseCategorySchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    name: { type: String, required: true, trim: true, maxlength: 100 },
    code: { type: String, default: '', trim: true, uppercase: true, maxlength: 20 },
    color: { type: String, default: '#4F46E5', trim: true },
    isDefault: { type: Boolean, default: false },
    isSalarySystemCategory: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
    description: { type: String, default: '', maxlength: 300 },
  },
  baseSchemaOptions('expense_categories')
);

ExpenseCategorySchema.index({ schoolId: 1, name: 1 }, { unique: true });

/**
 * 6. SchoolExpense — Daily, monthly, yearly school expenses with soft-void & edit history
 */
const SchoolExpenseSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: TENANT_SCHOOL_ID_FIELD,
    voucherNumber: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    categoryId: { type: String, required: true, trim: true, index: true },
    categoryName: { type: String, required: true, trim: true },
    isSalaryCategory: { type: Boolean, default: false },
    amount: { type: Number, required: true, min: 0.01 },
    expenseDate: { type: String, required: true, trim: true, index: true }, // YYYY-MM-DD
    month: { type: Number, required: true, min: 1, max: 12, index: true },
    year: { type: Number, required: true, min: 2000, max: 2100, index: true },
    paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true, default: 'Cash' },
    vendorName: { type: String, default: '', trim: true, maxlength: 140 },
    invoiceNumber: { type: String, default: '', trim: true, maxlength: 100 },
    description: { type: String, default: '', trim: true, maxlength: 600 },
    remarks: { type: String, default: '', trim: true, maxlength: 400 },
    receiptImageUrl: { type: String, default: '' },
    receiptMeta: { type: Schema.Types.Mixed, default: null },
    idempotencyKey: { type: String, default: '', trim: true },
    status: { type: String, enum: ['active', 'voided'], default: 'active', index: true },
    voidedAt: { type: String, default: '' },
    voidedBy: { type: String, default: '' },
    voidReason: { type: String, default: '', maxlength: 400 },
    recordedBy: { type: String, default: '', trim: true },
    recordedById: { type: String, default: '', trim: true },
    updatedBy: { type: String, default: '', trim: true },
    editHistory: { type: [Schema.Types.Mixed], default: [] },
  },
  baseSchemaOptions('school_expenses')
);

SchoolExpenseSchema.index({ schoolId: 1, expenseDate: -1, status: 1 });
SchoolExpenseSchema.index({ schoolId: 1, year: 1, month: 1, categoryId: 1, status: 1 });
SchoolExpenseSchema.index({ schoolId: 1, idempotencyKey: 1 }, { sparse: true });

/**
 * 7. FinancialSettings — School-specific attendance, holiday, salary & role permission policies
 */
const FinancialSettingsSchema = new Schema(
  {
    id: { type: String, required: true, unique: true, trim: true },
    schoolId: { type: String, required: true, unique: true, trim: true },
    currencyCode: { type: String, default: 'PKR', trim: true },
    currencySymbol: { type: String, default: 'Rs.', trim: true },
    workingDaysOfWeek: { type: [Number], default: [1, 2, 3, 4, 5, 6] }, // 0=Sun .. 6=Sat (Mon-Sat default, Sun excluded)
    holidays: {
      type: [
        {
          date: { type: String, required: true }, // YYYY-MM-DD
          title: { type: String, default: 'School Holiday' },
        },
      ],
      default: [],
    },
    salaryPolicy: {
      defaultCalculationMode: { type: String, enum: ['fixed_monthly', 'per_day'], default: 'fixed_monthly' },
      deductUnapprovedAbsences: { type: Boolean, default: false }, // Never auto-deduct without policy enabled!
      deductApprovedLeaves: { type: Boolean, default: false },
      deductHalfDays: { type: Boolean, default: false },
      halfDayDeductionRatio: { type: Number, default: 0.5, min: 0, max: 1 },
      lateToAbsentThreshold: { type: Number, default: 0, min: 0, max: 31 }, // 0 = disabled
      perDayDivisorMode: { type: String, enum: ['working_days', 'calendar_days', 'fixed_30'], default: 'working_days' },
      freePaidLeavesPerMonth: { type: Number, default: 2, min: 0, max: 31 },
    },
    permissions: {
      principalCanMarkAttendance: { type: Boolean, default: true },
      principalCanViewAttendanceReports: { type: Boolean, default: true },
      principalCanViewFinance: { type: Boolean, default: false },
      principalCanRecordPayments: { type: Boolean, default: false },
      teacherCanViewOwnAttendance: { type: Boolean, default: true },
      teacherCanViewOwnSalary: { type: Boolean, default: true },
    },
    updatedBy: { type: String, default: '' },
  },
  baseSchemaOptions('financial_settings')
);

export const FacultyAttendance =
  mongoose.models.FacultyAttendance ||
  mongoose.model('FacultyAttendance', FacultyAttendanceSchema);

export const SalaryStructure =
  mongoose.models.SalaryStructure ||
  mongoose.model('SalaryStructure', SalaryStructureSchema);

export const MonthlyPayroll =
  mongoose.models.MonthlyPayroll ||
  mongoose.model('MonthlyPayroll', MonthlyPayrollSchema);

export const SalaryPaymentTransaction =
  mongoose.models.SalaryPaymentTransaction ||
  mongoose.model('SalaryPaymentTransaction', SalaryPaymentTransactionSchema);

export const ExpenseCategory =
  mongoose.models.ExpenseCategory ||
  mongoose.model('ExpenseCategory', ExpenseCategorySchema);

export const SchoolExpense =
  mongoose.models.SchoolExpense ||
  mongoose.model('SchoolExpense', SchoolExpenseSchema);

export const FinancialSettings =
  mongoose.models.FinancialSettings ||
  mongoose.model('FinancialSettings', FinancialSettingsSchema);
