'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  AlertCircle,
  Banknote,
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  History,
  Loader2,
  Play,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Settings2,
  Wallet,
  X,
} from 'lucide-react';
import { apiRequest } from '../../services/apiClient';
import { useSchoolData } from '../../context/SchoolDataContext';
import { SchoolLogo } from '../../components/shared/SchoolLogo';
import {
  MONTH_OPTIONS,
  PAYMENT_METHOD_OPTIONS,
  formatMoney,
  getMonthName,
  downloadExcelCsv,
  exportSalarySlipPdf,
  exportTablePdf,
} from '../../services/hrFinanceExports';

function statusBadge(status) {
  if (status === 'paid') {
    return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300';
  }
  if (status === 'partially_paid') {
    return 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300';
  }
  return 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300';
}

export function PayrollManagementView({ currentRole }) {
  const { activeSchool, schools, showToast, canAccessModule } = useSchoolData();
  const isSuperAdmin = currentRole === 'super-admin';
  const isTeacher = currentRole === 'teacher';

  const canManage =
    canAccessModule('payroll', 'create') ||
    canAccessModule('payroll', 'edit') ||
    canAccessModule('payroll', 'manage');
  const canApprove = canAccessModule('payroll', 'approve');
  const canExportPayroll = canAccessModule('payroll', 'export');
  const isSelfServiceTeacher = isTeacher && !canManage && !canApprove;

  const activeSchoolsList = useMemo(
    () => (schools || []).filter((s) => s.status !== 'deleted'),
    [schools]
  );

  const [selectedSchoolId, setSelectedSchoolId] = useState(
    activeSchool?.id || activeSchoolsList[0]?.id || ''
  );

  useEffect(() => {
    if (!isSuperAdmin && activeSchool?.id) setSelectedSchoolId(activeSchool.id);
    else if (isSuperAdmin && !selectedSchoolId && activeSchoolsList.length > 0) {
      setSelectedSchoolId(activeSchoolsList[0].id);
    }
  }, [isSuperAdmin, activeSchool?.id, selectedSchoolId, activeSchoolsList]);

  const targetSchool = useMemo(
    () => activeSchoolsList.find((s) => s.id === selectedSchoolId) || activeSchool,
    [activeSchoolsList, selectedSchoolId, activeSchool]
  );

  const now = new Date();
  const [activeTab, setActiveTab] = useState(isSelfServiceTeacher ? 'history' : 'payroll');
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [statusFilter, setStatusFilter] = useState('all');

  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [payrolls, setPayrolls] = useState([]);
  const [summary, setSummary] = useState(null);
  const [currencySymbol, setCurrencySymbol] = useState('Rs.');
  const [structures, setStructures] = useState([]);
  const [settings, setSettings] = useState(null);

  // History tab
  const [historyEmpId, setHistoryEmpId] = useState('');
  const [historyPayrolls, setHistoryPayrolls] = useState([]);

  // Modals
  const [editPayroll, setEditPayroll] = useState(null);
  const [payModalPayroll, setPayModalPayroll] = useState(null);
  const [payForm, setPayForm] = useState({
    amount: '',
    paymentDate: now.toISOString().slice(0, 10),
    paymentMethod: 'Bank Transfer',
    transactionReference: '',
    remarks: '',
  });
  const [slipPayroll, setSlipPayroll] = useState(null);
  const [editStruct, setEditStruct] = useState(null);

  const canPay =
    canApprove ||
    (canManage && currentRole !== 'principal') ||
    (currentRole === 'principal' && settings?.permissions?.principalCanRecordPayments === true);

  const loadSettings = useCallback(async () => {
    if (!selectedSchoolId || isSelfServiceTeacher) return;
    const qs = isSuperAdmin ? `?schoolId=${encodeURIComponent(selectedSchoolId)}` : '';
    const res = await apiRequest(`/api/hr/settings${qs}`);
    if (res.ok && res.data?.settings) {
      setSettings(res.data.settings);
      setCurrencySymbol(res.data.settings.currencySymbol || 'Rs.');
    }
  }, [selectedSchoolId, isSuperAdmin, isSelfServiceTeacher]);

  const loadPayroll = useCallback(async () => {
    if (!selectedSchoolId && !isSelfServiceTeacher) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const qs = new URLSearchParams({ month: String(month), year: String(year) });
      if (isSuperAdmin && selectedSchoolId) qs.set('schoolId', selectedSchoolId);
      if (statusFilter !== 'all') qs.set('paymentStatus', statusFilter);
      const res = await apiRequest(`/api/hr/payroll?${qs.toString()}`);
      if (!res.ok) {
        setErrorMsg(res.error || 'Failed to load payroll records.');
        setPayrolls([]);
        return;
      }
      setPayrolls(res.data.payrolls || []);
      setSummary(res.data.summary || null);
      setCurrencySymbol(res.data.currencySymbol || 'Rs.');
    } finally {
      setLoading(false);
    }
  }, [selectedSchoolId, month, year, statusFilter, isSuperAdmin, isSelfServiceTeacher]);

  const loadStructures = useCallback(async () => {
    if (!selectedSchoolId || isSelfServiceTeacher) return;
    setLoading(true);
    try {
      const qs = isSuperAdmin ? `?schoolId=${encodeURIComponent(selectedSchoolId)}` : '';
      const res = await apiRequest(`/api/hr/salary-structures${qs}`);
      if (res.ok && res.data) {
        setStructures(res.data.structures || []);
      }
    } finally {
      setLoading(false);
    }
  }, [selectedSchoolId, isSuperAdmin, isSelfServiceTeacher]);

  const loadHistory = useCallback(async () => {
    if (!selectedSchoolId && !isSelfServiceTeacher) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const qs = new URLSearchParams({ allPeriods: 'true' });
      if (isSuperAdmin && selectedSchoolId) qs.set('schoolId', selectedSchoolId);
      if (!isSelfServiceTeacher && historyEmpId) qs.set('employeeId', historyEmpId);
      const res = await apiRequest(`/api/hr/payroll?${qs.toString()}`);
      if (!res.ok) {
        setErrorMsg(res.error || 'Failed to load salary history.');
        return;
      }
      setHistoryPayrolls(res.data.payrolls || []);
      setCurrencySymbol(res.data.currencySymbol || 'Rs.');
      if (res.data.message) setErrorMsg(res.data.message);
    } finally {
      setLoading(false);
    }
  }, [selectedSchoolId, historyEmpId, isSuperAdmin, isSelfServiceTeacher]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  useEffect(() => {
    if (activeTab === 'payroll') void loadPayroll();
    if (activeTab === 'structures') void loadStructures();
    if (activeTab === 'history') {
      if (!isSelfServiceTeacher && structures.length === 0) void loadStructures();
      void loadHistory();
    }
  }, [activeTab, loadPayroll, loadStructures, loadHistory, isSelfServiceTeacher, structures.length]);

  const handleGeneratePayroll = async () => {
    setBusy(true);
    try {
      const res = await apiRequest('/api/hr/payroll', {
        method: 'POST',
        body: JSON.stringify({
          ...(isSuperAdmin ? { schoolId: selectedSchoolId } : {}),
          month,
          year,
        }),
      });
      if (!res.ok) {
        showToast({ type: 'error', message: 'Payroll generation failed', description: res.error });
        return;
      }
      showToast({ type: 'success', message: 'Payroll Generation Complete', description: res.data.message });
      await loadPayroll();
    } finally {
      setBusy(false);
    }
  };

  const handleApproveAll = async () => {
    setBusy(true);
    try {
      const res = await apiRequest('/api/hr/payroll', {
        method: 'POST',
        body: JSON.stringify({
          ...(isSuperAdmin ? { schoolId: selectedSchoolId } : {}),
          action: 'approve_all',
          month,
          year,
        }),
      });
      if (!res.ok) {
        showToast({ type: 'error', message: 'Approval failed', description: res.error });
        return;
      }
      showToast({
        type: 'success',
        message: `Approved ${res.data.approvedCount} payroll record(s)`,
        description: 'Recognized as salary expense for this period.',
      });
      await loadPayroll();
    } finally {
      setBusy(false);
    }
  };

  const handleSavePayrollEdit = async (e, approveNow = false) => {
    if (e) e.preventDefault();
    if (!editPayroll) return;
    setBusy(true);
    try {
      const res = await apiRequest(`/api/hr/payroll/${editPayroll.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          ...(isSuperAdmin ? { schoolId: selectedSchoolId } : {}),
          salaryType: editPayroll.salaryType,
          basicSalary: Number(editPayroll.basicSalary) || 0,
          allowances: Number(editPayroll.allowances) || 0,
          bonuses: Number(editPayroll.bonuses) || 0,
          overtime: Number(editPayroll.overtime) || 0,
          attendanceDeduction: Number(editPayroll.attendanceDeduction) || 0,
          deductions: Number(editPayroll.deductions) || 0,
          advanceAdjustment: Number(editPayroll.advanceAdjustment) || 0,
          otherAdjustment: Number(editPayroll.otherAdjustment) || 0,
          adjustmentRemarks: editPayroll.adjustmentRemarks || '',
          ...(approveNow ? { approvalStatus: 'approved' } : {}),
        }),
      });
      if (!res.ok) {
        showToast({ type: 'error', message: 'Update failed', description: res.error });
        return;
      }
      showToast({
        type: 'success',
        message: approveNow ? 'Payroll updated & approved' : 'Payroll adjustments saved',
      });
      setEditPayroll(null);
      await loadPayroll();
    } finally {
      setBusy(false);
    }
  };

  const handleRecordPayment = async (e) => {
    e.preventDefault();
    if (!payModalPayroll) return;
    const amt = Number(payForm.amount);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast({ type: 'error', message: 'Enter a valid payment amount greater than zero.' });
      return;
    }
    setBusy(true);
    try {
      const res = await apiRequest(`/api/hr/payroll/${payModalPayroll.id}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          ...(isSuperAdmin ? { schoolId: selectedSchoolId } : {}),
          amount: amt,
          paymentDate: payForm.paymentDate,
          paymentMethod: payForm.paymentMethod,
          transactionReference: payForm.transactionReference,
          remarks: payForm.remarks,
        }),
      });
      if (!res.ok) {
        showToast({ type: 'error', message: 'Payment rejected', description: res.error });
        return;
      }
      showToast({
        type: 'success',
        message: `Recorded payment of ${formatMoney(amt, currencySymbol)}`,
        description: `Remaining balance: ${formatMoney(res.data.payroll.remainingBalance, currencySymbol)} (${res.data.payroll.paymentStatus.replace('_', ' ')})`,
      });
      setPayModalPayroll(null);
      await loadPayroll();
      if (activeTab === 'history') await loadHistory();
    } finally {
      setBusy(false);
    }
  };

  const handleReverseTx = async (tx) => {
    setBusy(true);
    try {
      const res = await apiRequest(`/api/hr/payroll/transactions/${tx.id}/reverse`, {
        method: 'POST',
        body: JSON.stringify({
          ...(isSuperAdmin ? { schoolId: selectedSchoolId } : {}),
          reason: 'Authorized reversal correction from payslip ledger',
        }),
      });
      if (!res.ok) {
        showToast({ type: 'error', message: 'Reversal failed', description: res.error });
        return;
      }
      showToast({ type: 'warning', message: 'Payment transaction reversed (audit entry recorded).' });
      // Reload payslip details
      const slipRes = await apiRequest(
        `/api/hr/payroll/${tx.payrollId}${isSuperAdmin ? `?schoolId=${encodeURIComponent(selectedSchoolId)}` : ''}`
      );
      if (slipRes.ok && slipRes.data?.payroll) setSlipPayroll(slipRes.data.payroll);
      await loadPayroll();
    } finally {
      setBusy(false);
    }
  };

  const handleSaveStructure = async (e) => {
    e.preventDefault();
    if (!editStruct) return;
    setBusy(true);
    try {
      const res = await apiRequest('/api/hr/salary-structures', {
        method: 'POST',
        body: JSON.stringify({
          ...(isSuperAdmin ? { schoolId: selectedSchoolId } : {}),
          ...editStruct,
          basicSalary: Number(editStruct.basicSalary) || 0,
          allowances: Number(editStruct.allowances) || 0,
          defaultBonus: Number(editStruct.defaultBonus) || 0,
          defaultDeductions: Number(editStruct.defaultDeductions) || 0,
          advanceBalance: Number(editStruct.advanceBalance) || 0,
          defaultAdvanceDeduction: Number(editStruct.defaultAdvanceDeduction) || 0,
        }),
      });
      if (!res.ok) {
        showToast({ type: 'error', message: 'Could not save salary profile', description: res.error });
        return;
      }
      showToast({ type: 'success', message: `Salary structure saved for ${editStruct.employeeName}` });
      setEditStruct(null);
      await loadStructures();
    } finally {
      setBusy(false);
    }
  };

  const handleSavePolicy = async () => {
    if (!settings) return;
    setBusy(true);
    try {
      const res = await apiRequest('/api/hr/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          ...(isSuperAdmin ? { schoolId: selectedSchoolId } : {}),
          currencyCode: settings.currencyCode,
          currencySymbol: settings.currencySymbol,
          salaryPolicy: settings.salaryPolicy,
        }),
      });
      if (!res.ok) {
        showToast({ type: 'error', message: 'Failed to save salary policy', description: res.error });
        return;
      }
      setSettings(res.data.settings);
      setCurrencySymbol(res.data.settings.currencySymbol || 'Rs.');
      showToast({ type: 'success', message: 'Salary calculation policy saved.' });
    } finally {
      setBusy(false);
    }
  };

  const handleExportPayrollPdf = () => {
    exportTablePdf({
      filename: `Payroll_${year}_${String(month).padStart(2, '0')}`,
      school: targetSchool,
      title: 'Monthly Payroll & Salary Sheet',
      subtitle: `${getMonthName(month)} ${year}`,
      landscape: true,
      summaryCards: [
        { label: 'Employees', value: String(summary?.employeeCount ?? 0) },
        { label: 'Approved Payable', value: formatMoney(summary?.approvedPayable ?? 0, currencySymbol) },
        { label: 'Total Paid', value: formatMoney(summary?.totalPaid ?? 0, currencySymbol) },
        { label: 'Outstanding', value: formatMoney(summary?.totalRemaining ?? 0, currencySymbol) },
      ],
      headers: ['Emp ID', 'Employee', 'Basic', 'Allow.', 'Bonus/OT', 'Deduct.', 'Net Payable', 'Paid', 'Balance', 'Status'],
      rows: payrolls.map((p) => [
        p.employeeCode || '—',
        p.employeeName,
        formatMoney(p.basicSalary, currencySymbol),
        formatMoney(p.allowances, currencySymbol),
        formatMoney((p.bonuses || 0) + (p.overtime || 0), currencySymbol),
        formatMoney(p.totalDeductions, currencySymbol),
        formatMoney(p.netPayableSalary, currencySymbol),
        formatMoney(p.amountPaid, currencySymbol),
        formatMoney(p.remainingBalance, currencySymbol),
        `${p.approvalStatus === 'draft' ? 'DRAFT / ' : ''}${String(p.paymentStatus).replace('_', ' ').toUpperCase()}`,
      ]),
    });
  };

  const handleExportPayrollExcel = () => {
    downloadExcelCsv(
      `Payroll_${year}_${String(month).padStart(2, '0')}.csv`,
      ['Slip #', 'Employee ID', 'Name', 'Designation', 'Department', 'Month', 'Year', 'Basic', 'Allowances', 'Bonuses', 'Overtime', 'Attendance Deduction', 'Deductions', 'Advance Adj', 'Net Payable', 'Amount Paid', 'Remaining Balance', 'Approval', 'Payment Status'],
      payrolls.map((p) => [
        p.slipNumber, p.employeeCode, p.employeeName, p.designation, p.department, p.month, p.year, p.basicSalary, p.allowances, p.bonuses, p.overtime, p.attendanceDeduction, p.deductions, p.advanceAdjustment, p.netPayableSalary, p.amountPaid, p.remainingBalance, p.approvalStatus, p.paymentStatus,
      ])
    );
  };

  return (
    <div className="p-4 sm:p-6 space-y-5 max-w-[1400px] mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Wallet className="w-5 h-5 text-indigo-600" />
            {isSelfServiceTeacher ? 'My Salary & Payslips' : 'Salary & Payroll Management'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {isSelfServiceTeacher
              ? 'View your personal month-wise salary breakdown, payments, and download printable payslips.'
              : 'Policy-driven monthly payroll generation, partial & full salary payment ledger, and printable payslips.'}
          </p>
        </div>

        {isSuperAdmin && (
          <select
            value={selectedSchoolId}
            onChange={(e) => setSelectedSchoolId(e.target.value)}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
          >
            {activeSchoolsList.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        )}
      </div>

      {/* Sub-tabs */}
      {!isSelfServiceTeacher && (
        <div className="flex flex-wrap items-center gap-1 border-b border-slate-200 dark:border-slate-800 print:hidden">
          {[
            { id: 'payroll', label: 'Monthly Payroll', icon: Banknote },
            { id: 'structures', label: 'Salary Structures', icon: FileText },
            { id: 'history', label: 'Salary History & Slips', icon: History },
            ...(canAccessModule('payroll', 'manage') ? [{ id: 'policy', label: 'Salary Policy', icon: Settings2 }] : []),
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold border-b-2 cursor-pointer ${
                  active
                    ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                    : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>
      )}

      {errorMsg && (
        <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* TAB 1: MONTHLY PAYROLL */}
      {activeTab === 'payroll' && !isSelfServiceTeacher && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Month</label>
                <select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                  {MONTH_OPTIONS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Year</label>
                <input type="number" value={year} onChange={(e) => setYear(Number(e.target.value))} className="w-20 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Payment Status</label>
                <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                  <option value="all">All Statuses</option>
                  <option value="unpaid">Unpaid</option>
                  <option value="partially_paid">Partially Paid</option>
                  <option value="paid">Paid</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canManage && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleGeneratePayroll}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-60 cursor-pointer"
                >
                  {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                  Generate Payroll
                </button>
              )}
              {canApprove && (summary?.draftCount || 0) > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleApproveAll}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Approve All ({summary.draftCount})
                </button>
              )}
              {canExportPayroll && (
                <>
                  <button type="button" onClick={handleExportPayrollPdf} className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                    <Download className="w-3.5 h-3.5" /> PDF
                  </button>
                  <button type="button" onClick={handleExportPayrollExcel} className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                    <Download className="w-3.5 h-3.5" /> Excel
                  </button>
                </>
              )}
            </div>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
              <p className="text-[11px] font-medium text-slate-500">Approved Salary Payable</p>
              <p className="text-lg font-bold text-slate-900 dark:text-white mt-1">{formatMoney(summary?.approvedPayable ?? 0, currencySymbol)}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">{summary?.approvedCount ?? 0} approved • {summary?.draftCount ?? 0} draft</p>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
              <p className="text-[11px] font-medium text-slate-500">Total Salaries Paid</p>
              <p className="text-lg font-bold text-emerald-600 mt-1">{formatMoney(summary?.totalPaid ?? 0, currencySymbol)}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">{summary?.paidCount ?? 0} fully paid • {summary?.partiallyPaidCount ?? 0} partial</p>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
              <p className="text-[11px] font-medium text-slate-500">Outstanding Liability</p>
              <p className="text-lg font-bold text-amber-600 mt-1">{formatMoney(summary?.totalRemaining ?? 0, currencySymbol)}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">{summary?.unpaidCount ?? 0} unpaid</p>
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4">
              <p className="text-[11px] font-medium text-slate-500">Draft (Unapproved)</p>
              <p className="text-lg font-bold text-slate-600 dark:text-slate-300 mt-1">{formatMoney(summary?.draftPayable ?? 0, currencySymbol)}</p>
              <p className="text-[10px] text-slate-400 mt-0.5">Not yet recognized as expense</p>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Employee</th>
                    <th className="px-2.5 py-2.5 font-semibold">Attendance</th>
                    <th className="px-2.5 py-2.5 font-semibold">Basic</th>
                    <th className="px-2.5 py-2.5 font-semibold">+Allow/Bonus</th>
                    <th className="px-2.5 py-2.5 font-semibold">-Deduct</th>
                    <th className="px-2.5 py-2.5 font-semibold">Net Payable</th>
                    <th className="px-2.5 py-2.5 font-semibold">Paid</th>
                    <th className="px-2.5 py-2.5 font-semibold">Balance</th>
                    <th className="px-2.5 py-2.5 font-semibold">Status</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {loading ? (
                    <tr><td colSpan={10} className="py-12 text-center"><Loader2 className="w-5 h-5 animate-spin mx-auto text-indigo-600" /></td></tr>
                  ) : payrolls.length === 0 ? (
                    <tr><td colSpan={10} className="py-12 text-center text-slate-400">No payroll generated for {getMonthName(month)} {year}. Click "Generate Payroll" above.</td></tr>
                  ) : (
                    payrolls.map((p) => {
                      const att = p.attendanceSummary || {};
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                          <td className="px-4 py-2.5">
                            <div className="font-semibold text-slate-900 dark:text-white">{p.employeeName}</div>
                            <div className="text-[11px] text-slate-500 font-mono">{p.employeeCode} • {p.designation}</div>
                          </td>
                          <td className="px-2.5 py-2.5 text-[11px]">
                            <span className="text-emerald-600 font-semibold">{att.presentDays ?? 0}P</span> /{' '}
                            <span className="text-rose-600">{att.absentDays ?? 0}A</span> /{' '}
                            <span className="text-amber-600">{att.lateDays ?? 0}L</span>
                            <div className="text-[10px] text-slate-400">{att.attendancePercentage ?? 0}% of {att.totalWorkingDays ?? 0}d</div>
                          </td>
                          <td className="px-2.5 py-2.5">{formatMoney(p.basicSalary, currencySymbol)}</td>
                          <td className="px-2.5 py-2.5 text-emerald-600">+{formatMoney((p.allowances || 0) + (p.bonuses || 0) + (p.overtime || 0), currencySymbol)}</td>
                          <td className="px-2.5 py-2.5 text-rose-600">-{formatMoney(p.totalDeductions, currencySymbol)}</td>
                          <td className="px-2.5 py-2.5 font-bold text-slate-900 dark:text-white">{formatMoney(p.netPayableSalary, currencySymbol)}</td>
                          <td className="px-2.5 py-2.5 text-emerald-700 dark:text-emerald-400 font-semibold">
                            {formatMoney(p.amountPaid, currencySymbol)}
                            {p.transactionCount > 0 && <div className="text-[10px] text-slate-400">{p.transactionCount} tx</div>}
                          </td>
                          <td className="px-2.5 py-2.5 font-semibold text-amber-700 dark:text-amber-400">{formatMoney(p.remainingBalance, currencySymbol)}</td>
                          <td className="px-2.5 py-2.5">
                            <div className="flex flex-col gap-1 items-start">
                              <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${statusBadge(p.paymentStatus)}`}>
                                {String(p.paymentStatus).replace('_', ' ')}
                              </span>
                              <span className={`text-[10px] font-semibold ${p.approvalStatus === 'approved' ? 'text-indigo-600' : 'text-slate-400'}`}>
                                {p.approvalStatus === 'approved' ? 'Approved' : 'Draft'}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-2.5 text-right whitespace-nowrap space-x-1">
                            {canManage && (
                              <button
                                type="button"
                                onClick={() => setEditPayroll({ ...p })}
                                className="px-2 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] font-medium hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                              >
                                {p.approvalStatus === 'draft' ? 'Review / Approve' : 'Adjust'}
                              </button>
                            )}
                            {canPay && p.approvalStatus === 'approved' && p.remainingBalance > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPayModalPayroll(p);
                                  setPayForm({
                                    amount: String(p.remainingBalance),
                                    paymentDate: new Date().toISOString().slice(0, 10),
                                    paymentMethod: 'Bank Transfer',
                                    transactionReference: '',
                                    remarks: '',
                                  });
                                }}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Pay
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setSlipPayroll(p)}
                              className="px-2 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-[11px] font-medium hover:bg-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                            >
                              Payslip
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SALARY STRUCTURES */}
      {activeTab === 'structures' && !isSelfServiceTeacher && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-700">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Employee</th>
                  <th className="px-3 py-2.5 font-semibold">Mode</th>
                  <th className="px-3 py-2.5 font-semibold">Basic Salary</th>
                  <th className="px-3 py-2.5 font-semibold">Allowances</th>
                  <th className="px-3 py-2.5 font-semibold">Default Bonus</th>
                  <th className="px-3 py-2.5 font-semibold">Deductions</th>
                  <th className="px-3 py-2.5 font-semibold">Advance Bal.</th>
                  <th className="px-3 py-2.5 font-semibold">Est. Net</th>
                  {canManage && <th className="px-4 py-2.5 font-semibold text-right">Edit</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {structures.map((s) => (
                  <tr key={s.employeeId}>
                    <td className="px-4 py-2.5">
                      <div className="font-semibold">{s.employeeName}</div>
                      <div className="text-[11px] text-slate-500 font-mono">{s.employeeCode} • {s.designation}</div>
                    </td>
                    <td className="px-3 py-2.5">{s.salaryType === 'per_day' ? 'Per Day' : 'Fixed Monthly'}</td>
                    <td className="px-3 py-2.5 font-semibold">{formatMoney(s.basicSalary, currencySymbol)}</td>
                    <td className="px-3 py-2.5 text-emerald-600">{formatMoney(s.allowances, currencySymbol)}</td>
                    <td className="px-3 py-2.5 text-emerald-600">{formatMoney(s.defaultBonus, currencySymbol)}</td>
                    <td className="px-3 py-2.5 text-rose-600">{formatMoney(s.defaultDeductions, currencySymbol)}</td>
                    <td className="px-3 py-2.5 text-amber-600">{formatMoney(s.advanceBalance, currencySymbol)}</td>
                    <td className="px-3 py-2.5 font-bold">{formatMoney(s.estimatedNet, currencySymbol)}</td>
                    {canManage && (
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => setEditStruct({ ...s })}
                          className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: SALARY HISTORY & PAYSLIPS */}
      {activeTab === 'history' && (
        <div className="space-y-4">
          {!isSelfServiceTeacher && (
            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <label className="text-xs font-semibold text-slate-600 dark:text-slate-300">Filter Employee:</label>
                <select
                  value={historyEmpId}
                  onChange={(e) => setHistoryEmpId(e.target.value)}
                  className="px-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                >
                  <option value="">All Employees</option>
                  {structures.map((s) => (
                    <option key={s.employeeId} value={s.employeeId}>{s.employeeName} ({s.employeeCode})</option>
                  ))}
                </select>
              </div>
              <button type="button" onClick={() => void loadHistory()} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </button>
            </div>
          )}

          <div className="space-y-3">
            {loading ? (
              <div className="py-12 text-center"><Loader2 className="w-5 h-5 animate-spin mx-auto text-indigo-600" /></div>
            ) : historyPayrolls.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 py-12 text-center text-xs text-slate-400">
                No salary history records found.
              </div>
            ) : (
              historyPayrolls.map((p) => (
                <div key={p.id} className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-slate-900 dark:text-white">
                        {p.employeeName} — {getMonthName(p.month)} {p.year}
                      </div>
                      <div className="text-[11px] text-slate-500 font-mono">
                        {p.slipNumber} • {p.employeeCode} • {p.designation}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[11px] font-semibold uppercase ${statusBadge(p.paymentStatus)}`}>
                        {String(p.paymentStatus).replace('_', ' ')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSlipPayroll(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" /> View Slip
                      </button>
                      {canExportPayroll && (
                        <button
                          type="button"
                          onClick={() => exportSalarySlipPdf(p, targetSchool, currencySymbol)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700 cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5" /> PDF
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-xs bg-slate-50 dark:bg-slate-800/50 rounded-lg p-2.5">
                    <div><span className="text-slate-500">Payable:</span> <strong className="ml-1">{formatMoney(p.netPayableSalary, currencySymbol)}</strong></div>
                    <div><span className="text-slate-500">Paid:</span> <strong className="ml-1 text-emerald-600">{formatMoney(p.amountPaid, currencySymbol)}</strong></div>
                    <div><span className="text-slate-500">Balance:</span> <strong className="ml-1 text-amber-600">{formatMoney(p.remainingBalance, currencySymbol)}</strong></div>
                  </div>
                  {(p.transactions || []).length > 0 && (
                    <div className="overflow-x-auto">
                      <table className="w-full text-[11px] text-left">
                        <thead className="text-slate-500 border-b border-slate-100 dark:border-slate-800">
                          <tr>
                            <th className="py-1.5 pr-3">Receipt #</th>
                            <th className="py-1.5 pr-3">Date</th>
                            <th className="py-1.5 pr-3">Type</th>
                            <th className="py-1.5 pr-3">Method</th>
                            <th className="py-1.5 pr-3">Reference</th>
                            <th className="py-1.5 pr-3">Amount</th>
                            <th className="py-1.5">Recorded By</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                          {p.transactions.map((t) => (
                            <tr key={t.id} className={t.type === 'reversal' ? 'text-rose-600' : ''}>
                              <td className="py-1.5 pr-3 font-mono">{t.receiptNumber}</td>
                              <td className="py-1.5 pr-3">{t.paymentDate}</td>
                              <td className="py-1.5 pr-3 capitalize">{t.type}</td>
                              <td className="py-1.5 pr-3">{t.paymentMethod}</td>
                              <td className="py-1.5 pr-3 text-slate-500">{t.transactionReference || t.remarks || '—'}</td>
                              <td className="py-1.5 pr-3 font-semibold">{formatMoney(t.amount, currencySymbol)}</td>
                              <td className="py-1.5 text-slate-500">{t.recordedBy || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: SALARY POLICY */}
      {activeTab === 'policy' && settings && canAccessModule('payroll', 'manage') && (
        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-5 max-w-2xl space-y-4 text-xs">
          <div>
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">School Salary & Deduction Policy</h2>
            <p className="text-slate-500 mt-0.5">
              Absences are never deducted automatically unless you explicitly enable the corresponding rule below.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Default Calculation Mode</label>
              <select
                value={settings.salaryPolicy.defaultCalculationMode}
                onChange={(e) => setSettings({ ...settings, salaryPolicy: { ...settings.salaryPolicy, defaultCalculationMode: e.target.value } })}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="fixed_monthly">Fixed Monthly Salary</option>
                <option value="per_day">Per-Day Salary Calculation</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Per-Day Divisor</label>
              <select
                value={settings.salaryPolicy.perDayDivisorMode}
                onChange={(e) => setSettings({ ...settings, salaryPolicy: { ...settings.salaryPolicy, perDayDivisorMode: e.target.value } })}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              >
                <option value="working_days">Actual School Working Days</option>
                <option value="calendar_days">Calendar Days in Month</option>
                <option value="fixed_30">Fixed 30 Days</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Currency Symbol</label>
              <input
                value={settings.currencySymbol}
                onChange={(e) => setSettings({ ...settings, currencySymbol: e.target.value })}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Paid Approved Leaves / Month</label>
              <input
                type="number"
                min="0"
                max="31"
                value={settings.salaryPolicy.freePaidLeavesPerMonth}
                onChange={(e) => setSettings({ ...settings, salaryPolicy: { ...settings.salaryPolicy, freePaidLeavesPerMonth: Number(e.target.value) || 0 } })}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Half-Day Deduction Ratio (0–1)</label>
              <input
                type="number"
                min="0"
                max="1"
                step="0.1"
                value={settings.salaryPolicy.halfDayDeductionRatio}
                onChange={(e) => setSettings({ ...settings, salaryPolicy: { ...settings.salaryPolicy, halfDayDeductionRatio: Number(e.target.value) || 0 } })}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Late Marks = 1 Absent (0=Off)</label>
              <input
                type="number"
                min="0"
                max="31"
                value={settings.salaryPolicy.lateToAbsentThreshold}
                onChange={(e) => setSettings({ ...settings, salaryPolicy: { ...settings.salaryPolicy, lateToAbsentThreshold: Number(e.target.value) || 0 } })}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
              />
            </div>
          </div>

          <div className="space-y-2 pt-2">
            {[
              ['deductUnapprovedAbsences', 'Deduct salary for unapproved absences'],
              ['deductApprovedLeaves', 'Deduct approved leaves exceeding monthly free limit'],
              ['deductHalfDays', 'Apply half-day deductions using configured ratio'],
            ].map(([k, label]) => (
              <label key={k} className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(settings.salaryPolicy[k])}
                  onChange={(e) => setSettings({ ...settings, salaryPolicy: { ...settings.salaryPolicy, [k]: e.target.checked } })}
                  className="rounded border-slate-300 text-indigo-600"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={handleSavePolicy}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold cursor-pointer"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            Save Salary Policy
          </button>
        </div>
      )}

      {/* REVIEW / ADJUST PAYROLL MODAL */}
      {editPayroll && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-lg shadow-2xl">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold">{editPayroll.employeeName}</h3>
                <p className="text-[11px] text-slate-500">{getMonthName(editPayroll.month)} {editPayroll.year} • {editPayroll.employeeCode}</p>
              </div>
              <button type="button" onClick={() => setEditPayroll(null)} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={(e) => void handleSavePayrollEdit(e, false)} className="p-5 grid grid-cols-2 gap-3 text-xs">
              {[
                ['basicSalary', 'Basic Salary'],
                ['allowances', 'Allowances'],
                ['bonuses', 'Bonuses'],
                ['overtime', 'Overtime'],
                ['attendanceDeduction', 'Attendance Deduction'],
                ['deductions', 'Other Deductions'],
                ['advanceAdjustment', 'Advance Adjustment'],
                ['otherAdjustment', 'Manual Adj (+/-)'],
              ].map(([k, label]) => (
                <div key={k}>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">{label}</label>
                  <input
                    type="number"
                    step="0.01"
                    min={k === 'otherAdjustment' ? undefined : '0'}
                    value={editPayroll[k] ?? 0}
                    onChange={(e) => setEditPayroll({ ...editPayroll, [k]: e.target.value })}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                  />
                </div>
              ))}
              <div className="col-span-2">
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Adjustment Remarks</label>
                <input
                  value={editPayroll.adjustmentRemarks || ''}
                  onChange={(e) => setEditPayroll({ ...editPayroll, adjustmentRemarks: e.target.value })}
                  placeholder="Reason for bonus, deduction, or manual override..."
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950"
                />
              </div>
              <div className="col-span-2 bg-slate-50 dark:bg-slate-800/60 rounded-lg p-3 flex items-center justify-between">
                <span className="font-semibold text-slate-600 dark:text-slate-300">Calculated Preview (Verified on Server)</span>
                <span className="text-sm font-bold text-indigo-600">
                  {formatMoney(
                    Math.max(
                      0,
                      (Number(editPayroll.basicSalary) || 0) +
                        (Number(editPayroll.allowances) || 0) +
                        (Number(editPayroll.bonuses) || 0) +
                        (Number(editPayroll.overtime) || 0) -
                        (Number(editPayroll.attendanceDeduction) || 0) -
                        (Number(editPayroll.deductions) || 0) -
                        (Number(editPayroll.advanceAdjustment) || 0) +
                        (Number(editPayroll.otherAdjustment) || 0)
                    ),
                    currencySymbol
                  )}
                </span>
              </div>
              <div className="col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setEditPayroll(null)} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">Cancel</button>
                <button type="submit" disabled={busy} className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-700 text-white font-semibold cursor-pointer">Save Draft</button>
                {canApprove && (
                  <button type="button" disabled={busy} onClick={() => void handleSavePayrollEdit(null, true)} className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer">
                    Save & Approve
                  </button>
                )}
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RECORD SALARY PAYMENT MODAL (Supports Full & Partial Payments) */}
      {payModalPayroll && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md shadow-2xl">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold">Record Salary Payment</h3>
                <p className="text-[11px] text-slate-500">{payModalPayroll.employeeName} • {getMonthName(payModalPayroll.month)} {payModalPayroll.year}</p>
              </div>
              <button type="button" onClick={() => setPayModalPayroll(null)} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleRecordPayment} className="p-5 space-y-3 text-xs">
              <div className="grid grid-cols-3 gap-2 bg-slate-50 dark:bg-slate-800/60 p-3 rounded-lg text-center">
                <div>
                  <div className="text-[10px] text-slate-500">Payable</div>
                  <div className="font-bold">{formatMoney(payModalPayroll.netPayableSalary, currencySymbol)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Paid So Far</div>
                  <div className="font-bold text-emerald-600">{formatMoney(payModalPayroll.amountPaid, currencySymbol)}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">Remaining</div>
                  <div className="font-bold text-amber-600">{formatMoney(payModalPayroll.remainingBalance, currencySymbol)}</div>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Payment Amount (Full or Partial) *</label>
                <input
                  type="number"
                  required
                  min="0.01"
                  max={payModalPayroll.remainingBalance}
                  step="0.01"
                  value={payForm.amount}
                  onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 font-semibold"
                />
                <div className="flex gap-2 mt-1.5">
                  <button type="button" onClick={() => setPayForm({ ...payForm, amount: String(Math.round(payModalPayroll.remainingBalance / 2)) })} className="text-[10px] text-indigo-600 hover:underline cursor-pointer">50% Partial</button>
                  <button type="button" onClick={() => setPayForm({ ...payForm, amount: String(payModalPayroll.remainingBalance) })} className="text-[10px] text-emerald-600 hover:underline cursor-pointer">Full Remaining Balance</button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Payment Date *</label>
                  <input type="date" required value={payForm.paymentDate} onChange={(e) => setPayForm({ ...payForm, paymentDate: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
                </div>
                <div>
                  <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Payment Method *</label>
                  <select value={payForm.paymentMethod} onChange={(e) => setPayForm({ ...payForm, paymentMethod: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                    {PAYMENT_METHOD_OPTIONS.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Transaction Reference / Cheque #</label>
                <input value={payForm.transactionReference} onChange={(e) => setPayForm({ ...payForm, transactionReference: e.target.value })} placeholder="TXN-123456" className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Payment Remarks</label>
                <input value={payForm.remarks} onChange={(e) => setPayForm({ ...payForm, remarks: e.target.value })} placeholder="e.g. First installment" className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <p className="text-[10px] text-slate-500">
                Appends a new immutable transaction record. Reduces outstanding salary liability without double-counting expenses.
              </p>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setPayModalPayroll(null)} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">Cancel</button>
                <button type="submit" disabled={busy} className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold cursor-pointer">
                  {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Confirm Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT SALARY STRUCTURE MODAL */}
      {editStruct && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-lg shadow-2xl">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-bold">Salary Structure — {editStruct.employeeName}</h3>
              <button type="button" onClick={() => setEditStruct(null)} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <form onSubmit={handleSaveStructure} className="p-5 grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold mb-1">Calculation Mode</label>
                <select value={editStruct.salaryType} onChange={(e) => setEditStruct({ ...editStruct, salaryType: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                  <option value="fixed_monthly">Fixed Monthly</option>
                  <option value="per_day">Per-Day Rate</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold mb-1">Preferred Method</label>
                <select value={editStruct.preferredPaymentMethod || 'Cash'} onChange={(e) => setEditStruct({ ...editStruct, preferredPaymentMethod: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950">
                  {PAYMENT_METHOD_OPTIONS.map((m) => <option key={m} value={m}>{m}</option>)}
                </select>
              </div>
              {[
                ['basicSalary', 'Basic Monthly Salary'],
                ['allowances', 'Monthly Allowances'],
                ['defaultBonus', 'Default Monthly Bonus'],
                ['defaultDeductions', 'Default Deductions'],
                ['advanceBalance', 'Total Advance Balance'],
                ['defaultAdvanceDeduction', 'Monthly Advance Deduction'],
              ].map(([k, label]) => (
                <div key={k}>
                  <label className="block font-semibold mb-1">{label}</label>
                  <input type="number" min="0" step="0.01" value={editStruct[k] ?? 0} onChange={(e) => setEditStruct({ ...editStruct, [k]: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
                </div>
              ))}
              <div>
                <label className="block font-semibold mb-1">Bank Name</label>
                <input value={editStruct.bankName || ''} onChange={(e) => setEditStruct({ ...editStruct, bankName: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div>
                <label className="block font-semibold mb-1">Account / IBAN</label>
                <input value={editStruct.bankAccountNumber || ''} onChange={(e) => setEditStruct({ ...editStruct, bankAccountNumber: e.target.value })} className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950" />
              </div>
              <div className="col-span-2 flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setEditStruct(null)} className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">Cancel</button>
                <button type="submit" disabled={busy} className="px-4 py-1.5 rounded-lg bg-indigo-600 text-white font-semibold cursor-pointer">Save Profile</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PRINTABLE SALARY SLIP MODAL */}
      {slipPayroll && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-2xl shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3 bg-slate-900 text-white print:hidden">
              <span className="text-xs font-bold">Salary Slip Preview — {slipPayroll.slipNumber}</span>
              <div className="flex items-center gap-2">
                {canExportPayroll && (
                  <>
                    <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white/15 hover:bg-white/25 text-xs cursor-pointer"><Printer className="w-3.5 h-3.5" /> Print</button>
                    <button type="button" onClick={() => exportSalarySlipPdf(slipPayroll, targetSchool, currencySymbol)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-indigo-500 hover:bg-indigo-600 text-xs font-semibold cursor-pointer"><Download className="w-3.5 h-3.5" /> PDF</button>
                  </>
                )}
                <button type="button" onClick={() => setSlipPayroll(null)} className="p-1 rounded hover:bg-white/20 cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
            </div>
            <div className="p-6 space-y-5 text-xs bg-white text-slate-900">
              <div className="flex items-center justify-between border-b-2 border-slate-900 pb-4">
                <div className="flex items-center gap-3">
                  <SchoolLogo school={targetSchool} schoolName={targetSchool?.name || 'SchoolPro'} size="md" className="w-12 h-12" />
                  <div>
                    <h2 className="text-base font-extrabold text-slate-900">{targetSchool?.name || 'SchoolPro'}</h2>
                    <p className="text-[11px] text-slate-500">{[targetSchool?.campusName, targetSchool?.contactPhone, targetSchool?.address].filter(Boolean).join(' • ')}</p>
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-bold tracking-wider uppercase text-indigo-700">Salary Payslip</div>
                  <div className="font-semibold">{getMonthName(slipPayroll.month)} {slipPayroll.year}</div>
                  <div className="text-[10px] font-mono text-slate-500">{slipPayroll.slipNumber}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                <div><span className="text-slate-500">Employee:</span> <strong className="ml-1">{slipPayroll.employeeName}</strong></div>
                <div><span className="text-slate-500">Employee ID:</span> <strong className="ml-1 font-mono">{slipPayroll.employeeCode}</strong></div>
                <div><span className="text-slate-500">Designation:</span> <strong className="ml-1">{slipPayroll.designation}</strong></div>
                <div><span className="text-slate-500">Department:</span> <strong className="ml-1">{slipPayroll.department}</strong></div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <div className="bg-emerald-50 text-emerald-900 font-bold px-3 py-1.5 border-b border-slate-200">Earnings</div>
                  <div className="p-3 space-y-1.5">
                    <div className="flex justify-between"><span>Basic Salary</span><span>{formatMoney(slipPayroll.basicSalary, currencySymbol)}</span></div>
                    <div className="flex justify-between"><span>Allowances</span><span>{formatMoney(slipPayroll.allowances, currencySymbol)}</span></div>
                    <div className="flex justify-between"><span>Bonuses</span><span>{formatMoney(slipPayroll.bonuses, currencySymbol)}</span></div>
                    <div className="flex justify-between"><span>Overtime</span><span>{formatMoney(slipPayroll.overtime, currencySymbol)}</span></div>
                    {Number(slipPayroll.otherAdjustment) !== 0 && (
                      <div className="flex justify-between"><span>Other Adjustment</span><span>{formatMoney(slipPayroll.otherAdjustment, currencySymbol)}</span></div>
                    )}
                    <div className="flex justify-between font-bold pt-1.5 border-t border-slate-200"><span>Gross Salary</span><span>{formatMoney(slipPayroll.grossSalary, currencySymbol)}</span></div>
                  </div>
                </div>
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <div className="bg-rose-50 text-rose-900 font-bold px-3 py-1.5 border-b border-slate-200">Deductions</div>
                  <div className="p-3 space-y-1.5">
                    <div className="flex justify-between"><span>Attendance Deduction</span><span>{formatMoney(slipPayroll.attendanceDeduction, currencySymbol)}</span></div>
                    <div className="flex justify-between"><span>Standard Deductions</span><span>{formatMoney(slipPayroll.deductions, currencySymbol)}</span></div>
                    <div className="flex justify-between"><span>Advance Adjustment</span><span>{formatMoney(slipPayroll.advanceAdjustment, currencySymbol)}</span></div>
                    <div className="flex justify-between font-bold pt-1.5 border-t border-slate-200"><span>Total Deductions</span><span>{formatMoney(slipPayroll.totalDeductions, currencySymbol)}</span></div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="p-3 rounded-lg border border-indigo-200 bg-indigo-50/60">
                  <div className="text-[10px] font-bold text-indigo-700 uppercase">Net Payable</div>
                  <div className="text-base font-extrabold text-indigo-950">{formatMoney(slipPayroll.netPayableSalary, currencySymbol)}</div>
                </div>
                <div className="p-3 rounded-lg border border-emerald-200 bg-emerald-50/60">
                  <div className="text-[10px] font-bold text-emerald-700 uppercase">Total Paid</div>
                  <div className="text-base font-extrabold text-emerald-900">{formatMoney(slipPayroll.amountPaid, currencySymbol)}</div>
                </div>
                <div className="p-3 rounded-lg border border-amber-200 bg-amber-50/60">
                  <div className="text-[10px] font-bold text-amber-700 uppercase">Remaining Balance</div>
                  <div className="text-base font-extrabold text-amber-900">{formatMoney(slipPayroll.remainingBalance, currencySymbol)}</div>
                </div>
              </div>

              <div>
                <h4 className="font-bold text-slate-800 mb-1.5">Payment Transaction Ledger</h4>
                {(slipPayroll.transactions || []).length === 0 ? (
                  <p className="text-slate-500 italic">No payment transactions recorded yet.</p>
                ) : (
                  <table className="w-full text-[11px] border border-slate-200">
                    <thead className="bg-slate-100">
                      <tr>
                        <th className="px-2 py-1.5 text-left">Receipt #</th>
                        <th className="px-2 py-1.5 text-left">Date</th>
                        <th className="px-2 py-1.5 text-left">Method</th>
                        <th className="px-2 py-1.5 text-left">Ref</th>
                        <th className="px-2 py-1.5 text-right">Amount</th>
                        {canManage && <th className="px-2 py-1.5 text-right print:hidden">Action</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {slipPayroll.transactions.map((t) => (
                        <tr key={t.id} className={t.type === 'reversal' ? 'bg-rose-50 text-rose-700' : ''}>
                          <td className="px-2 py-1.5 font-mono">{t.receiptNumber}</td>
                          <td className="px-2 py-1.5">{t.paymentDate}</td>
                          <td className="px-2 py-1.5">{t.paymentMethod}</td>
                          <td className="px-2 py-1.5">{t.transactionReference || t.remarks || '—'}</td>
                          <td className="px-2 py-1.5 text-right font-semibold">{formatMoney(t.amount, currencySymbol)}</td>
                          {canManage && (
                            <td className="px-2 py-1.5 text-right print:hidden">
                              {t.type === 'payment' && !t.isReversed ? (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => void handleReverseTx(t)}
                                  className="inline-flex items-center gap-0.5 text-[10px] text-rose-600 hover:underline cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" /> Reverse
                                </button>
                              ) : (
                                <span className="text-[10px] text-slate-400">{t.isReversed ? 'Reversed' : 'Reversal'}</span>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="grid grid-cols-3 gap-6 pt-10 text-center text-[11px] text-slate-500">
                <div className="border-t border-slate-400 pt-1.5">Employee Signature</div>
                <div className="border-t border-slate-400 pt-1.5">Accountant / Prepared By</div>
                <div className="border-t border-slate-400 pt-1.5">Authorized Signature</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
