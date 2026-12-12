'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  AlertCircle,
  Banknote,
  BarChart3,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock,
  Download,
  FileText,
  Info,
  Loader2,
  PieChart,
  Printer,
  Receipt,
  RefreshCw,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { apiRequest } from '../../services/apiClient';
import { useSchoolData } from '../../context/SchoolDataContext';
import {
  MONTH_OPTIONS,
  formatMoney,
  getMonthName,
  downloadExcelCsv,
  exportTablePdf,
} from '../../services/hrFinanceExports';

const FALLBACK_COLORS = [
  '#4F46E5',
  '#0EA5E9',
  '#10B981',
  '#F59E0B',
  '#EF4444',
  '#8B5CF6',
  '#EC4899',
  '#14B8A6',
  '#6366F1',
  '#F97316',
];

function compactCurrency(n) {
  const v = Number(n) || 0;
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (Math.abs(v) >= 1_000) return `${(v / 1_000).toFixed(0)}k`;
  return String(Math.round(v));
}

/**
 * Chart 1: 12-Month Stacked Bar Trend (Approved Salary Expense vs Other Expenses)
 */
function MonthlyTrendSvgChart({ data = [], currencySymbol = 'Rs.', highlightMonth }) {
  const [hovered, setHovered] = useState(null);
  const w = 640;
  const h = 220;
  const padL = 46;
  const padR = 14;
  const padT = 18;
  const padB = 30;
  const plotW = w - padL - padR;
  const plotH = h - padT - padB;

  const maxVal = Math.max(
    1,
    ...data.map((d) => (Number(d.salaryExpense) || 0) + (Number(d.otherExpenses) || 0))
  );
  const ticks = [0, 0.25, 0.5, 0.75, 1];
  const slotW = plotW / Math.max(1, data.length);
  const barW = Math.min(28, slotW * 0.62);

  return (
    <div className="relative w-full">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-56 overflow-visible">
        {ticks.map((t) => {
          const y = padT + plotH - t * plotH;
          return (
            <g key={t}>
              <line
                x1={padL}
                x2={w - padR}
                y1={y}
                y2={y}
                className="stroke-slate-200 dark:stroke-slate-800"
                strokeDasharray={t === 0 ? undefined : '3 3'}
              />
              <text
                x={padL - 6}
                y={y + 3}
                textAnchor="end"
                className="fill-slate-400 text-[9px] font-mono"
              >
                {compactCurrency(maxVal * t)}
              </text>
            </g>
          );
        })}

        {data.map((d, i) => {
          const sal = Number(d.salaryExpense) || 0;
          const oth = Number(d.otherExpenses) || 0;
          const salH = (sal / maxVal) * plotH;
          const othH = (oth / maxVal) * plotH;
          const cx = padL + i * slotW + slotW / 2;
          const x = cx - barW / 2;
          const isCurrent = Number(d.month) === Number(highlightMonth);
          const isHover = hovered?.month === d.month;

          return (
            <g
              key={d.month}
              className="cursor-pointer"
              onMouseEnter={() => setHovered({ ...d, cx })}
              onMouseLeave={() => setHovered(null)}
            >
              {(isCurrent || isHover) && (
                <rect
                  x={padL + i * slotW + 2}
                  y={padT}
                  width={slotW - 4}
                  height={plotH}
                  rx={6}
                  className="fill-indigo-500/8 dark:fill-indigo-400/10"
                />
              )}
              {/* Approved Salary Expense (Bottom) */}
              {salH > 0 && (
                <rect
                  x={x}
                  y={padT + plotH - salH}
                  width={barW}
                  height={salH}
                  rx={othH > 0 ? 0 : 4}
                  fill="#4F46E5"
                  opacity={isHover ? 1 : 0.9}
                />
              )}
              {/* Other School Expenses (Top) */}
              {othH > 0 && (
                <rect
                  x={x}
                  y={padT + plotH - salH - othH}
                  width={barW}
                  height={othH}
                  rx={4}
                  fill="#F97316"
                  opacity={isHover ? 1 : 0.9}
                />
              )}
              <text
                x={cx}
                y={h - 10}
                textAnchor="middle"
                className={`text-[10px] ${
                  isCurrent
                    ? 'fill-indigo-600 dark:fill-indigo-300 font-bold'
                    : 'fill-slate-500 dark:fill-slate-400'
                }`}
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>

      {hovered && (
        <div className="mt-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2">
          <span className="font-bold text-slate-900 dark:text-white">{hovered.fullLabel}</span>
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-indigo-600 dark:text-indigo-300 font-semibold">
              Salary: {formatMoney(hovered.salaryExpense, currencySymbol)}
            </span>
            <span className="text-orange-600 dark:text-orange-300 font-semibold">
              Other: {formatMoney(hovered.otherExpenses, currencySymbol)}
            </span>
            <span className="text-slate-900 dark:text-white font-extrabold">
              Total: {formatMoney(hovered.totalRecognizedExpenses, currencySymbol)}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Chart 2: Interactive Donut Chart for Category Breakdown
 */
function CategoryDonutChart({ items = [], currencySymbol = 'Rs.' }) {
  const [activeIdx, setActiveIdx] = useState(null);
  const total = items.reduce((s, x) => s + (Number(x.amount) || 0), 0);

  if (items.length === 0 || total <= 0) {
    return (
      <div className="h-52 flex flex-col items-center justify-center text-xs text-slate-400">
        <PieChart className="w-8 h-8 mb-2 opacity-40" />
        No recognized expenses in this period yet.
      </div>
    );
  }

  const r = 64;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  const slices = items.slice(0, 8).map((item, idx) => {
    const val = Number(item.amount) || 0;
    const frac = val / total;
    const len = frac * circ;
    const slice = {
      ...item,
      color: item.color || FALLBACK_COLORS[idx % FALLBACK_COLORS.length],
      pct: Math.round(frac * 1000) / 10,
      dashArray: `${len} ${circ - len}`,
      dashOffset: -offset,
    };
    offset += len;
    return slice;
  });

  const active = activeIdx !== null ? slices[activeIdx] : null;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-4">
      <div className="relative w-44 h-44 shrink-0">
        <svg viewBox="0 0 180 180" className="w-full h-full -rotate-90">
          <circle
            cx="90"
            cy="90"
            r={r}
            fill="none"
            strokeWidth="26"
            className="stroke-slate-100 dark:stroke-slate-800"
          />
          {slices.map((s, idx) => (
            <circle
              key={`${s.categoryId}-${idx}`}
              cx="90"
              cy="90"
              r={r}
              fill="none"
              stroke={s.color}
              strokeWidth={activeIdx === idx ? 31 : 25}
              strokeDasharray={s.dashArray}
              strokeDashoffset={s.dashOffset}
              className="transition-all duration-150 cursor-pointer"
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
            />
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4 pointer-events-none">
          <span className="text-[10px] font-bold uppercase text-slate-400 truncate max-w-[100px]">
            {active ? active.categoryName : 'Total'}
          </span>
          <span className="text-xs font-extrabold text-slate-900 dark:text-white mt-0.5">
            {formatMoney(active ? active.amount : total, currencySymbol)}
          </span>
          {active && (
            <span className="text-[10px] font-bold text-indigo-600 dark:text-indigo-300">
              {active.pct}%
            </span>
          )}
        </div>
      </div>

      <div className="flex-1 w-full space-y-1.5 max-h-48 overflow-y-auto pr-1">
        {slices.map((s, idx) => (
          <div
            key={`leg-${s.categoryId}-${idx}`}
            onMouseEnter={() => setActiveIdx(idx)}
            onMouseLeave={() => setActiveIdx(null)}
            className={`flex items-center justify-between gap-2 px-2 py-1 rounded-lg text-[11px] transition cursor-pointer ${
              activeIdx === idx ? 'bg-slate-100 dark:bg-slate-800' : ''
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: s.color }}
              />
              <span className="truncate font-semibold text-slate-700 dark:text-slate-200">
                {s.categoryName}
              </span>
            </div>
            <div className="shrink-0 text-right font-mono">
              <span className="font-bold text-slate-900 dark:text-white">
                {formatMoney(s.amount, currencySymbol)}
              </span>
              <span className="text-slate-400 ml-1.5">({s.pct}%)</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Chart 3: Grouped Bar Comparison (Recognized Expense vs Cash Paid vs Recorded Income)
 */
function OverviewComparisonChart({ monthly, currencySymbol = 'Rs.' }) {
  const rows = [
    {
      label: 'Recognized Expenses',
      sub: 'Approved Payroll + Other',
      value: Number(monthly?.totalRecognizedExpenses) || 0,
      color: '#4F46E5',
    },
    {
      label: 'Actual Cash Paid Out',
      sub: 'Salary Tx + Other Expenses',
      value: Number(monthly?.totalPaymentsMade) || 0,
      color: '#0EA5E9',
    },
    {
      label: 'Salary Paid',
      sub: 'Recorded Payouts',
      value: Number(monthly?.salaryPaymentsMade) || 0,
      color: '#10B981',
    },
    {
      label: 'Salary Outstanding',
      sub: 'Unpaid Liability',
      value: Number(monthly?.salaryOutstandingLiability) || 0,
      color: '#F59E0B',
    },
  ];
  if (monthly?.hasIncomeRecords) {
    rows.unshift({
      label: 'Recorded Fee Income',
      sub: 'Saved MongoDB Payments',
      value: Number(monthly?.recordedIncome) || 0,
      color: '#059669',
    });
  }
  const maxVal = Math.max(1, ...rows.map((r) => r.value));

  return (
    <div className="space-y-3">
      {rows.map((r) => {
        const pct = Math.min(100, Math.round((r.value / maxVal) * 100));
        return (
          <div key={r.label}>
            <div className="flex items-center justify-between text-xs mb-1">
              <div>
                <span className="font-bold text-slate-800 dark:text-slate-100">{r.label}</span>
                <span className="text-[10px] text-slate-400 ml-1.5">{r.sub}</span>
              </div>
              <span className="font-mono font-extrabold text-slate-900 dark:text-white">
                {formatMoney(r.value, currencySymbol)}
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${pct}%`, backgroundColor: r.color }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export function FinanceDashboardView({ currentRole }) {
  const { activeSchool, schools, canAccessModule } = useSchoolData();
  const isSuperAdmin = currentRole === 'super-admin';
  const canExport = canAccessModule('finance_dashboard', 'export');
  const activeSchools = useMemo(
    () => (schools || []).filter((s) => s.status !== 'deleted'),
    [schools]
  );

  const [selectedSchoolId, setSelectedSchoolId] = useState(
    () => activeSchool?.id || activeSchools[0]?.id || ''
  );

  useEffect(() => {
    if (!isSuperAdmin && activeSchool?.id) {
      setSelectedSchoolId(activeSchool.id);
    } else if (isSuperAdmin && !selectedSchoolId && activeSchools.length > 0) {
      setSelectedSchoolId(activeSchool?.id || activeSchools[0].id);
    }
  }, [isSuperAdmin, activeSchool?.id, activeSchools, selectedSchoolId]);

  const effectiveSchool = useMemo(
    () => activeSchools.find((s) => s.id === selectedSchoolId) || activeSchool || null,
    [activeSchools, selectedSchoolId, activeSchool]
  );

  const now = useMemo(() => new Date(), []);
  const [activeTab, setActiveTab] = useState('dashboard'); // dashboard | reports
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [categoryScope, setCategoryScope] = useState('monthly'); // monthly | yearly

  // Dashboard state
  const [dashLoading, setDashLoading] = useState(false);
  const [dashError, setDashError] = useState('');
  const [dashboard, setDashboard] = useState(null);

  // Report state
  const [reportMode, setReportMode] = useState('monthly'); // monthly | yearly | range
  const [fromDate, setFromDate] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`);
  const [toDate, setToDate] = useState(now.toISOString().slice(0, 10));
  const [reportEmployeeId, setReportEmployeeId] = useState('all');
  const [reportCategoryId, setReportCategoryId] = useState('all');
  const [staffOptions, setStaffOptions] = useState([]);
  const [categoryOptions, setCategoryOptions] = useState([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState('');
  const [reportData, setReportData] = useState(null);

  const yearOptions = useMemo(() => {
    const cy = new Date().getFullYear();
    return [cy - 2, cy - 1, cy, cy + 1];
  }, []);

  const loadDashboard = useCallback(async () => {
    if (!selectedSchoolId) return;
    setDashLoading(true);
    setDashError('');
    try {
      const qs = new URLSearchParams({
        month: String(selectedMonth),
        year: String(selectedYear),
      });
      if (isSuperAdmin) qs.set('schoolId', selectedSchoolId);
      const res = await apiRequest(`/api/finance/dashboard?${qs.toString()}`);
      if (!res.ok) {
        setDashError(res.error || 'Unable to load financial dashboard.');
        setDashboard(null);
        return;
      }
      setDashboard(res.data || null);
    } catch (err) {
      setDashError(err?.message || 'Unable to load financial dashboard.');
      setDashboard(null);
    } finally {
      setDashLoading(false);
    }
  }, [selectedSchoolId, selectedMonth, selectedYear, isSuperAdmin]);

  const loadReport = useCallback(async () => {
    if (!selectedSchoolId) return;
    setReportLoading(true);
    setReportError('');
    try {
      const qs = new URLSearchParams({
        mode: reportMode,
        month: String(selectedMonth),
        year: String(selectedYear),
      });
      if (reportMode === 'range') {
        qs.set('from', fromDate);
        qs.set('to', toDate);
      }
      if (reportEmployeeId !== 'all') qs.set('employeeId', reportEmployeeId);
      if (reportCategoryId !== 'all') qs.set('categoryId', reportCategoryId);
      if (isSuperAdmin) qs.set('schoolId', selectedSchoolId);

      const res = await apiRequest(`/api/finance/reports?${qs.toString()}`);
      if (!res.ok) {
        setReportError(res.error || 'Unable to generate financial report.');
        setReportData(null);
        return;
      }
      setReportData(res.data || null);
    } catch (err) {
      setReportError(err?.message || 'Unable to generate financial report.');
      setReportData(null);
    } finally {
      setReportLoading(false);
    }
  }, [
    selectedSchoolId,
    reportMode,
    selectedMonth,
    selectedYear,
    fromDate,
    toDate,
    reportEmployeeId,
    reportCategoryId,
    isSuperAdmin,
  ]);

  // Load filter options when entering reports tab
  useEffect(() => {
    if (!selectedSchoolId || activeTab !== 'reports') return;
    const qs = isSuperAdmin ? `?schoolId=${encodeURIComponent(selectedSchoolId)}` : '';
    Promise.all([
      apiRequest(`/api/hr/staff${qs}`).catch(() => ({ ok: false, data: { staff: [] } })),
      apiRequest(`/api/finance/categories${qs}`).catch(() => ({ ok: false, data: { categories: [] } })),
    ]).then(([sRes, cRes]) => {
      setStaffOptions(sRes.ok ? sRes.data?.staff || [] : []);
      setCategoryOptions((cRes.ok ? cRes.data?.categories || [] : []).filter((c) => !c.isSalarySystemCategory));
    });
  }, [selectedSchoolId, activeTab, isSuperAdmin]);

  useEffect(() => {
    if (activeTab === 'dashboard') void loadDashboard();
    else void loadReport();
  }, [activeTab, loadDashboard, loadReport]);

  const currency = dashboard?.currencySymbol || reportData?.currencySymbol || 'Rs.';
  const monthly = dashboard?.monthly || {};
  const yearly = dashboard?.yearly || {};
  const salaryCounts = dashboard?.salaryStatusCounts || {};

  const salaryPaidPct =
    (Number(monthly.salaryExpenseRecognized) || 0) > 0
      ? Math.min(
          100,
          Math.round(
            ((Number(monthly.salaryPaymentsMade) || 0) /
              Number(monthly.salaryExpenseRecognized)) *
              100
          )
        )
      : 0;

  const handleExportReportCsv = () => {
    if (!reportData) return;
    const headers = ['Section', 'Date / Period', 'Ref #', 'Name / Title', 'Category / Designation', 'Status', 'Recognized / Payable', 'Paid Amount', 'Balance'];
    const rows = [
      ...(reportData.payrollRows || []).map((p) => [
        'Payroll',
        `${getMonthName(p.month)} ${p.year}`,
        p.slipNumber || p.id,
        p.employeeName,
        p.designation || 'Staff',
        `${p.approvalStatus}/${p.paymentStatus}`,
        p.netPayableSalary,
        p.amountPaid,
        p.remainingBalance,
      ]),
      ...(reportData.expenseRows || []).map((e) => [
        'Expense',
        e.expenseDate,
        e.voucherNumber,
        e.title,
        e.categoryName,
        e.status,
        e.amount,
        e.amount,
        0,
      ]),
    ];
    downloadExcelCsv(`Financial_Report_${reportMode}_${selectedYear}_${selectedMonth}.csv`, headers, rows);
  };

  const handleExportReportPdf = () => {
    if (!reportData) return;
    const ft = reportData.filteredTotals || {};
    const subtitle =
      reportMode === 'monthly'
        ? `${getMonthName(selectedMonth)} ${selectedYear}`
        : reportMode === 'yearly'
          ? `Year ${selectedYear}`
          : `${fromDate} to ${toDate}`;

    exportTablePdf({
      filename: `Financial_Report_${reportMode}_${selectedYear}_${selectedMonth}.pdf`,
      school: reportData.school || effectiveSchool,
      title: 'RECONCILED FINANCIAL REPORT',
      subtitle,
      landscape: true,
      summaryCards: [
        { label: 'Salary Recognized', value: formatMoney(ft.salaryExpenseRecognized, currency) },
        { label: 'Salary Paid', value: formatMoney(ft.salaryPaymentsMade, currency) },
        { label: 'Salary Outstanding', value: formatMoney(ft.salaryOutstandingLiability, currency) },
        { label: 'Other Expenses', value: formatMoney(ft.otherSchoolExpenses, currency) },
        { label: 'Total Recognized', value: formatMoney(ft.totalRecognizedExpenses, currency) },
      ],
      headers: ['Type', 'Period / Date', 'Ref #', 'Title / Employee', 'Category / Role', 'Payable / Amt', 'Paid', 'Balance'],
      rows: [
        ...(reportData.payrollRows || []).map((p) => [
          'Payroll',
          `${getMonthName(p.month).slice(0, 3)} ${p.year}`,
          p.slipNumber || '',
          p.employeeName,
          p.designation || 'Staff',
          formatMoney(p.netPayableSalary, currency),
          formatMoney(p.amountPaid, currency),
          formatMoney(p.remainingBalance, currency),
        ]),
        ...(reportData.expenseRows || []).map((e) => [
          'Expense',
          e.expenseDate,
          e.voucherNumber,
          e.title,
          e.categoryName,
          formatMoney(e.amount, currency),
          formatMoney(e.amount, currency),
          formatMoney(0, currency),
        ]),
      ],
      footerNote:
        'Zero double-counting: Approved payroll is recognized once as salary expense. Individual salary payments reduce outstanding liability only.',
    });
  };

  if (isSuperAdmin && activeSchools.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
        <Building2 className="w-10 h-10 mx-auto text-slate-400 mb-3" />
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">No Schools Available</h2>
        <p className="text-sm text-slate-500 mt-1">
          Create and approve a school first to inspect school-specific financial analytics.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header & Tabs */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-indigo-600 to-cyan-500 text-white flex items-center justify-center shadow-md shrink-0">
              <BarChart3 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                Finance Dashboard &amp; Reports
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Live MongoDB-reconciled view of payroll expenses, salary liabilities, school expenses &amp; recorded fee income.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSuperAdmin && (
              <select
                value={selectedSchoolId}
                onChange={(e) => setSelectedSchoolId(e.target.value)}
                aria-label="Select school"
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100"
              >
                {activeSchools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}

            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              aria-label="Month"
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              {MONTH_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>

            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              aria-label="Year"
              className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100"
            >
              {yearOptions.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => (activeTab === 'dashboard' ? void loadDashboard() : void loadReport())}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${dashLoading || reportLoading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 border-t border-slate-100 dark:border-slate-800 pt-3 print:hidden">
          {[
            { id: 'dashboard', label: 'Finance Dashboard', icon: TrendingUp },
            { id: 'reports', label: 'Reconciled Financial Reports', icon: FileText },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Zero Double-Counting Accounting Banner */}
      <div className="rounded-xl border border-indigo-200/80 dark:border-indigo-900 bg-indigo-50/70 dark:bg-indigo-950/30 px-4 py-2.5 text-[11px] text-indigo-900 dark:text-indigo-200 flex items-start gap-2">
        <Info className="w-4 h-4 shrink-0 mt-0.5 text-indigo-600 dark:text-indigo-400" />
        <span>
          <strong>Zero Double-Counting Policy:</strong> Approved monthly payroll is recognized <strong>once</strong> as salary expense. Individual full or partial salary payment transactions reduce <strong>Outstanding Salary Liability</strong> and are never double-counted as expenses.
        </span>
      </div>

      {/* TAB 1: DASHBOARD */}
      {activeTab === 'dashboard' && (
        <>
          {dashError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-4 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{dashError}</span>
            </div>
          )}

          {dashLoading && !dashboard ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-xs text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-600" />
              Computing live financial metrics...
            </div>
          ) : dashboard ? (
            <div className="space-y-4">
              {/* Row 1: Recognized Expenses */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-2xl border border-indigo-200/70 dark:border-indigo-900/60 bg-white dark:bg-slate-900 p-4 shadow-xs">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Approved Salary Expense</span>
                    <Banknote className="w-4 h-4 text-indigo-500" />
                  </div>
                  <p className="text-xl font-extrabold text-slate-900 dark:text-white mt-1.5">
                    {formatMoney(monthly.salaryExpenseRecognized, currency)}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {salaryCounts.approvedCount || 0} approved • {salaryCounts.draftCount || 0} draft ({formatMoney(monthly.salaryDraftPendingApproval, currency)})
                  </p>
                </div>

                <div className="rounded-2xl border border-orange-200/70 dark:border-orange-900/60 bg-white dark:bg-slate-900 p-4 shadow-xs">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Other School Expenses</span>
                    <Receipt className="w-4 h-4 text-orange-500" />
                  </div>
                  <p className="text-xl font-extrabold text-slate-900 dark:text-white mt-1.5">
                    {formatMoney(monthly.otherSchoolExpenses, currency)}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Today: {formatMoney(monthly.todayExpenses, currency)}
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-gradient-to-br from-[#141A3B] to-[#273274] text-white p-4 shadow-sm">
                  <div className="flex items-center justify-between text-xs text-indigo-200">
                    <span>Total Recognized ({getMonthName(selectedMonth).slice(0, 3)})</span>
                    <Wallet className="w-4 h-4 text-cyan-300" />
                  </div>
                  <p className="text-xl font-extrabold mt-1.5">
                    {formatMoney(monthly.totalRecognizedExpenses, currency)}
                  </p>
                  <p className="text-[11px] text-indigo-200/80 mt-0.5">
                    Salary + Other (no double-count)
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Total Yearly ({selectedYear})</span>
                    <CalendarDays className="w-4 h-4 text-violet-500" />
                  </div>
                  <p className="text-xl font-extrabold text-slate-900 dark:text-white mt-1.5">
                    {formatMoney(yearly.totalRecognizedExpenses, currency)}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Paid out: {formatMoney(yearly.totalPaymentsMade, currency)}
                  </p>
                </div>
              </div>

              {/* Row 2: Cash Outflows, Liabilities & Actual Fee Income */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-2xl border border-emerald-200/70 dark:border-emerald-900/60 bg-white dark:bg-slate-900 p-4 shadow-xs">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Salaries Paid ({getMonthName(selectedMonth).slice(0, 3)})</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  </div>
                  <p className="text-xl font-extrabold text-emerald-700 dark:text-emerald-300 mt-1.5">
                    {formatMoney(monthly.salaryPaymentsMade, currency)}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {salaryCounts.paidCount || 0} paid • {salaryCounts.partiallyPaidCount || 0} partial
                  </p>
                </div>

                <div className="rounded-2xl border border-amber-200/70 dark:border-amber-900/60 bg-white dark:bg-slate-900 p-4 shadow-xs">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Outstanding Salary Liability</span>
                    <Clock className="w-4 h-4 text-amber-500" />
                  </div>
                  <p className="text-xl font-extrabold text-amber-700 dark:text-amber-300 mt-1.5">
                    {formatMoney(monthly.salaryOutstandingLiability, currency)}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {salaryCounts.unpaidCount || 0} unpaid • Year bal: {formatMoney(yearly.salaryOutstandingLiability, currency)}
                  </p>
                </div>

                <div className="rounded-2xl border border-sky-200/70 dark:border-sky-900/60 bg-white dark:bg-slate-900 p-4 shadow-xs">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Total Payments Made</span>
                    <Banknote className="w-4 h-4 text-sky-500" />
                  </div>
                  <p className="text-xl font-extrabold text-slate-900 dark:text-white mt-1.5">
                    {formatMoney(monthly.totalPaymentsMade, currency)}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Actual cash outflow this month
                  </p>
                </div>

                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>Recorded Fee Income</span>
                    <TrendingUp className="w-4 h-4 text-emerald-500" />
                  </div>
                  {monthly.hasIncomeRecords ? (
                    <>
                      <p className="text-xl font-extrabold text-emerald-700 dark:text-emerald-300 mt-1.5">
                        {formatMoney(monthly.recordedIncome, currency)}
                      </p>
                      <p className={`text-[11px] font-bold mt-0.5 ${monthly.netFinancialResult >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                        Net: {monthly.netFinancialResult >= 0 ? '+' : ''}{formatMoney(monthly.netFinancialResult, currency)}
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-bold text-slate-500 mt-2">No Fee Payments Yet</p>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Only saved MongoDB fee receipts are shown — never estimated.
                      </p>
                    </>
                  )}
                </div>
              </div>

              {/* Charts Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Chart 1: 12-Month Trend */}
                <div className="lg:col-span-7 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div>
                      <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        12-Month Recognized Expense Trend ({selectedYear})
                      </h2>
                      <p className="text-[11px] text-slate-500">
                        Hover any month to inspect salary vs other operating expenses.
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] font-semibold">
                      <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                        <span className="w-2.5 h-2.5 rounded-xs bg-indigo-600" /> Salary
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
                        <span className="w-2.5 h-2.5 rounded-xs bg-orange-500" /> Other
                      </span>
                    </div>
                  </div>
                  <MonthlyTrendSvgChart
                    data={dashboard.monthlyTrend || []}
                    currencySymbol={currency}
                    highlightMonth={selectedMonth}
                  />
                </div>

                {/* Chart 2: Salary Paid vs Outstanding Gauge */}
                <div className="lg:col-span-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs flex flex-col justify-between">
                  <div>
                    <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                      Salary Paid vs Outstanding ({getMonthName(selectedMonth)})
                    </h2>
                    <p className="text-[11px] text-slate-500">
                      Settlement progress of approved payroll liabilities.
                    </p>

                    <div className="mt-5">
                      <div className="flex items-end justify-between mb-1.5">
                        <span className="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400">
                          {salaryPaidPct}%
                        </span>
                        <span className="text-xs font-semibold text-slate-500">
                          {formatMoney(monthly.salaryPaymentsMade, currency)} / {formatMoney(monthly.salaryExpenseRecognized, currency)}
                        </span>
                      </div>
                      <div className="h-4 rounded-full bg-amber-100 dark:bg-amber-950/50 overflow-hidden flex">
                        <div
                          className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-300"
                          style={{ width: `${salaryPaidPct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] mt-1.5 text-slate-500">
                        <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                          Paid: {formatMoney(monthly.salaryPaymentsMade, currency)}
                        </span>
                        <span className="text-amber-600 dark:text-amber-400 font-semibold">
                          Pending: {formatMoney(monthly.salaryOutstandingLiability, currency)}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 text-center">
                    <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 p-2.5">
                      <p className="text-lg font-extrabold text-emerald-700 dark:text-emerald-300">
                        {salaryCounts.paidCount || 0}
                      </p>
                      <p className="text-[10px] font-bold uppercase text-emerald-600 dark:text-emerald-400">Paid</p>
                    </div>
                    <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 p-2.5">
                      <p className="text-lg font-extrabold text-amber-700 dark:text-amber-300">
                        {salaryCounts.partiallyPaidCount || 0}
                      </p>
                      <p className="text-[10px] font-bold uppercase text-amber-600 dark:text-amber-400">Partial</p>
                    </div>
                    <div className="rounded-xl bg-rose-50 dark:bg-rose-950/40 p-2.5">
                      <p className="text-lg font-extrabold text-rose-700 dark:text-rose-300">
                        {salaryCounts.unpaidCount || 0}
                      </p>
                      <p className="text-[10px] font-bold uppercase text-rose-600 dark:text-rose-400">Unpaid</p>
                    </div>
                  </div>
                </div>

                {/* Chart 3: Expense Category Donut */}
                <div className="lg:col-span-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div>
                      <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                        Expense Category Breakdown
                      </h2>
                      <p className="text-[11px] text-slate-500">
                        Includes approved payroll once as Faculty Salaries.
                      </p>
                    </div>
                    <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-[11px] font-bold">
                      <button
                        type="button"
                        onClick={() => setCategoryScope('monthly')}
                        className={`px-2.5 py-1 rounded-md cursor-pointer ${
                          categoryScope === 'monthly' ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-xs' : 'text-slate-500'
                        }`}
                      >
                        Month
                      </button>
                      <button
                        type="button"
                        onClick={() => setCategoryScope('yearly')}
                        className={`px-2.5 py-1 rounded-md cursor-pointer ${
                          categoryScope === 'yearly' ? 'bg-white dark:bg-slate-900 text-indigo-600 shadow-xs' : 'text-slate-500'
                        }`}
                      >
                        Year
                      </button>
                    </div>
                  </div>
                  <CategoryDonutChart
                    items={
                      categoryScope === 'monthly'
                        ? dashboard.categoryBreakdown || []
                        : dashboard.yearlyCategoryBreakdown || []
                    }
                    currencySymbol={currency}
                  />
                </div>

                {/* Chart 4: Monthly Financial Overview Comparison */}
                <div className="lg:col-span-6 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs">
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Monthly Financial Overview ({getMonthName(selectedMonth)} {selectedYear})
                  </h2>
                  <p className="text-[11px] text-slate-500 mb-4">
                    Accrued recognition vs actual cash disbursements.
                  </p>
                  <OverviewComparisonChart monthly={monthly} currencySymbol={currency} />
                </div>
              </div>

              {/* Recent Activity Tables */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3">
                    Recent School Expenses
                  </h3>
                  {(dashboard.recentExpenses || []).length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center">No expenses recorded yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                      {dashboard.recentExpenses.map((e) => (
                        <div key={e.id} className="py-2 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-slate-800 dark:text-slate-100 truncate">{e.title}</p>
                            <p className="text-[10px] text-slate-500">
                              {e.expenseDate} • {e.categoryName} • {e.paymentMethod}
                            </p>
                          </div>
                          <span className="font-mono font-extrabold text-slate-900 dark:text-white shrink-0">
                            {formatMoney(e.amount, currency)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-3">
                    Recent Salary Payment Transactions
                  </h3>
                  {(dashboard.recentSalaryTransactions || []).length === 0 ? (
                    <p className="text-xs text-slate-400 py-6 text-center">No salary payments recorded yet.</p>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                      {dashboard.recentSalaryTransactions.map((t) => (
                        <div key={t.id} className="py-2 flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-slate-800 dark:text-slate-100 truncate">
                              {t.employeeName}{' '}
                              {t.type === 'reversal' && (
                                <span className="text-[10px] text-rose-600 uppercase font-extrabold">(Reversal)</span>
                              )}
                            </p>
                            <p className="text-[10px] text-slate-500">
                              {t.paymentDate} • {t.receiptNumber} • {t.paymentMethod}
                            </p>
                          </div>
                          <span
                            className={`font-mono font-extrabold shrink-0 ${
                              t.type === 'reversal' ? 'text-rose-600' : 'text-emerald-700 dark:text-emerald-300'
                            }`}
                          >
                            {formatMoney(t.amount, currency)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ) : null}
        </>
      )}

      {/* TAB 2: RECONCILED FINANCIAL REPORTS */}
      {activeTab === 'reports' && (
        <div className="space-y-4">
          {/* Report Filter Controls */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs space-y-3 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 gap-1">
                {[
                  { id: 'monthly', label: 'Monthly Report' },
                  { id: 'yearly', label: 'Yearly Report' },
                  { id: 'range', label: 'Custom Date Range' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setReportMode(m.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                      reportMode === m.id
                        ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-300 shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {canExport && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportReportCsv}
                    disabled={!reportData}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <Download className="w-3.5 h-3.5" /> Excel CSV
                  </button>
                  <button
                    type="button"
                    onClick={handleExportReportPdf}
                    disabled={!reportData}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                  >
                    <FileText className="w-3.5 h-3.5" /> PDF Report
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl bg-indigo-600 text-white text-xs font-bold cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" /> Print
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {reportMode === 'range' && (
                <>
                  <input
                    type="date"
                    value={fromDate}
                    onChange={(e) => setFromDate(e.target.value)}
                    className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                  <input
                    type="date"
                    value={toDate}
                    onChange={(e) => setToDate(e.target.value)}
                    className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
                  />
                </>
              )}
              <select
                value={reportEmployeeId}
                onChange={(e) => setReportEmployeeId(e.target.value)}
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="all">All Faculty / Staff</option>
                {staffOptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.employeeId || s.designation || 'Staff'})
                  </option>
                ))}
              </select>
              <select
                value={reportCategoryId}
                onChange={(e) => setReportCategoryId(e.target.value)}
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
              >
                <option value="all">All Expense Categories</option>
                {categoryOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {reportError && (
            <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-4 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{reportError}</span>
            </div>
          )}

          {reportLoading && !reportData ? (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-12 text-center text-xs text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-600" />
              Generating reconciled report...
            </div>
          ) : reportData ? (
            <div className="space-y-4">
              {/* Reconciled Totals */}
              <div className="grid grid-cols-2 lg:grid-cols-6 gap-2.5">
                {[
                  ['Salary Recognized', reportData.filteredTotals?.salaryExpenseRecognized, 'text-indigo-700 dark:text-indigo-300'],
                  ['Salary Paid', reportData.filteredTotals?.salaryPaymentsMade, 'text-emerald-700 dark:text-emerald-300'],
                  ['Salary Pending', reportData.filteredTotals?.salaryOutstandingLiability, 'text-amber-700 dark:text-amber-300'],
                  ['Other Expenses', reportData.filteredTotals?.otherSchoolExpenses, 'text-orange-700 dark:text-orange-300'],
                  ['Total Recognized', reportData.filteredTotals?.totalRecognizedExpenses, 'text-slate-900 dark:text-white'],
                  ['Total Cash Paid', reportData.filteredTotals?.totalPaymentsMade, 'text-sky-700 dark:text-sky-300'],
                ].map(([label, val, cls]) => (
                  <div
                    key={label}
                    className="rounded-xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 shadow-xs"
                  >
                    <p className="text-[10px] font-bold uppercase text-slate-400">{label}</p>
                    <p className={`text-sm font-extrabold font-mono mt-1 ${cls}`}>
                      {formatMoney(val, currency)}
                    </p>
                  </div>
                ))}
              </div>

              {/* Attendance Rollup Strip */}
              {reportData.attendanceTotals && (
                <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                    Faculty Attendance Rollup
                  </h3>
                  <div className="flex flex-wrap gap-3 text-xs">
                    <span>Staff: <strong>{reportData.attendanceTotals.staffCount}</strong></span>
                    {reportData.attendanceTotals.workingDays !== null && (
                      <span>Working Days: <strong>{reportData.attendanceTotals.workingDays}</strong></span>
                    )}
                    <span className="text-emerald-600">Present: <strong>{reportData.attendanceTotals.present}</strong></span>
                    <span className="text-amber-600">Late: <strong>{reportData.attendanceTotals.late}</strong></span>
                    <span className="text-sky-600">Half Day: <strong>{reportData.attendanceTotals.halfDay}</strong></span>
                    <span className="text-rose-600">Absent: <strong>{reportData.attendanceTotals.absent}</strong></span>
                    <span className="text-indigo-600">Leave: <strong>{reportData.attendanceTotals.leave}</strong></span>
                  </div>
                </div>
              )}

              {/* Reconciled Payroll Table */}
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Payroll Register ({(reportData.payrollRows || []).length})
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/70 text-[10px] font-bold uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
                        <th className="py-2.5 px-4">Period</th>
                        <th className="py-2.5 px-4">Employee</th>
                        <th className="py-2.5 px-4">Approval</th>
                        <th className="py-2.5 px-4">Payment</th>
                        <th className="py-2.5 px-4 text-right">Net Payable</th>
                        <th className="py-2.5 px-4 text-right">Paid</th>
                        <th className="py-2.5 px-4 text-right">Balance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {(reportData.payrollRows || []).length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-6 text-center text-slate-400">
                            No payroll records in selected period.
                          </td>
                        </tr>
                      ) : (
                        reportData.payrollRows.map((p) => (
                          <tr key={p.id}>
                            <td className="py-2.5 px-4 whitespace-nowrap">{getMonthName(p.month).slice(0, 3)} {p.year}</td>
                            <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-100">
                              {p.employeeName} <span className="text-[10px] text-slate-400">({p.employeeCode || p.designation})</span>
                            </td>
                            <td className="py-2.5 px-4 uppercase text-[10px] font-bold">{p.approvalStatus}</td>
                            <td className="py-2.5 px-4 uppercase text-[10px] font-bold">{String(p.paymentStatus || '').replace('_', ' ')}</td>
                            <td className="py-2.5 px-4 text-right font-mono font-bold">{formatMoney(p.netPayableSalary, currency)}</td>
                            <td className="py-2.5 px-4 text-right font-mono text-emerald-600 font-bold">{formatMoney(p.amountPaid, currency)}</td>
                            <td className="py-2.5 px-4 text-right font-mono text-amber-600 font-bold">{formatMoney(p.remainingBalance, currency)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Reconciled Expenses Table */}
              <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                  <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Other School Expenses ({(reportData.expenseRows || []).length})
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-50 dark:bg-slate-800/70 text-[10px] font-bold uppercase text-slate-500 border-b border-slate-200 dark:border-slate-800">
                        <th className="py-2.5 px-4">Date</th>
                        <th className="py-2.5 px-4">Voucher #</th>
                        <th className="py-2.5 px-4">Title</th>
                        <th className="py-2.5 px-4">Category</th>
                        <th className="py-2.5 px-4">Vendor</th>
                        <th className="py-2.5 px-4">Method</th>
                        <th className="py-2.5 px-4 text-right">Amount</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {(reportData.expenseRows || []).length === 0 ? (
                        <tr>
                          <td colSpan={7} className="py-6 text-center text-slate-400">
                            No active school expenses in selected period.
                          </td>
                        </tr>
                      ) : (
                        reportData.expenseRows.map((e) => (
                          <tr key={e.id}>
                            <td className="py-2.5 px-4 whitespace-nowrap">{e.expenseDate}</td>
                            <td className="py-2.5 px-4 font-mono text-[11px]">{e.voucherNumber}</td>
                            <td className="py-2.5 px-4 font-semibold text-slate-800 dark:text-slate-100">{e.title}</td>
                            <td className="py-2.5 px-4">{e.categoryName}</td>
                            <td className="py-2.5 px-4">{e.vendorName || '—'}</td>
                            <td className="py-2.5 px-4">{e.paymentMethod}</td>
                            <td className="py-2.5 px-4 text-right font-mono font-bold">{formatMoney(e.amount, currency)}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
export default FinanceDashboardView;
