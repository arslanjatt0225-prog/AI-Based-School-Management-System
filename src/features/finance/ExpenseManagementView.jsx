'use client';

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  AlertCircle,
  Ban,
  Building2,
  CalendarDays,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileText,
  History,
  Image as ImageIcon,
  Loader2,
  Plus,
  Printer,
  Receipt,
  RefreshCw,
  Search,
  Tag,
  Trash2,
  Upload,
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
  exportExpenseVoucherPdf,
  exportTablePdf,
} from '../../services/hrFinanceExports';

const MAX_RECEIPT_BYTES = 500 * 1024;
const ALLOWED_RECEIPT_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];

function generateIdempotencyKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `exp-${crypto.randomUUID()}`;
  }
  return `exp-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function getTodayIso() {
  return new Date().toISOString().slice(0, 10);
}

const EMPTY_FORM = {
  title: '',
  categoryId: '',
  amount: '',
  expenseDate: getTodayIso(),
  paymentMethod: 'Cash',
  vendorName: '',
  invoiceNumber: '',
  description: '',
  remarks: '',
  receiptImageUrl: '',
  editReason: '',
};

export function ExpenseManagementView({ currentRole }) {
  const { activeSchool, schools, showToast, canAccessModule } = useSchoolData();
  const isSuperAdmin = currentRole === 'super-admin';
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
  const [period, setPeriod] = useState('monthly'); // daily | monthly | yearly | range | all
  const [selectedDate, setSelectedDate] = useState(getTodayIso());
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [fromDate, setFromDate] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-01`);
  const [toDate, setToDate] = useState(getTodayIso());
  const [filterCategoryId, setFilterCategoryId] = useState('all');
  const [filterVendor, setFilterVendor] = useState('all');
  const [filterMethod, setFilterMethod] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [includeVoided, setIncludeVoided] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [expenses, setExpenses] = useState([]);
  const [categories, setCategories] = useState([]);
  const [totals, setTotals] = useState({ count: 0, totalAmount: 0, voidedCount: 0 });
  const [byCategory, setByCategory] = useState([]);
  const [byVendor, setByVendor] = useState([]);
  const [byMethod, setByMethod] = useState([]);
  const [currencySymbol, setCurrencySymbol] = useState('Rs.');
  const [rollupView, setRollupView] = useState('category'); // category | vendor | method

  // Add / Edit modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [idempotencyKey, setIdempotencyKey] = useState('');
  const [receiptFileName, setReceiptFileName] = useState('');
  const [receiptError, setReceiptError] = useState('');
  const [saving, setSaving] = useState(false);
  const fileInputRef = useRef(null);

  // Inline custom category creation
  const [showNewCat, setShowNewCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('#0D9488');
  const [creatingCat, setCreatingCat] = useState(false);

  // Voucher viewer modal
  const [voucherExpense, setVoucherExpense] = useState(null);

  // Soft-void modal
  const [voidTarget, setVoidTarget] = useState(null);
  const [voidReason, setVoidReason] = useState('');
  const [voiding, setVoiding] = useState(false);

  const canCreate = canAccessModule('expenses', 'create');
  const canEdit = canAccessModule('expenses', 'edit');
  const canDelete = canAccessModule('expenses', 'delete');
  const canExport = canAccessModule('expenses', 'export');

  const yearOptions = useMemo(() => {
    const cy = new Date().getFullYear();
    return [cy - 2, cy - 1, cy, cy + 1];
  }, []);

  const periodSubtitle = useMemo(() => {
    if (period === 'daily') return `Daily • ${selectedDate}`;
    if (period === 'monthly') return `${getMonthName(selectedMonth)} ${selectedYear}`;
    if (period === 'yearly') return `Year ${selectedYear}`;
    if (period === 'range') return `${fromDate} to ${toDate}`;
    return 'All Recorded Expenses';
  }, [period, selectedDate, selectedMonth, selectedYear, fromDate, toDate]);

  const loadExpenses = useCallback(async () => {
    if (!selectedSchoolId) {
      setExpenses([]);
      setCategories([]);
      setTotals({ count: 0, totalAmount: 0, voidedCount: 0 });
      return;
    }
    setLoading(true);
    setErrorMsg('');
    try {
      const qs = new URLSearchParams();
      qs.set('period', period);
      if (period === 'daily') qs.set('date', selectedDate);
      if (period === 'monthly') {
        qs.set('month', String(selectedMonth));
        qs.set('year', String(selectedYear));
      }
      if (period === 'yearly') qs.set('year', String(selectedYear));
      if (period === 'range') {
        qs.set('from', fromDate);
        qs.set('to', toDate);
      }
      if (filterCategoryId !== 'all') qs.set('categoryId', filterCategoryId);
      if (filterVendor !== 'all') qs.set('vendor', filterVendor);
      if (filterMethod !== 'all') qs.set('paymentMethod', filterMethod);
      if (searchQuery.trim()) qs.set('q', searchQuery.trim());
      if (includeVoided) qs.set('includeVoided', 'true');
      if (isSuperAdmin) qs.set('schoolId', selectedSchoolId);

      const res = await apiRequest(`/api/finance/expenses?${qs.toString()}`);
      if (!res.ok) {
        setErrorMsg(res.error || 'Unable to load school expenses.');
        setExpenses([]);
        return;
      }
      const d = res.data || {};
      setExpenses(d.expenses || []);
      setCategories(d.categories || []);
      setTotals(d.totals || { count: 0, totalAmount: 0, voidedCount: 0 });
      setByCategory(d.byCategory || []);
      setByVendor(d.byVendor || []);
      setByMethod(d.byMethod || []);
      setCurrencySymbol(d.currencySymbol || 'Rs.');
    } catch (err) {
      setErrorMsg(err?.message || 'Unable to load school expenses.');
    } finally {
      setLoading(false);
    }
  }, [
    selectedSchoolId,
    period,
    selectedDate,
    selectedMonth,
    selectedYear,
    fromDate,
    toDate,
    filterCategoryId,
    filterVendor,
    filterMethod,
    searchQuery,
    includeVoided,
    isSuperAdmin,
  ]);

  useEffect(() => {
    void loadExpenses();
  }, [loadExpenses]);

  const vendorOptions = useMemo(() => {
    const set = new Set();
    byVendor.forEach((v) => {
      if (v.vendorName && v.vendorName !== 'Unspecified Vendor') set.add(v.vendorName);
    });
    expenses.forEach((e) => {
      if (e.vendorName) set.add(e.vendorName);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [byVendor, expenses]);

  const selectedFormCategory = useMemo(
    () => categories.find((c) => c.id === form.categoryId) || null,
    [categories, form.categoryId]
  );

  const openAddModal = () => {
    const defaultCat = categories.find((c) => !c.isSalarySystemCategory) || categories[0];
    setEditingExpense(null);
    setForm({
      ...EMPTY_FORM,
      categoryId: defaultCat?.id || '',
      expenseDate: period === 'daily' ? selectedDate : getTodayIso(),
    });
    setIdempotencyKey(generateIdempotencyKey());
    setReceiptFileName('');
    setReceiptError('');
    setShowNewCat(false);
    setNewCatName('');
    setIsModalOpen(true);
  };

  const openEditModal = (exp) => {
    setEditingExpense(exp);
    setForm({
      title: exp.title || '',
      categoryId: exp.categoryId || '',
      amount: String(exp.amount ?? ''),
      expenseDate: exp.expenseDate || getTodayIso(),
      paymentMethod: exp.paymentMethod || 'Cash',
      vendorName: exp.vendorName || '',
      invoiceNumber: exp.invoiceNumber || '',
      description: exp.description || '',
      remarks: exp.remarks || '',
      receiptImageUrl: exp.receiptImageUrl || '',
      editReason: '',
    });
    setIdempotencyKey('');
    setReceiptFileName(exp.receiptImageUrl ? 'Attached receipt image' : '');
    setReceiptError('');
    setShowNewCat(false);
    setIsModalOpen(true);
  };

  const handleReceiptFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setReceiptError('');
    if (!ALLOWED_RECEIPT_TYPES.includes(file.type)) {
      setReceiptError('Only PNG, JPG, JPEG, or WebP receipt images are allowed.');
      return;
    }
    if (file.size > MAX_RECEIPT_BYTES) {
      setReceiptError(
        `File size (${Math.round(file.size / 1024)} KB) exceeds the 500 KB limit. Please compress or resize the receipt.`
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      setForm((prev) => ({ ...prev, receiptImageUrl: result }));
      setReceiptFileName(`${file.name} (${Math.max(1, Math.round(file.size / 1024))} KB)`);
    };
    reader.onerror = () => {
      setReceiptError('Failed to read selected receipt image.');
    };
    reader.readAsDataURL(file);
  };

  const handleCreateCustomCategory = async () => {
    const trimmed = newCatName.trim();
    if (!trimmed) {
      showToast({ type: 'error', message: 'Enter a category name first.' });
      return;
    }
    setCreatingCat(true);
    try {
      const res = await apiRequest('/api/finance/categories', {
        method: 'POST',
        body: JSON.stringify({
          name: trimmed,
          color: newCatColor,
          ...(isSuperAdmin ? { schoolId: selectedSchoolId } : {}),
        }),
      });
      if (!res.ok) {
        showToast({ type: 'error', message: res.error || 'Failed to add category.' });
        return;
      }
      const created = res.data?.category;
      if (created) {
        setCategories((prev) => [...prev, created]);
        setForm((prev) => ({ ...prev, categoryId: created.id }));
      }
      setNewCatName('');
      setShowNewCat(false);
      showToast({ type: 'success', message: `Category "${trimmed}" added.` });
    } catch (err) {
      showToast({ type: 'error', message: err?.message || 'Failed to add category.' });
    } finally {
      setCreatingCat(false);
    }
  };

  const handleSaveExpense = async (e) => {
    e.preventDefault();
    if (saving) return;

    const amt = Number(form.amount);
    if (!form.title.trim()) {
      showToast({ type: 'error', message: 'Expense title is required.' });
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast({ type: 'error', message: 'Enter a valid amount greater than zero.' });
      return;
    }
    if (!form.categoryId) {
      showToast({ type: 'error', message: 'Select an expense category.' });
      return;
    }
    if (selectedFormCategory?.isSalarySystemCategory) {
      showToast({
        type: 'error',
        message: 'Record faculty salaries in the Salary & Payroll module to prevent double-counting.',
      });
      return;
    }
    if (receiptError) {
      showToast({ type: 'error', message: receiptError });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        categoryId: form.categoryId,
        amount: amt,
        expenseDate: form.expenseDate,
        paymentMethod: form.paymentMethod,
        vendorName: form.vendorName.trim(),
        invoiceNumber: form.invoiceNumber.trim(),
        description: form.description.trim(),
        remarks: form.remarks.trim(),
        receiptImageUrl: form.receiptImageUrl || '',
        ...(isSuperAdmin ? { schoolId: selectedSchoolId } : {}),
      };

      if (editingExpense) {
        const res = await apiRequest(`/api/finance/expenses/${editingExpense.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            ...payload,
            editReason: form.editReason.trim() || 'Updated expense details',
          }),
        });
        if (!res.ok) {
          showToast({ type: 'error', message: res.error || 'Failed to update expense.' });
          return;
        }
        showToast({ type: 'success', message: `Updated voucher ${editingExpense.voucherNumber}.` });
      } else {
        const res = await apiRequest('/api/finance/expenses', {
          method: 'POST',
          body: JSON.stringify({
            ...payload,
            idempotencyKey,
          }),
        });
        if (!res.ok) {
          showToast({ type: 'error', message: res.error || 'Failed to save expense.' });
          return;
        }
        showToast({ type: 'success', message: 'Expense recorded successfully.' });
      }
      setIsModalOpen(false);
      await loadExpenses();
    } catch (err) {
      showToast({ type: 'error', message: err?.message || 'Failed to save expense.' });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmVoid = async () => {
    if (!voidTarget || voiding) return;
    setVoiding(true);
    try {
      const qs = new URLSearchParams();
      if (voidReason.trim()) qs.set('reason', voidReason.trim());
      if (isSuperAdmin) qs.set('schoolId', selectedSchoolId);
      const res = await apiRequest(`/api/finance/expenses/${voidTarget.id}?${qs.toString()}`, {
        method: 'DELETE',
        body: JSON.stringify({
          reason: voidReason.trim() || 'Voided by administrator',
          ...(isSuperAdmin ? { schoolId: selectedSchoolId } : {}),
        }),
      });
      if (!res.ok) {
        showToast({ type: 'error', message: res.error || 'Unable to void expense.' });
        return;
      }
      showToast({ type: 'info', message: `Voucher ${voidTarget.voucherNumber} voided (retained for audit trail).` });
      setVoidTarget(null);
      setVoidReason('');
      if (voucherExpense?.id === voidTarget.id) setVoucherExpense(null);
      await loadExpenses();
    } catch (err) {
      showToast({ type: 'error', message: err?.message || 'Unable to void expense.' });
    } finally {
      setVoiding(false);
    }
  };

  const handleExportCsv = () => {
    const headers = [
      'Voucher #',
      'Date',
      'Title',
      'Category',
      'Vendor',
      'Invoice #',
      'Payment Method',
      'Amount',
      'Status',
      'Recorded By',
      'Remarks',
    ];
    const rows = expenses.map((e) => [
      e.voucherNumber,
      e.expenseDate,
      e.title,
      e.categoryName,
      e.vendorName || '',
      e.invoiceNumber || '',
      e.paymentMethod,
      e.amount,
      e.status,
      e.recordedBy || '',
      e.remarks || '',
    ]);
    downloadExcelCsv(`School_Expenses_${period}_${selectedYear}_${selectedMonth}.csv`, headers, rows);
  };

  const handleExportPdf = () => {
    exportTablePdf({
      filename: `School_Expenses_${period}_${selectedYear}_${selectedMonth}.pdf`,
      school: effectiveSchool,
      title: 'SCHOOL EXPENSE REPORT',
      subtitle: periodSubtitle,
      landscape: true,
      summaryCards: [
        { label: 'Active Expenses', value: String(totals.count) },
        { label: 'Total Amount', value: formatMoney(totals.totalAmount, currencySymbol) },
        { label: 'Categories Used', value: String(byCategory.length) },
        { label: 'Voided Excluded', value: String(totals.voidedCount) },
      ],
      headers: ['Voucher #', 'Date', 'Title', 'Category', 'Vendor', 'Method', 'Amount', 'Status'],
      rows: expenses.map((e) => [
        e.voucherNumber,
        e.expenseDate,
        e.title,
        e.categoryName,
        e.vendorName || '—',
        e.paymentMethod,
        formatMoney(e.amount, currencySymbol),
        String(e.status || 'active').toUpperCase(),
      ]),
      footerNote:
        'Voided vouchers are excluded from Total Amount. Faculty salaries are managed separately in the Payroll module to avoid double-counting.',
    });
  };

  const topCategory = byCategory[0] || null;
  const averageExpense = totals.count > 0 ? totals.totalAmount / totals.count : 0;

  if (isSuperAdmin && activeSchools.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center">
        <Building2 className="w-10 h-10 mx-auto text-slate-400 mb-3" />
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">No Schools Available</h2>
        <p className="text-sm text-slate-500 mt-1">
          Create and approve a school first to view or manage school-specific expenses.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-500 to-orange-500 text-white flex items-center justify-center shadow-md shrink-0">
              <Receipt className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-slate-900 dark:text-white truncate">
                School Expense Management
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Track daily, monthly &amp; yearly school expenses with vouchers, receipt attachments, edit history &amp; audit-safe soft-voids.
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
            <button
              type="button"
              onClick={() => void loadExpenses()}
              className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            {canExport && (
              <>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  disabled={expenses.length === 0}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-50 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Excel CSV</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportPdf}
                  disabled={expenses.length === 0}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-50 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer print:hidden"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print</span>
                </button>
              </>
            )}
            {canCreate && (
              <button
                type="button"
                onClick={openAddModal}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white text-xs font-bold shadow-sm cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Add Expense</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Total Expenses ({periodSubtitle})</span>
            <Wallet className="w-4 h-4 text-rose-500" />
          </div>
          <p className="text-xl font-extrabold text-slate-900 dark:text-white mt-1.5">
            {formatMoney(totals.totalAmount, currencySymbol)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">{totals.count} active voucher(s)</p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Top Expense Category</span>
            <Tag className="w-4 h-4 text-indigo-500" />
          </div>
          <p className="text-base font-extrabold text-slate-900 dark:text-white mt-1.5 truncate">
            {topCategory ? topCategory.categoryName : '—'}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {topCategory ? `${formatMoney(topCategory.amount, currencySymbol)} (${topCategory.count})` : 'No active entries'}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Average Voucher</span>
            <CalendarDays className="w-4 h-4 text-amber-500" />
          </div>
          <p className="text-xl font-extrabold text-slate-900 dark:text-white mt-1.5">
            {formatMoney(averageExpense, currencySymbol)}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">{byVendor.length} vendor(s) in view</p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Voided (Audit Retained)</span>
            <Ban className="w-4 h-4 text-slate-400" />
          </div>
          <p className="text-xl font-extrabold text-slate-900 dark:text-white mt-1.5">
            {totals.voidedCount}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5">Excluded from financial totals</p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs space-y-3 print:hidden">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 dark:bg-slate-800 p-1 gap-1">
            {[
              { id: 'daily', label: 'Daily' },
              { id: 'monthly', label: 'Monthly' },
              { id: 'yearly', label: 'Yearly' },
              { id: 'range', label: 'Date Range' },
              { id: 'all', label: 'All' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPeriod(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                  period === tab.id
                    ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-300 shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {period === 'daily' && (
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100"
              />
            )}
            {period === 'monthly' && (
              <>
                <select
                  value={selectedMonth}
                  onChange={(e) => setSelectedMonth(Number(e.target.value))}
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
                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </>
            )}
            {period === 'yearly' && (
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100"
              >
                {yearOptions.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            )}
            {period === 'range' && (
              <>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100"
                />
              </>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="relative lg:col-span-2">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, voucher #, vendor, invoice..."
              className="w-full h-9 pl-8 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100"
            />
          </div>

          <select
            value={filterCategoryId}
            onChange={(e) => setFilterCategoryId(e.target.value)}
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100"
          >
            <option value="all">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={filterVendor}
            onChange={(e) => setFilterVendor(e.target.value)}
            className="h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100"
          >
            <option value="all">All Vendors</option>
            {vendorOptions.map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-2">
            <select
              value={filterMethod}
              onChange={(e) => setFilterMethod(e.target.value)}
              className="flex-1 h-9 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-800 dark:text-slate-100"
            >
              <option value="all">All Methods</option>
              {PAYMENT_METHOD_OPTIONS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
            <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-slate-600 dark:text-slate-300 shrink-0 cursor-pointer">
              <input
                type="checkbox"
                checked={includeVoided}
                onChange={(e) => setIncludeVoided(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600"
              />
              Voided
            </label>
          </div>
        </div>
      </div>

      {/* Category / Vendor / Payment Method Rollup Strip */}
      {(byCategory.length > 0 || byVendor.length > 0 || byMethod.length > 0) && (
        <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-xs">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Expense Breakdown Summary
            </h2>
            <div className="inline-flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-[11px] font-bold">
              {[
                { id: 'category', label: `Category (${byCategory.length})` },
                { id: 'vendor', label: `Vendor (${byVendor.length})` },
                { id: 'method', label: `Method (${byMethod.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setRollupView(t.id)}
                  className={`px-2.5 py-1 rounded-md cursor-pointer ${
                    rollupView === t.id
                      ? 'bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-300 shadow-xs'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {(rollupView === 'category'
              ? byCategory
              : rollupView === 'vendor'
                ? byVendor
                : byMethod
            )
              .slice(0, 10)
              .map((row, idx) => {
                const label =
                  rollupView === 'category'
                    ? row.categoryName
                    : rollupView === 'vendor'
                      ? row.vendorName
                      : row.paymentMethod;
                const pct = totals.totalAmount > 0 ? Math.round((row.amount / totals.totalAmount) * 100) : 0;
                return (
                  <div
                    key={`${rollupView}-${label}-${idx}`}
                    className="rounded-xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/50 p-2.5"
                  >
                    <p className="text-[11px] font-bold text-slate-700 dark:text-slate-200 truncate" title={label}>
                      {label}
                    </p>
                    <p className="text-sm font-extrabold text-slate-900 dark:text-white mt-0.5">
                      {formatMoney(row.amount, currencySymbol)}
                    </p>
                    <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-500">
                      <span>{row.count} item(s)</span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-1 rounded-full bg-slate-200 dark:bg-slate-700 mt-1 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-indigo-500"
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Error Message */}
      {errorMsg && (
        <div className="rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-xs text-rose-700 dark:text-rose-300 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Expense Ledger Table */}
      <div className="rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Voucher &amp; Date</th>
                <th className="py-3 px-4">Expense Title</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Vendor / Invoice</th>
                <th className="py-3 px-4">Method</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right print:hidden">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500">
                    <Loader2 className="w-5 h-5 animate-spin inline mr-2 text-indigo-500" />
                    Loading school expenses...
                  </td>
                </tr>
              ) : expenses.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center">
                    <Receipt className="w-8 h-8 mx-auto text-slate-300 dark:text-slate-600 mb-2" />
                    <p className="text-sm font-bold text-slate-700 dark:text-slate-200">
                      No expenses recorded for {periodSubtitle}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Use the &ldquo;Add Expense&rdquo; button to record utility bills, supplies, rent, repairs, or other school payments.
                    </p>
                  </td>
                </tr>
              ) : (
                expenses.map((exp) => {
                  const isVoided = exp.status === 'voided';
                  return (
                    <tr
                      key={exp.id}
                      className={`hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition ${
                        isVoided ? 'opacity-60 bg-slate-50/40 dark:bg-slate-900/40' : ''
                      }`}
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono font-bold text-indigo-700 dark:text-indigo-300 text-[11px]">
                          {exp.voucherNumber}
                        </div>
                        <div className="text-[11px] text-slate-500">{exp.expenseDate}</div>
                      </td>
                      <td className="py-3 px-4 max-w-[240px]">
                        <div className={`font-bold text-slate-900 dark:text-white truncate ${isVoided ? 'line-through' : ''}`}>
                          {exp.title}
                        </div>
                        <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-500">
                          {exp.receiptImageUrl && (
                            <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                              <ImageIcon className="w-3 h-3" /> Receipt
                            </span>
                          )}
                          {Array.isArray(exp.editHistory) && exp.editHistory.length > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400 font-semibold">
                              <History className="w-3 h-3" /> {exp.editHistory.length} edit(s)
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 font-semibold text-[11px]">
                          {exp.categoryName}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-slate-800 dark:text-slate-200 font-medium truncate max-w-[160px]">
                          {exp.vendorName || '—'}
                        </div>
                        {exp.invoiceNumber && (
                          <div className="text-[10px] font-mono text-slate-500">Inv: {exp.invoiceNumber}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-slate-700 dark:text-slate-300">
                        {exp.paymentMethod}
                      </td>
                      <td className={`py-3 px-4 whitespace-nowrap text-right font-extrabold ${isVoided ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                        {formatMoney(exp.amount, currencySymbol)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {isVoided ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-rose-100 dark:bg-rose-950/60 text-rose-700 dark:text-rose-300 text-[10px] font-bold uppercase">
                            <Ban className="w-3 h-3" /> Voided
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold uppercase">
                            <CheckCircle2 className="w-3 h-3" /> Active
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-right print:hidden">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setVoucherExpense(exp)}
                            title="View Voucher & Audit History"
                            className="p-1.5 rounded-lg hover:bg-indigo-50 dark:hover:bg-indigo-950/50 text-indigo-600 dark:text-indigo-300 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          {canExport && (
                            <button
                              type="button"
                              onClick={() => exportExpenseVoucherPdf(exp, effectiveSchool, currencySymbol)}
                              title="Download Voucher PDF"
                              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canEdit && !isVoided && (
                            <button
                              type="button"
                              onClick={() => openEditModal(exp)}
                              title="Edit Expense"
                              className="p-1.5 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-950/50 text-amber-600 dark:text-amber-300 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDelete && !isVoided && (
                            <button
                              type="button"
                              onClick={() => {
                                setVoidTarget(exp);
                                setVoidReason('');
                              }}
                              title="Void Expense"
                              className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/50 text-rose-600 dark:text-rose-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Expense Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800 sticky top-0 bg-white dark:bg-slate-900 z-10">
              <div>
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                  {editingExpense ? `Edit Expense — ${editingExpense.voucherNumber}` : 'Record New School Expense'}
                </h2>
                <p className="text-[11px] text-slate-500">
                  {editingExpense ? 'Changes are permanently recorded in the voucher edit history.' : 'Double-submit protection & receipt verification active.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Expense Title *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={180}
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                    placeholder="e.g. Monthly Electricity Bill — WAPDA"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="font-bold text-slate-700 dark:text-slate-200">Category *</label>
                    <button
                      type="button"
                      onClick={() => setShowNewCat((v) => !v)}
                      className="text-[11px] font-bold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                    >
                      {showNewCat ? 'Cancel' : '+ New Category'}
                    </button>
                  </div>
                  <select
                    required
                    value={form.categoryId}
                    onChange={(e) => setForm((p) => ({ ...p, categoryId: e.target.value }))}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    <option value="">Select category...</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}{c.isSalarySystemCategory ? ' (Use Payroll Module)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Amount ({currencySymbol}) *
                  </label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="0.01"
                    value={form.amount}
                    onChange={(e) => setForm((p) => ({ ...p, amount: e.target.value }))}
                    placeholder="0.00"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono font-bold"
                  />
                </div>

                {showNewCat && (
                  <div className="sm:col-span-2 rounded-xl border border-indigo-200 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950/40 p-3 flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      placeholder="Custom category name (e.g. Science Fair)"
                      maxLength={80}
                      className="flex-1 min-w-[180px] h-8 px-2.5 rounded-lg border border-indigo-200 dark:border-indigo-700 bg-white dark:bg-slate-900 text-xs"
                    />
                    <input
                      type="color"
                      value={newCatColor}
                      onChange={(e) => setNewCatColor(e.target.value)}
                      aria-label="Category color"
                      className="w-8 h-8 rounded-lg border border-indigo-200 cursor-pointer"
                    />
                    <button
                      type="button"
                      onClick={() => void handleCreateCustomCategory()}
                      disabled={creatingCat}
                      className="h-8 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-xs cursor-pointer disabled:opacity-50"
                    >
                      {creatingCat ? 'Saving...' : 'Save Category'}
                    </button>
                  </div>
                )}

                {selectedFormCategory?.isSalarySystemCategory && (
                  <div className="sm:col-span-2 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/50 p-3 text-amber-900 dark:text-amber-200 flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">Avoid Double-Counting Faculty Salaries</p>
                      <p className="text-[11px] mt-0.5">
                        Faculty salaries are automatically recognized once when Monthly Payroll is approved. Please record staff salary disbursements in the <strong>Salary &amp; Payroll</strong> module instead.
                      </p>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Expense Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.expenseDate}
                    onChange={(e) => setForm((p) => ({ ...p, expenseDate: e.target.value }))}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Payment Method *
                  </label>
                  <select
                    value={form.paymentMethod}
                    onChange={(e) => setForm((p) => ({ ...p, paymentMethod: e.target.value }))}
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  >
                    {PAYMENT_METHOD_OPTIONS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Vendor / Paid To
                  </label>
                  <input
                    type="text"
                    maxLength={140}
                    value={form.vendorName}
                    onChange={(e) => setForm((p) => ({ ...p, vendorName: e.target.value }))}
                    placeholder="e.g. LESCO / Al-Noor Stationers"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Invoice / Receipt #
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={form.invoiceNumber}
                    onChange={(e) => setForm((p) => ({ ...p, invoiceNumber: e.target.value }))}
                    placeholder="Optional bill reference number"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Description
                  </label>
                  <textarea
                    rows={2}
                    maxLength={600}
                    value={form.description}
                    onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                    placeholder="Itemized details of the expense..."
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Remarks
                  </label>
                  <input
                    type="text"
                    maxLength={400}
                    value={form.remarks}
                    onChange={(e) => setForm((p) => ({ ...p, remarks: e.target.value }))}
                    placeholder="Optional internal note or approval reference"
                    className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white"
                  />
                </div>

                {editingExpense && (
                  <div className="sm:col-span-2">
                    <label className="block font-bold text-amber-700 dark:text-amber-300 mb-1">
                      Reason for Edit (Audit Trail)
                    </label>
                    <input
                      type="text"
                      maxLength={240}
                      value={form.editReason}
                      onChange={(e) => setForm((p) => ({ ...p, editReason: e.target.value }))}
                      placeholder="e.g. Corrected invoice number or bill amount"
                      className="w-full h-9 px-3 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/50 dark:bg-amber-950/30 text-slate-900 dark:text-white"
                    />
                  </div>
                )}

                {/* Receipt Image Upload */}
                <div className="sm:col-span-2">
                  <label className="block font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Receipt / Bill Image (PNG, JPG, WebP — max 500 KB)
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleReceiptFileChange}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 h-9 px-3 rounded-xl border border-dashed border-indigo-400 bg-indigo-50/60 dark:bg-indigo-950/30 text-indigo-700 dark:text-indigo-300 font-semibold cursor-pointer hover:bg-indigo-100/70"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>{form.receiptImageUrl ? 'Replace Receipt' : 'Upload Receipt'}</span>
                    </button>
                    {form.receiptImageUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setForm((p) => ({ ...p, receiptImageUrl: '' }));
                          setReceiptFileName('');
                          setReceiptError('');
                          if (fileInputRef.current) fileInputRef.current.value = '';
                        }}
                        className="text-rose-600 hover:underline font-semibold cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                    {receiptFileName && (
                      <span className="text-[11px] text-slate-500 truncate max-w-[260px]">
                        {receiptFileName}
                      </span>
                    )}
                  </div>
                  {receiptError && (
                    <p className="text-[11px] text-rose-600 mt-1 font-semibold">{receiptError}</p>
                  )}
                  {form.receiptImageUrl && (
                    <div className="mt-2 inline-block rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-1">
                      <img
                        src={form.receiptImageUrl}
                        alt="Receipt preview"
                        className="max-h-36 object-contain rounded-lg"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="h-9 px-4 rounded-xl border border-slate-200 dark:border-slate-700 font-semibold text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || Boolean(selectedFormCategory?.isSalarySystemCategory)}
                  className="inline-flex items-center gap-1.5 h-9 px-5 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-bold shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{editingExpense ? 'Save Changes' : 'Record Expense'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Expense Voucher Modal */}
      {voucherExpense && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-gradient-to-r from-[#141A3B] to-[#273274] text-white rounded-t-2xl">
              <div className="flex items-center gap-3 min-w-0">
                <SchoolLogo school={effectiveSchool} size="sm" className="w-9 h-9 ring-2 ring-white/30" />
                <div className="min-w-0">
                  <p className="text-sm font-extrabold truncate">{effectiveSchool?.name || 'SchoolPro'}</p>
                  <p className="text-[11px] text-indigo-200">
                    {voucherExpense.status === 'voided' ? 'EXPENSE VOUCHER (VOIDED)' : 'EXPENSE PAYMENT VOUCHER'} • {voucherExpense.voucherNumber}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5 print:hidden">
                {canExport && (
                  <>
                    <button
                      type="button"
                      onClick={() => exportExpenseVoucherPdf(voucherExpense, effectiveSchool, currencySymbol)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-bold cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" /> Print
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setVoucherExpense(null)}
                  className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-5 space-y-4 text-xs">
              {voucherExpense.status === 'voided' && (
                <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 p-3 text-rose-800 dark:text-rose-200">
                  <p className="font-bold">VOIDED VOUCHER</p>
                  <p className="text-[11px] mt-0.5">
                    Voided by {voucherExpense.voidedBy || 'Admin'} on {String(voucherExpense.voidedAt || '').slice(0, 10)} — Reason: {voucherExpense.voidReason || 'Not specified'}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4">
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Expense Title</span>
                  <p className="font-bold text-slate-900 dark:text-white mt-0.5">{voucherExpense.title}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Amount</span>
                  <p className="text-base font-extrabold text-indigo-700 dark:text-indigo-300 mt-0.5">
                    {formatMoney(voucherExpense.amount, currencySymbol)}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Category</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">{voucherExpense.categoryName}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Expense Date</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">{voucherExpense.expenseDate}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Payment Method</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">{voucherExpense.paymentMethod}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Vendor / Paid To</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">{voucherExpense.vendorName || '—'}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Invoice / Receipt #</span>
                  <p className="font-mono font-semibold text-slate-800 dark:text-slate-200 mt-0.5">{voucherExpense.invoiceNumber || '—'}</p>
                </div>
                <div>
                  <span className="text-[10px] uppercase font-bold text-slate-400">Recorded By</span>
                  <p className="font-semibold text-slate-800 dark:text-slate-200 mt-0.5">{voucherExpense.recordedBy || '—'}</p>
                </div>
              </div>

              {(voucherExpense.description || voucherExpense.remarks) && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 space-y-1.5">
                  {voucherExpense.description && (
                    <p className="text-slate-700 dark:text-slate-200">{voucherExpense.description}</p>
                  )}
                  {voucherExpense.remarks && (
                    <p className="text-[11px] text-slate-500">
                      <strong>Remarks:</strong> {voucherExpense.remarks}
                    </p>
                  )}
                </div>
              )}

              {voucherExpense.receiptImageUrl && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                    Attached Bill / Receipt Image
                  </p>
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-2 bg-slate-50 dark:bg-slate-800/40 flex justify-center">
                    <img
                      src={voucherExpense.receiptImageUrl}
                      alt="Attached expense receipt"
                      className="max-h-72 object-contain rounded-lg"
                    />
                  </div>
                </div>
              )}

              {Array.isArray(voucherExpense.editHistory) && voucherExpense.editHistory.length > 0 && (
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5 flex items-center gap-1">
                    <History className="w-3.5 h-3.5" /> Edit Audit History ({voucherExpense.editHistory.length})
                  </p>
                  <div className="space-y-1.5">
                    {voucherExpense.editHistory.map((h, i) => (
                      <div
                        key={`hist-${i}`}
                        className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 px-3 py-2 text-[11px]"
                      >
                        <div className="flex items-center justify-between font-semibold text-slate-700 dark:text-slate-200">
                          <span>{h.editedBy || 'Admin'}</span>
                          <span className="font-mono text-[10px] text-slate-400">
                            {String(h.editedAt || '').replace('T', ' ').slice(0, 16)}
                          </span>
                        </div>
                        {h.reason && <p className="text-slate-500 mt-0.5">Reason: {h.reason}</p>}
                        {h.previous && (
                          <p className="text-[10px] text-slate-500 mt-0.5">
                            Previous: {h.previous.title} • {formatMoney(h.previous.amount, currencySymbol)} • {h.previous.categoryName} ({h.previous.paymentMethod})
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-3 gap-6 pt-8 text-center text-[11px] text-slate-500">
                <div className="border-t border-slate-300 dark:border-slate-700 pt-1.5">Received By</div>
                <div className="border-t border-slate-300 dark:border-slate-700 pt-1.5">Prepared By</div>
                <div className="border-t border-slate-300 dark:border-slate-700 pt-1.5">Approved By</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Soft-Void Confirmation Modal */}
      {voidTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl w-full max-w-md p-5 space-y-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-100 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center shrink-0">
                <Ban className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Void Expense Voucher?
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  <strong>{voidTarget.voucherNumber}</strong> ({voidTarget.title} — {formatMoney(voidTarget.amount, currencySymbol)}) will be marked <strong>Voided</strong> and excluded from all totals while preserving the audit trail.
                </p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                Reason for Voiding
              </label>
              <input
                type="text"
                maxLength={240}
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="e.g. Duplicate entry or cancelled vendor invoice"
                className="w-full h-9 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs text-slate-900 dark:text-white"
              />
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="h-9 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmVoid()}
                disabled={voiding}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold disabled:opacity-50 cursor-pointer"
              >
                {voiding && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Confirm Void</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
export default ExpenseManagementView;
