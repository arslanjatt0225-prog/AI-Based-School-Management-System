'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  Search,
  Plus,
  RefreshCw,
  CheckCircle2,
  XCircle,
  PauseCircle,
  PlayCircle,
  CreditCard,
  Clock,
  AlertTriangle,
  ShieldAlert,
  Building2,
  KeyRound,
  Edit,
  Trash2,
  UserPlus,
  UserCheck,
  UserX,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Phone,
  X,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { apiRequest } from '../../services/apiClient';
import {
  BILLING_CYCLES,
  MAIN_ADMIN_CONTACT,
  computeEffectiveSubscriptionStatus,
  computeRemainingDays,
  computeExpiryForCycle,
  formatBillingCycleLabel,
  toIsoDate,
} from '../../lib/subscriptionUtils';

const PAYMENT_METHODS = ['Bank Transfer', 'JazzCash', 'EasyPaisa', 'Cash', 'Card', 'Online', 'Cheque'];
const ROLE_OPTIONS = [
  { value: 'school-admin', label: 'School Admin' },
  { value: 'principal', label: 'Principal' },
  { value: 'teacher', label: 'Teacher' },
  { value: 'parent', label: 'Parent' },
  { value: 'super-admin', label: 'Main Admin' },
];
const CREATABLE_ROLE_OPTIONS = ROLE_OPTIONS.filter((r) => r.value !== 'super-admin');

export function SubscriptionControlPanel({
  schools,
  nonDeletedSchools,
  subscriptions,
  subscriptionPlans,
  subscriptionHistory,
  platformSettings,
  getSchoolSubscription,
  renderStatusPill,
  updatePlatformSettings,
  extendSchoolSubscription,
  performSubscriptionAction,
  onSelectSchool,
  onOpenConfigure,
  onOpenExtend,
  onRefreshBootstrap,
  showToast,
}) {
  const [payments, setPayments] = useState([]);
  const [paymentsLoading, setPaymentsLoading] = useState(false);
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('all');
  const [paymentModalOpen, setPaymentModalOpen] = useState(false);
  const [paymentModalSchool, setPaymentModalSchool] = useState(null);
  const [sweeping, setSweeping] = useState(false);
  const [busyId, setBusyId] = useState(null);

  // Search, filters, sorting, pagination for subscriptions table
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [planFilter, setPlanFilter] = useState('all');
  const [cycleFilter, setCycleFilter] = useState('all');
  const [sortBy, setSortBy] = useState('expiryDate');
  const [sortDir, setSortDir] = useState('asc');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const loadPayments = useCallback(async () => {
    setPaymentsLoading(true);
    const res = await apiRequest('/api/super-admin/payments');
    if (res.ok && res.data?.payments) {
      setPayments(res.data.payments);
    }
    setPaymentsLoading(false);
  }, []);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const warningDays = Number(platformSettings?.expiryWarningDays ?? 14);

  // Enriched rows for KPIs, filtering, sorting
  const rows = useMemo(() => {
    return nonDeletedSchools.map((sch) => {
      const sub = getSchoolSubscription(sch.id);
      const effectiveStatus = computeEffectiveSubscriptionStatus(sub, sch.status, warningDays);
      const remaining = sub ? computeRemainingDays(sub.expiryDate || sub.endDate) : 365;
      return {
        school: sch,
        sub,
        effectiveStatus,
        remaining,
        expiryDate: sub?.expiryDate || sub?.endDate || '',
        billingCycle: String(sub?.billingCycle || 'annual').toLowerCase(),
        planId: sub?.planId || sch.planId || '',
        planName: sub?.planName || sch.subscriptionPlan || 'Standard',
        amountPaid: Number(sub?.amountPaid || 0),
      };
    });
  }, [nonDeletedSchools, getSchoolSubscription, warningDays]);

  const kpis = useMemo(() => {
    const active = rows.filter((r) => r.effectiveStatus === 'active' || r.effectiveStatus === 'trial' || r.effectiveStatus === 'expiring_soon').length;
    const expired = rows.filter((r) => r.effectiveStatus === 'expired' || r.effectiveStatus === 'cancelled').length;
    const expiringSoon = rows.filter((r) => r.remaining >= 0 && r.remaining <= 30 && r.effectiveStatus !== 'suspended' && r.effectiveStatus !== 'expired' && r.effectiveStatus !== 'cancelled').length;
    const suspended = rows.filter((r) => r.school.status === 'suspended' || r.effectiveStatus === 'suspended').length;
    const pendingPayments = payments.filter((p) => p.status === 'pending').length;
    return { total: rows.length, active, expired, expiringSoon, pendingPayments, suspended };
  }, [rows, payments]);

  const upcomingExpiries = useMemo(() => {
    return rows
      .filter((r) => r.expiryDate && r.effectiveStatus !== 'suspended' && r.remaining >= 0 && r.remaining <= 45)
      .sort((a, b) => a.remaining - b.remaining)
      .slice(0, 5);
  }, [rows]);

  const recentRenewals = useMemo(() => {
    return (subscriptionHistory || [])
      .filter((h) => ['renew', 'extended', 'complimentary_extension', 'payment_confirmed', 'activate', 'plan_changed'].includes(h.action))
      .slice(0, 5);
  }, [subscriptionHistory]);

  const filteredRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = rows.filter((r) => {
      if (q) {
        const hay = [r.school.name, r.school.code, r.school.contactEmail, r.planName, r.billingCycle]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (statusFilter !== 'all') {
        if (statusFilter === 'active' && !['active', 'trial'].includes(r.effectiveStatus)) return false;
        else if (statusFilter === 'expired' && !['expired', 'cancelled'].includes(r.effectiveStatus)) return false;
        else if (statusFilter === 'expiring_soon' && !(r.remaining >= 0 && r.remaining <= 30 && r.effectiveStatus !== 'expired' && r.effectiveStatus !== 'suspended')) return false;
        else if (statusFilter === 'suspended' && r.effectiveStatus !== 'suspended' && r.school.status !== 'suspended') return false;
        else if (statusFilter === 'pending' && r.school.status !== 'pending' && r.sub?.status !== 'pending') return false;
      }
      if (planFilter !== 'all' && r.planId !== planFilter && r.planName.toLowerCase() !== planFilter.toLowerCase()) {
        return false;
      }
      if (cycleFilter !== 'all' && r.billingCycle !== cycleFilter) {
        return false;
      }
      return true;
    });

    list.sort((a, b) => {
      let cmp = 0;
      if (sortBy === 'expiryDate') cmp = (a.remaining ?? 9999) - (b.remaining ?? 9999);
      else if (sortBy === 'schoolName') cmp = (a.school.name || '').localeCompare(b.school.name || '');
      else if (sortBy === 'status') cmp = (a.effectiveStatus || '').localeCompare(b.effectiveStatus || '');
      else if (sortBy === 'amountPaid') cmp = a.amountPaid - b.amountPaid;
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [rows, search, statusFilter, planFilter, cycleFilter, sortBy, sortDir]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pagedRows = filteredRows.slice((safePage - 1) * pageSize, safePage * pageSize);

  const filteredPayments = useMemo(() => {
    if (paymentStatusFilter === 'all') return payments;
    return payments.filter((p) => p.status === paymentStatusFilter);
  }, [payments, paymentStatusFilter]);

  const handleSort = (col) => {
    if (sortBy === col) setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  const handleRunExpirySweep = async () => {
    setSweeping(true);
    const res = await apiRequest('/api/super-admin/subscriptions/check-expiry', { method: 'POST' });
    setSweeping(false);
    if (res.ok && res.data?.summary) {
      const s = res.data.summary;
      showToast?.({
        type: 'success',
        message: 'Expiry Check Completed',
        description: `Checked ${s.checkedSchools} schools · ${s.newlyExpired} newly expired · ${s.totalExpired} total expired · ${s.expiringSoon} expiring soon.`,
      });
      await onRefreshBootstrap?.();
    } else {
      showToast?.({ type: 'error', message: 'Expiry check failed', description: res.error });
    }
  };

  const handleQuickAction = async (schoolId, action, extra = {}) => {
    setBusyId(`${schoolId}-${action}`);
    await performSubscriptionAction(schoolId, { action, ...extra });
    setBusyId(null);
  };

  const handleUpdatePaymentStatus = async (payment, status) => {
    setBusyId(payment.id);
    const res = await apiRequest(`/api/super-admin/payments/${payment.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, autoRenewSchool: status === 'confirmed' }),
    });
    setBusyId(null);
    if (res.ok) {
      showToast?.({
        type: status === 'confirmed' ? 'success' : 'info',
        message: status === 'confirmed' ? 'Payment Confirmed & Portal Restored' : `Payment marked ${status}`,
        description: `${payment.schoolName} · PKR ${Number(payment.amount || 0).toLocaleString()}`,
      });
      await Promise.all([loadPayments(), onRefreshBootstrap?.()]);
    } else {
      showToast?.({ type: 'error', message: 'Failed to update payment', description: res.error });
    }
  };

  return (
    <div className="space-y-4">
      {/* 6 Subscription KPI Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Schools', value: kpis.total, tone: 'text-[#14182E] dark:text-white', bg: 'bg-slate-50 dark:bg-[#1B2036]', icon: <Building2 className="w-4 h-4 text-indigo-600" />, filter: 'all' },
          { label: 'Active Subs', value: kpis.active, tone: 'text-emerald-700 dark:text-emerald-400', bg: 'bg-emerald-50/70 dark:bg-emerald-500/10', icon: <CheckCircle2 className="w-4 h-4 text-emerald-600" />, filter: 'active' },
          { label: 'Expired Subs', value: kpis.expired, tone: 'text-rose-700 dark:text-rose-400', bg: 'bg-rose-50/70 dark:bg-rose-500/10', icon: <XCircle className="w-4 h-4 text-rose-600" />, filter: 'expired' },
          { label: 'Expiring Soon', value: kpis.expiringSoon, tone: 'text-amber-700 dark:text-amber-400', bg: 'bg-amber-50/70 dark:bg-amber-500/10', icon: <Clock className="w-4 h-4 text-amber-600" />, filter: 'expiring_soon' },
          { label: 'Pending Payments', value: kpis.pendingPayments, tone: 'text-violet-700 dark:text-violet-400', bg: 'bg-violet-50/70 dark:bg-violet-500/10', icon: <CreditCard className="w-4 h-4 text-violet-600" />, filter: null },
          { label: 'Suspended', value: kpis.suspended, tone: 'text-slate-700 dark:text-slate-300', bg: 'bg-slate-100/80 dark:bg-slate-700/20', icon: <ShieldAlert className="w-4 h-4 text-slate-600" />, filter: 'suspended' },
        ].map((card) => (
          <button
            key={card.label}
            type="button"
            onClick={() => {
              if (card.filter) {
                setStatusFilter(card.filter);
                setPage(1);
              } else {
                setPaymentStatusFilter('pending');
              }
            }}
            className={`${card.bg} border border-[#E2E8F0] dark:border-[#262C47] rounded-2xl p-3 text-left hover:border-indigo-400 transition cursor-pointer`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#94A3B8]">{card.label}</span>
              {card.icon}
            </div>
            <p className={`text-xl font-extrabold font-mono tabular-nums ${card.tone}`}>{card.value}</p>
          </button>
        ))}
      </div>

      {/* Automatic Expiry Governance & Sweep Control */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <CardTitle className="text-sm">Automatic Subscription Expiry & Governance Policy</CardTitle>
            <CardDescription>
              Expired schools are automatically restricted with Main Admin contact ({MAIN_ADMIN_CONTACT.phone}). School records are never deleted.
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              icon={<RefreshCw className={`w-3.5 h-3.5 ${sweeping ? 'animate-spin' : ''}`} />}
              onClick={handleRunExpirySweep}
              disabled={sweeping}
            >
              {sweeping ? 'Checking...' : 'Run Expiry Check'}
            </Button>
            <Button
              size="sm"
              icon={<CreditCard className="w-3.5 h-3.5" />}
              onClick={() => {
                setPaymentModalSchool(nonDeletedSchools[0] || null);
                setPaymentModalOpen(true);
              }}
            >
              Record Payment
            </Button>
          </div>
        </CardHeader>
        <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div>
            <label className="block font-semibold mb-1">Default Expired Mode</label>
            <select
              value={platformSettings.defaultExpiredAccessPolicy || 'blocked'}
              onChange={(e) => updatePlatformSettings({ defaultExpiredAccessPolicy: e.target.value })}
              className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            >
              <option value="blocked">Restrict Portal Login (Show Payment Screen)</option>
              <option value="grace_period">Grace Period (Limited Days, then Restrict)</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Default Grace Period (Days)</label>
            <input
              type="number"
              min={0}
              max={60}
              value={platformSettings.defaultGracePeriodDays ?? 0}
              onChange={(e) => updatePlatformSettings({ defaultGracePeriodDays: Number(e.target.value) || 0 })}
              className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Pre-Expiry Notification Window (Days)</label>
            <input
              type="number"
              min={1}
              max={60}
              value={platformSettings.expiryWarningDays ?? 14}
              onChange={(e) => updatePlatformSettings({ expiryWarningDays: Math.max(1, Number(e.target.value) || 14) })}
              className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
        </CardContent>
      </Card>

      {/* Upcoming Expiries & Recent Renewals */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" /> Upcoming Expiry Dates (Next 45 Days)
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {upcomingExpiries.length === 0 ? (
              <p className="text-[#64748B] py-2">No schools expiring within the next 45 days.</p>
            ) : (
              upcomingExpiries.map((r) => (
                <div key={r.school.id} className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
                  <div className="min-w-0">
                    <p className="font-semibold truncate">{r.school.name}</p>
                    <p className="text-[11px] text-[#64748B] font-mono">{r.planName} · Expires {r.expiryDate}</p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className={`text-[11px] font-bold font-mono ${r.remaining <= 7 ? 'text-rose-600' : 'text-amber-600'}`}>
                      {r.remaining}d left
                    </span>
                    <Button size="sm" variant="outline" onClick={() => onOpenExtend(r.school)}>Renew</Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5" /> Recent Renewals & Extensions
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-xs">
            {recentRenewals.length === 0 ? (
              <p className="text-[#64748B] py-2">No recent renewal actions logged yet.</p>
            ) : (
              recentRenewals.map((h) => {
                const sch = schools.find((s) => s.id === h.schoolId);
                return (
                  <div key={h.id} className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
                    <div className="min-w-0">
                      <p className="font-semibold truncate">{sch?.name || h.schoolId}</p>
                      <p className="text-[11px] text-[#64748B] truncate">{h.notes}</p>
                    </div>
                    <div className="text-right shrink-0 font-mono">
                      {Number(h.amountRecorded) > 0 && (
                        <span className="block text-[11px] font-bold text-emerald-600">PKR {Number(h.amountRecorded).toLocaleString()}</span>
                      )}
                      <span className="text-[10px] text-[#64748B]">{String(h.timestamp || '').slice(0, 10)}</span>
                    </div>
                  </div>
                );
              })
            )}
          </CardContent>
        </Card>
      </div>

      {/* All School Subscriptions Table with Search, Filters, Sorting, Pagination */}
      <Card>
        <CardHeader className="space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div>
              <CardTitle className="text-sm">All School Subscriptions & Lifecycle Controls</CardTitle>
              <CardDescription>
                Showing {filteredRows.length} of {rows.length} schools · Quick actions for edit, renew, extend, payment, suspend & reactivate
              </CardDescription>
            </div>
            <div className="inline-flex items-center gap-1.5 text-[11px] text-[#64748B] font-mono">
              <Phone className="w-3.5 h-3.5 text-emerald-600" />
              <span>Renewal Hotline: {MAIN_ADMIN_CONTACT.phone}</span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 text-xs">
            <div className="relative lg:col-span-2">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={search}
                onChange={(e) => { setSearch(e.target.value); setPage(1); }}
                placeholder="Search school name, code, email, or plan..."
                className="w-full h-9 pl-8 pr-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
              />
            </div>
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className="h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active & Trial</option>
              <option value="expiring_soon">Expiring Soon (≤30d)</option>
              <option value="expired">Expired</option>
              <option value="pending">Pending</option>
              <option value="suspended">Suspended</option>
            </select>
            <select
              value={planFilter}
              onChange={(e) => { setPlanFilter(e.target.value); setPage(1); }}
              className="h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            >
              <option value="all">All Plans</option>
              {subscriptionPlans.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
            <select
              value={cycleFilter}
              onChange={(e) => { setCycleFilter(e.target.value); setPage(1); }}
              className="h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            >
              <option value="all">All Durations</option>
              {BILLING_CYCLES.map((c) => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="sp-data-table w-full text-xs text-left">
              <thead className="font-semibold">
                <tr>
                  <th className="py-2.5 px-4">
                    <button type="button" onClick={() => handleSort('schoolName')} className="inline-flex items-center gap-1 cursor-pointer">
                      School <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3">Plan & Duration</th>
                  <th className="py-2.5 px-3">
                    <button type="button" onClick={() => handleSort('status')} className="inline-flex items-center gap-1 cursor-pointer">
                      Status <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3">
                    <button type="button" onClick={() => handleSort('expiryDate')} className="inline-flex items-center gap-1 cursor-pointer">
                      Start → Expiry <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-3 text-right">
                    <button type="button" onClick={() => handleSort('amountPaid')} className="inline-flex items-center gap-1 cursor-pointer ml-auto">
                      Total Paid <ArrowUpDown className="w-3 h-3" />
                    </button>
                  </th>
                  <th className="py-2.5 px-4 text-right">Quick Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                {pagedRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-[#64748B]">
                      No schools match the selected filters.
                    </td>
                  </tr>
                ) : (
                  pagedRows.map(({ school: sch, sub, effectiveStatus, remaining, expiryDate, billingCycle, planName, amountPaid }) => {
                    const isSuspended = effectiveStatus === 'suspended' || sch.status === 'suspended';
                    const isExpired = effectiveStatus === 'expired' || effectiveStatus === 'cancelled';
                    return (
                      <tr key={sch.id}>
                        <td className="py-2.5 px-4">
                          <button
                            type="button"
                            onClick={() => onSelectSchool(sch.id)}
                            className="text-left font-semibold hover:text-[#4F46E5] cursor-pointer"
                          >
                            {sch.name}
                            <span className="block text-[11px] font-mono font-normal text-[#64748B]">
                              {sch.code} · {sch.studentsCount ?? 0} students
                            </span>
                          </button>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-semibold">{planName}</span>
                          <span className="block text-[11px] text-[#64748B]">
                            {formatBillingCycleLabel(billingCycle)}
                            {sub?.gracePeriodDays > 0 ? ` · ${sub.gracePeriodDays}d grace` : ''}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">{renderStatusPill(sch)}</td>
                        <td className="py-2.5 px-3 font-mono text-[11px]">
                          <span>{sub?.startDate || '—'} → {expiryDate || '—'}</span>
                          <span className={`block text-[10px] font-semibold ${remaining < 0 ? 'text-rose-600' : remaining <= 14 ? 'text-amber-600' : 'text-emerald-600'}`}>
                            {remaining >= 0 ? `${remaining} days left` : `${Math.abs(remaining)} days expired`}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                          PKR {amountPaid.toLocaleString()}
                        </td>
                        <td className="py-2.5 px-4 text-right">
                          <div className="inline-flex flex-wrap justify-end items-center gap-1">
                            {(isExpired || isSuspended) ? (
                              <Button
                                size="sm"
                                icon={<PlayCircle className="w-3 h-3" />}
                                disabled={busyId === `${sch.id}-activate`}
                                onClick={() => handleQuickAction(sch.id, isExpired ? 'renew' : 'activate')}
                              >
                                {isExpired ? 'Renew & Reopen' : 'Reactivate'}
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                icon={<PauseCircle className="w-3 h-3" />}
                                disabled={busyId === `${sch.id}-suspend`}
                                onClick={() => handleQuickAction(sch.id, 'suspend')}
                              >
                                Suspend
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                setPaymentModalSchool(sch);
                                setPaymentModalOpen(true);
                              }}
                            >
                              Pay
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => onOpenExtend(sch)}>
                              Extend
                            </Button>
                            <Button size="sm" variant="outline" onClick={() => onOpenConfigure(sch)}>
                              Edit
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-t border-[#E2E8F0] dark:border-[#262C47] text-xs">
            <div className="flex items-center gap-2 text-[#64748B]">
              <span>Rows per page:</span>
              <select
                value={pageSize}
                onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
                className="h-7 px-2 rounded-lg bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
              >
                <option value={5}>5</option>
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
              </select>
              <span>Page {safePage} of {totalPages}</span>
            </div>
            <div className="inline-flex items-center gap-1">
              <Button size="sm" variant="outline" disabled={safePage <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                <ChevronLeft className="w-3.5 h-3.5" />
              </Button>
              <Button size="sm" variant="outline" disabled={safePage >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                <ChevronRight className="w-3.5 h-3.5" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Subscription Payments & Manual Verification Ledger */}
      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <CardTitle className="text-sm">Subscription Payment Records & Manual Confirmation</CardTitle>
            <CardDescription>
              Record verified payments (amount, date, method, transaction reference) and confirm pending transfers to automatically reopen expired portals
            </CardDescription>
          </div>
          <div className="flex items-center gap-2">
            <select
              value={paymentStatusFilter}
              onChange={(e) => setPaymentStatusFilter(e.target.value)}
              className="h-8 px-2.5 rounded-xl text-xs bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            >
              <option value="all">All Payments ({payments.length})</option>
              <option value="pending">Pending ({payments.filter((p) => p.status === 'pending').length})</option>
              <option value="confirmed">Confirmed ({payments.filter((p) => p.status === 'confirmed').length})</option>
              <option value="rejected">Rejected ({payments.filter((p) => p.status === 'rejected').length})</option>
            </select>
            <Button
              size="sm"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => {
                setPaymentModalSchool(nonDeletedSchools[0] || null);
                setPaymentModalOpen(true);
              }}
            >
              Add Payment
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto max-h-80">
            <table className="sp-data-table w-full text-xs text-left">
              <thead className="font-semibold">
                <tr>
                  <th className="py-2.5 px-4">Date</th>
                  <th className="py-2.5 px-3">School</th>
                  <th className="py-2.5 px-3">Plan & Cycle</th>
                  <th className="py-2.5 px-3">Method & Ref</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                {paymentsLoading ? (
                  <tr><td colSpan={7} className="py-6 text-center text-[#64748B]">Loading payment ledger...</td></tr>
                ) : filteredPayments.length === 0 ? (
                  <tr><td colSpan={7} className="py-6 text-center text-[#64748B]">No subscription payments recorded yet.</td></tr>
                ) : (
                  filteredPayments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-2 px-4 font-mono text-[11px] text-[#64748B]">{p.paymentDate || String(p.createdAt || '').slice(0, 10)}</td>
                      <td className="py-2 px-3 font-semibold">{p.schoolName}</td>
                      <td className="py-2 px-3">
                        <span>{p.planName}</span>
                        <span className="block text-[10px] text-[#64748B]">{formatBillingCycleLabel(p.billingCycle)}</span>
                      </td>
                      <td className="py-2 px-3">
                        <span>{p.method}</span>
                        {p.transactionRef && <span className="block text-[10px] font-mono text-[#64748B]">Ref: {p.transactionRef}</span>}
                      </td>
                      <td className="py-2 px-3">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          p.status === 'confirmed'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : p.status === 'pending'
                            ? 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                        }`}>
                          {p.status}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right font-mono font-semibold">PKR {Number(p.amount || 0).toLocaleString()}</td>
                      <td className="py-2 px-4 text-right">
                        {p.status === 'pending' ? (
                          <div className="inline-flex items-center gap-1">
                            <Button size="sm" disabled={busyId === p.id} onClick={() => handleUpdatePaymentStatus(p, 'confirmed')}>
                              Confirm
                            </Button>
                            <Button size="sm" variant="outline" disabled={busyId === p.id} onClick={() => handleUpdatePaymentStatus(p, 'rejected')}>
                              Reject
                            </Button>
                          </div>
                        ) : (
                          <span className="text-[10px] text-[#64748B]">{p.confirmedBy ? `By ${p.confirmedBy}` : '—'}</span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Subscription History & Billing Audit Ledger */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Subscription History & Audit Ledger</CardTitle>
          <CardDescription>Verified plan changes, renewals, auto-expiries, payment confirmations, and concessions</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto max-h-72">
            <table className="sp-data-table w-full text-xs text-left">
              <thead className="font-semibold">
                <tr>
                  <th className="py-2.5 px-4">Timestamp</th>
                  <th className="py-2.5 px-3">School</th>
                  <th className="py-2.5 px-3">Action</th>
                  <th className="py-2.5 px-3">Details</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                {subscriptionHistory.slice(0, 30).map((h) => {
                  const sch = schools.find((s) => s.id === h.schoolId);
                  return (
                    <tr key={h.id}>
                      <td className="py-2 px-4 font-mono text-[11px] text-[#64748B]">{h.timestamp}</td>
                      <td className="py-2 px-3 font-semibold">{sch?.name || h.schoolId}</td>
                      <td className="py-2 px-3 uppercase font-semibold text-[11px] text-[#4F46E5]">{String(h.action || '').replace(/_/g, ' ')}</td>
                      <td className="py-2 px-3 text-[#475569] dark:text-[#CBD5E1]">{h.notes}</td>
                      <td className="py-2 px-3 text-right font-mono font-semibold tabular-nums">
                        {Number(h.amountRecorded) > 0 ? `PKR ${Number(h.amountRecorded).toLocaleString()}` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Record / Confirm Payment Modal */}
      {paymentModalOpen && (
        <SubscriptionPaymentModal
          schools={nonDeletedSchools}
          plans={subscriptionPlans}
          defaultSchool={paymentModalSchool}
          getSchoolSubscription={getSchoolSubscription}
          onClose={() => { setPaymentModalOpen(false); setPaymentModalSchool(null); }}
          onSaved={async () => {
            setPaymentModalOpen(false);
            setPaymentModalSchool(null);
            await Promise.all([loadPayments(), onRefreshBootstrap?.()]);
          }}
          showToast={showToast}
        />
      )}
    </div>
  );
}

function SubscriptionPaymentModal({
  schools,
  plans,
  defaultSchool,
  getSchoolSubscription,
  onClose,
  onSaved,
  showToast,
}) {
  const today = toIsoDate(new Date());
  const initSchool = defaultSchool || schools[0];
  const initSub = initSchool ? getSchoolSubscription(initSchool.id) : null;
  const [schoolId, setSchoolId] = useState(initSchool?.id || '');
  const [planId, setPlanId] = useState(initSub?.planId || plans[0]?.id || '');
  const [billingCycle, setBillingCycle] = useState(initSub?.billingCycle || 'monthly');
  const [amount, setAmount] = useState(0);
  const [paymentDate, setPaymentDate] = useState(today);
  const [method, setMethod] = useState('Bank Transfer');
  const [transactionRef, setTransactionRef] = useState('');
  const [status, setStatus] = useState('confirmed');
  const [customExpiryDate, setCustomExpiryDate] = useState(computeExpiryForCycle(today, 'monthly'));
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    const sub = schoolId ? getSchoolSubscription(schoolId) : null;
    const base = sub?.expiryDate && sub.expiryDate > today ? sub.expiryDate : today;
    setCustomExpiryDate(computeExpiryForCycle(base, billingCycle));
  }, [schoolId, billingCycle, today, getSchoolSubscription]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr('');
    setSaving(true);
    const res = await apiRequest('/api/super-admin/payments', {
      method: 'POST',
      body: JSON.stringify({
        schoolId,
        planId,
        billingCycle,
        amount: Number(amount) || 0,
        paymentDate,
        method,
        transactionRef,
        status,
        customExpiryDate,
        autoRenewSchool: status === 'confirmed',
        notes,
      }),
    });
    setSaving(false);
    if (!res.ok) {
      setErr(res.error || 'Failed to record payment');
      return;
    }
    showToast?.({
      type: 'success',
      message: status === 'confirmed' ? 'Payment Confirmed & Subscription Renewed' : 'Pending Payment Recorded',
      description: `PKR ${Number(amount || 0).toLocaleString()} via ${method}`,
    });
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3">
      <div className="w-full max-w-lg bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] rounded-2xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#262C47]">
          <h3 className="text-sm font-bold">Record / Confirm Subscription Payment</h3>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-3 text-xs">
          {err && <p className="p-2.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200">{err}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">School *</label>
              <select required value={schoolId} onChange={(e) => setSchoolId(e.target.value)} className="w-full h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
                {schools.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Plan</label>
              <select value={planId} onChange={(e) => setPlanId(e.target.value)} className="w-full h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
                {plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Duration / Cycle</label>
              <select value={billingCycle} onChange={(e) => setBillingCycle(e.target.value)} className="w-full h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
                {BILLING_CYCLES.map((c) => <option key={c.value} value={c.value}>{c.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">New Expiry Date *</label>
              <input type="date" required value={customExpiryDate} onChange={(e) => setCustomExpiryDate(e.target.value)} className="w-full h-9 px-2.5 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Amount (PKR) *</label>
              <input type="number" min={0} required value={amount} onChange={(e) => setAmount(e.target.value)} className="w-full h-9 px-2.5 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Payment Date *</label>
              <input type="date" required value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} className="w-full h-9 px-2.5 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Payment Method</label>
              <select value={method} onChange={(e) => setMethod(e.target.value)} className="w-full h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
                {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Transaction Reference / TID</label>
              <input type="text" value={transactionRef} onChange={(e) => setTransactionRef(e.target.value)} placeholder="e.g. TXN-984512" className="w-full h-9 px-2.5 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]" />
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">Verification Status</label>
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="w-full h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
              <option value="confirmed">Confirmed — Verify & Immediately Reopen/Renew Portal</option>
              <option value="pending">Pending — Save for Later Verification</option>
            </select>
          </div>
          <div>
            <label className="block font-semibold mb-1">Notes</label>
            <input type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Bank receipt verified on WhatsApp..." className="w-full h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]" />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#262C47]">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>Cancel</Button>
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? 'Saving...' : status === 'confirmed' ? 'Confirm & Renew' : 'Save Pending'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function SchoolAdminsControlPanel({ schools, showToast }) {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [schoolFilter, setSchoolFilter] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [resetUser, setResetUser] = useState(null);
  const [newPassword, setNewPassword] = useState('');
  const [busyId, setBusyId] = useState(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    const res = await apiRequest('/api/super-admin/admins');
    if (res.ok && res.data?.users) {
      setUsers(res.data.users);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const schoolMap = useMemo(() => new Map(schools.map((s) => [s.id, s])), [schools]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (schoolFilter !== 'all' && u.schoolId !== schoolFilter) return false;
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (statusFilter === 'active' && u.isActive === false) return false;
      if (statusFilter === 'suspended' && u.isActive !== false) return false;
      if (q) {
        const sch = schoolMap.get(u.schoolId);
        const hay = [u.fullName, u.name, u.email, u.role, u.designation, u.phone, sch?.name, sch?.code]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [users, search, schoolFilter, roleFilter, statusFilter, schoolMap]);

  const handleToggleStatus = async (user) => {
    setBusyId(user.id);
    const nextActive = user.isActive === false;
    const res = await apiRequest(`/api/super-admin/admins/${user.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: nextActive }),
    });
    setBusyId(null);
    if (res.ok) {
      showToast?.({
        type: 'success',
        message: nextActive ? 'Account Activated' : 'Account Suspended',
        description: `${user.email}${!nextActive ? ' · Active sessions revoked.' : ''}`,
      });
      loadUsers();
    } else {
      showToast?.({ type: 'error', message: 'Status update failed', description: res.error });
    }
  };

  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (!resetUser || newPassword.length < 8) return;
    setBusyId(resetUser.id);
    const res = await apiRequest(`/api/super-admin/admins/${resetUser.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ newPassword }),
    });
    setBusyId(null);
    if (res.ok) {
      showToast?.({
        type: 'success',
        message: 'Password Reset Successfully',
        description: `All previous sessions for ${resetUser.email} have been revoked.`,
      });
      setResetUser(null);
      setNewPassword('');
      loadUsers();
    } else {
      showToast?.({ type: 'error', message: 'Password reset failed', description: res.error });
    }
  };

  const handleDeleteUser = async (user) => {
    setBusyId(user.id);
    const res = await apiRequest(`/api/super-admin/admins/${user.id}`, { method: 'DELETE' });
    setBusyId(null);
    if (res.ok) {
      showToast?.({ type: 'success', message: 'Account Deleted', description: user.email });
      loadUsers();
    } else {
      showToast?.({ type: 'error', message: 'Delete failed', description: res.error });
    }
  };

  return (
    <Card>
      <CardHeader className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <CardTitle>School Admins & User Authorities (Live MongoDB)</CardTitle>
            <CardDescription>
              Create, edit, reset passwords, activate, or suspend School Admin and staff accounts across all schools
            </CardDescription>
          </div>
          <Button
            size="sm"
            icon={<UserPlus className="w-3.5 h-3.5" />}
            onClick={() => {
              setEditingUser(null);
              setModalOpen(true);
            }}
          >
            Create School Admin
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 text-xs">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-[#64748B]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search name, email, phone..."
              className="w-full h-9 pl-8 pr-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
          <select value={schoolFilter} onChange={(e) => setSchoolFilter(e.target.value)} className="h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
            <option value="all">All Schools</option>
            {schools.filter((s) => s.status !== 'deleted').map((s) => (
              <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
            ))}
          </select>
          <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
            <option value="all">All Roles</option>
            {ROLE_OPTIONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
          </select>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        <div className="overflow-x-auto">
          <table className="sp-data-table w-full text-xs text-left">
            <thead className="font-semibold">
              <tr>
                <th className="py-2.5 px-4">Account Name</th>
                <th className="py-2.5 px-3">Email & Phone</th>
                <th className="py-2.5 px-3">Role</th>
                <th className="py-2.5 px-3">Assigned School</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
              {loading ? (
                <tr><td colSpan={6} className="py-8 text-center text-[#64748B]">Loading live accounts from MongoDB Atlas...</td></tr>
              ) : filteredUsers.length === 0 ? (
                <tr><td colSpan={6} className="py-8 text-center text-[#64748B]">No accounts match the selected filters.</td></tr>
              ) : (
                filteredUsers.map((u) => {
                  const sch = schoolMap.get(u.schoolId);
                  const active = u.isActive !== false;
                  const isOwner = Boolean(u.isPrimaryOwner || u.role === 'super-admin');
                  return (
                    <tr key={u.id}>
                      <td className="py-2.5 px-4">
                        <span className="font-semibold inline-flex items-center gap-1.5">
                          {u.fullName || u.name}
                          {isOwner && (
                            <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300 text-[9px] font-bold uppercase tracking-wide">
                              Primary Owner
                            </span>
                          )}
                        </span>
                        {u.designation && <span className="text-[10px] text-[#64748B] block">{u.designation}</span>}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-mono text-[#475569] dark:text-[#CBD5E1] block">{u.email}</span>
                        {u.phone && <span className="text-[10px] font-mono text-[#64748B]">{u.phone}</span>}
                      </td>
                      <td className="py-2.5 px-3 capitalize font-medium text-[#4F46E5]">{isOwner ? 'Main Admin' : String(u.role || '').replace('-', ' ')}</td>
                      <td className="py-2.5 px-3">
                        {u.role === 'super-admin' ? 'All Platform Schools' : sch ? `${sch.name} (${sch.code})` : u.schoolId}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          active
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
                            : 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
                        }`}>
                          {active ? 'Active' : 'Suspended'}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button size="sm" variant="outline" title="Edit Account" onClick={() => { setEditingUser(u); setModalOpen(true); }}>
                            <Edit className="w-3 h-3" />
                          </Button>
                          <Button size="sm" variant="outline" title="Reset Password" onClick={() => { setResetUser(u); setNewPassword(''); }}>
                            <KeyRound className="w-3 h-3" />
                          </Button>
                          {!isOwner && (
                            <Button
                              size="sm"
                              variant="outline"
                              title={active ? 'Suspend Account' : 'Activate Account'}
                              disabled={busyId === u.id}
                              onClick={() => handleToggleStatus(u)}
                            >
                              {active ? <UserX className="w-3 h-3 text-amber-600" /> : <UserCheck className="w-3 h-3 text-emerald-600" />}
                            </Button>
                          )}
                          {!isOwner && (
                            <Button
                              size="sm"
                              variant="outline"
                              title="Delete Account"
                              disabled={busyId === u.id}
                              onClick={() => handleDeleteUser(u)}
                            >
                              <Trash2 className="w-3 h-3 text-rose-600" />
                            </Button>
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
      </CardContent>

      {/* Create / Edit School Admin Modal */}
      {modalOpen && (
        <SchoolAdminFormModal
          schools={schools.filter((s) => s.status !== 'deleted')}
          editingUser={editingUser}
          onClose={() => { setModalOpen(false); setEditingUser(null); }}
          onSaved={() => { setModalOpen(false); setEditingUser(null); loadUsers(); }}
          showToast={showToast}
        />
      )}

      {/* Secure Password Reset Modal */}
      {resetUser && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="w-full max-w-md bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] rounded-2xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#262C47]">
              <h3 className="text-sm font-bold flex items-center gap-1.5">
                <KeyRound className="w-4 h-4 text-indigo-600" /> Reset Account Access
              </h3>
              <button type="button" onClick={() => setResetUser(null)} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleResetPassword} className="p-5 space-y-3 text-xs">
              <p className="text-[#64748B]">
                Set a new secure password for <strong>{resetUser.fullName || resetUser.name}</strong> ({resetUser.email}). All active sessions for this user will be immediately revoked.
              </p>
              <div>
                <label className="block font-semibold mb-1">New Password (minimum 8 characters) *</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Enter new strong password"
                  className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#262C47]">
                <Button type="button" variant="outline" size="sm" onClick={() => setResetUser(null)}>Cancel</Button>
                <Button type="submit" size="sm" disabled={busyId === resetUser.id || newPassword.length < 8}>
                  {busyId === resetUser.id ? 'Resetting...' : 'Reset & Revoke Sessions'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </Card>
  );
}

function SchoolAdminFormModal({ schools, editingUser, onClose, onSaved, showToast }) {
  const [fullName, setFullName] = useState(editingUser?.fullName || editingUser?.name || '');
  const [email, setEmail] = useState(editingUser?.email || '');
  const [phone, setPhone] = useState(editingUser?.phone || '');
  const [role, setRole] = useState(editingUser?.role || 'school-admin');
  const [schoolId, setSchoolId] = useState(editingUser?.schoolId || schools[0]?.id || 'sch-1');
  const [designation, setDesignation] = useState(editingUser?.designation || 'School Administrator');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr('');
    setSaving(true);
    const url = editingUser ? `/api/super-admin/admins/${editingUser.id}` : '/api/super-admin/admins';
    const method = editingUser ? 'PATCH' : 'POST';
    const payload = { fullName, email, phone, role, schoolId, designation };
    if (!editingUser) payload.password = password;
    else if (password.trim()) payload.newPassword = password.trim();

    const res = await apiRequest(url, { method, body: JSON.stringify(payload) });
    setSaving(false);
    if (!res.ok) {
      setErr(res.error || 'Failed to save account');
      return;
    }
    showToast?.({
      type: 'success',
      message: editingUser ? 'Account Updated' : 'School Admin Account Created',
      description: `${fullName} (${email})`,
    });
    onSaved();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3">
      <div className="w-full max-w-lg bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] rounded-2xl shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#262C47]">
          <h3 className="text-sm font-bold">{editingUser ? 'Edit Admin / User Account' : 'Create School Admin Account'}</h3>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>
        <form onSubmit={handleSubmit} className="p-5 space-y-3 text-xs">
          {err && <p className="p-2.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200">{err}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Full Name *</label>
              <input type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Email Address *</label>
              <input
                type="email"
                required
                disabled={Boolean(editingUser?.isPrimaryOwner || editingUser?.role === 'super-admin')}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Assigned School *</label>
              <select value={schoolId} onChange={(e) => setSchoolId(e.target.value)} className="w-full h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
                {schools.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Role *</label>
              {editingUser?.isPrimaryOwner || editingUser?.role === 'super-admin' ? (
                <input
                  type="text"
                  disabled
                  value="Main Admin (Primary Owner)"
                  className="w-full h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] opacity-60"
                />
              ) : (
                <select value={role} onChange={(e) => setRole(e.target.value)} className="w-full h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
                  {CREATABLE_ROLE_OPTIONS.map((r) => <option key={r.value} value={r.value}>{r.label}</option>)}
                </select>
              )}
            </div>
            <div>
              <label className="block font-semibold mb-1">Designation</label>
              <input type="text" value={designation} onChange={(e) => setDesignation(e.target.value)} className="w-full h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]" />
            </div>
            <div>
              <label className="block font-semibold mb-1">Phone</label>
              <input type="text" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="03xx-xxxxxxx" className="w-full h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]" />
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">
              {editingUser ? 'New Password (optional — leave blank to keep current)' : 'Initial Password (min 8 chars) *'}
            </label>
            <input
              type="password"
              required={!editingUser}
              minLength={editingUser ? 0 : 8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={editingUser ? 'Leave blank to keep unchanged' : 'Enter strong password'}
              className="w-full h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#262C47]">
            <Button type="button" variant="outline" size="sm" onClick={onClose}>Cancel</Button>
            <Button type="submit" size="sm" disabled={saving}>
              {saving ? 'Saving...' : editingUser ? 'Save Changes' : 'Create Account'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
