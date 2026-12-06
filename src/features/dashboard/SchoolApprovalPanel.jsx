'use client';

import { useState, useMemo } from 'react';
import {
  CheckCircle2,
  XCircle,
  Clock,
  ShieldAlert,
  RotateCcw,
  Eye,
  Search,
  RefreshCw,
  Info,
  X,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { apiRequest } from '../../services/apiClient';
import {
  computeEffectiveSubscriptionStatus,
  formatSubscriptionStatusLabel,
  formatApprovalStatusLabel,
} from '../../lib/subscriptionUtils';

export function SchoolApprovalPanel({
  schools = [],
  getSchoolSubscription,
  onSelectSchool,
  onRefresh,
  showToast,
}) {
  const [tab, setTab] = useState('pending');
  const [query, setQuery] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [reasonModal, setReasonModal] = useState(null); // { school, action: 'reject' | 'suspend' }
  const [reasonText, setReasonText] = useState('');

  const activeSchools = useMemo(
    () => schools.filter((s) => s.status !== 'deleted'),
    [schools]
  );

  const counts = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    let suspended = 0;
    activeSchools.forEach((s) => {
      const ap = String(s.approvalStatus || 'approved').toLowerCase();
      if (s.status === 'suspended' || s.status === 'inactive') suspended++;
      if (ap === 'pending') pending++;
      else if (ap === 'rejected') rejected++;
      else approved++;
    });
    return { pending, approved, rejected, suspended, all: activeSchools.length };
  }, [activeSchools]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activeSchools.filter((s) => {
      const ap = String(s.approvalStatus || 'approved').toLowerCase();
      if (tab === 'pending' && ap !== 'pending') return false;
      if (tab === 'approved' && (ap !== 'approved' || s.status === 'suspended')) return false;
      if (tab === 'rejected' && ap !== 'rejected') return false;
      if (tab === 'suspended' && s.status !== 'suspended' && s.status !== 'inactive') return false;
      if (q) {
        const hay = [
          s.name,
          s.code,
          s.adminName,
          s.principalName,
          s.adminEmail,
          s.contactEmail,
          s.adminPhone,
          s.contactPhone,
          s.subscriptionPlan,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeSchools, tab, query]);

  const runAction = async (school, action, reason = '') => {
    setBusyId(school.id);
    const res = await apiRequest(`/api/super-admin/schools/${school.id}/approval`, {
      method: 'POST',
      body: JSON.stringify({ action, reason }),
    });
    setBusyId(null);
    if (!res.ok) {
      showToast?.({ type: 'error', message: res.error || 'Action failed.' });
      return;
    }
    const labels = {
      approve: 'School Approved',
      reject: 'School Approval Rejected',
      suspend: 'School Suspended',
      reactivate: 'School Reactivated',
    };
    showToast?.({
      type: action === 'reject' || action === 'suspend' ? 'warning' : 'success',
      message: labels[action] || 'Updated',
      description: `${school.name} (${school.code})`,
    });
    setReasonModal(null);
    setReasonText('');
    await onRefresh?.();
  };

  const renderApprovalBadge = (status) => {
    const s = String(status || 'approved').toLowerCase();
    if (s === 'pending') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30">
          <Clock className="w-3 h-3" /> Pending Approval
        </span>
      );
    }
    if (s === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30">
          <XCircle className="w-3 h-3" /> Rejected
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30">
        <CheckCircle2 className="w-3 h-3" /> {formatApprovalStatusLabel(s)}
      </span>
    );
  };

  const renderPaymentBadge = (status) => {
    const s = String(status || 'pending_payment').toLowerCase();
    const cls =
      s === 'paid'
        ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300'
        : s === 'partial'
        ? 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300'
        : s === 'overdue' || s === 'unpaid'
        ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300'
        : 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300';
    return (
      <span className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold capitalize ${cls}`}>
        {s.replace(/_/g, ' ')}
      </span>
    );
  };

  const tabItems = [
    { id: 'pending', label: 'Pending Approval', count: counts.pending, tone: 'text-amber-600' },
    { id: 'approved', label: 'Approved', count: counts.approved, tone: 'text-emerald-600' },
    { id: 'rejected', label: 'Rejected', count: counts.rejected, tone: 'text-rose-600' },
    { id: 'suspended', label: 'Suspended', count: counts.suspended, tone: 'text-slate-600' },
    { id: 'all', label: 'All Schools', count: counts.all, tone: 'text-indigo-600' },
  ];

  return (
    <div className="space-y-4">
      {/* Separation Policy Notice */}
      <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/30 text-xs text-indigo-950 dark:text-indigo-200">
        <Info className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0 mt-0.5" />
        <p>
          <strong>Strict Dual-Gate Policy:</strong> School Approval Status (<em>Pending / Approved / Rejected</em>) and Subscription Status (<em>Pending Payment / Active / Expired / Suspended</em>) are independent. Approving a school never auto-activates an unpaid subscription, and recording a payment never bypasses Main Admin approval.
        </p>
      </div>

      {/* Status Filter Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        {tabItems.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                active
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-md'
                  : 'bg-white dark:bg-[#141729] border-[#E2E8F0] dark:border-[#262C47] hover:border-indigo-300'
              }`}
            >
              <p className={`text-[11px] font-semibold ${active ? 'text-indigo-100' : 'text-[#64748B]'}`}>
                {item.label}
              </p>
              <p className={`text-xl font-extrabold mt-0.5 ${active ? 'text-white' : item.tone}`}>
                {item.count}
              </p>
            </button>
          );
        })}
      </div>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle>School Approval Management</CardTitle>
            <CardDescription>
              Review and approve, reject, suspend, or reactivate school portal access
            </CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search school, admin, email..."
                className="h-9 pl-8 pr-3 rounded-xl text-xs bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] w-56"
              />
            </div>
            <Button size="sm" variant="outline" icon={<RefreshCw className="w-3.5 h-3.5" />} onClick={() => onRefresh?.()}>
              Refresh
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-[#F8FAFC] dark:bg-[#1B2036] text-[#64748B] border-y border-[#E2E8F0] dark:border-[#262C47] uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-2.5 px-4">School & Created</th>
                  <th className="py-2.5 px-3">School Admin</th>
                  <th className="py-2.5 px-3">Plan & Payment</th>
                  <th className="py-2.5 px-3">Start → Expiry</th>
                  <th className="py-2.5 px-3">Approval & Sub Status</th>
                  <th className="py-2.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 text-center text-[#64748B]">
                      No schools in this approval category.
                    </td>
                  </tr>
                ) : (
                  filtered.map((s) => {
                    const sub = getSchoolSubscription?.(s.id);
                    const effSub = computeEffectiveSubscriptionStatus(sub, s.status);
                    const ap = String(s.approvalStatus || 'approved').toLowerCase();
                    const isSuspended = s.status === 'suspended' || s.status === 'inactive';
                    const adminName = s.schoolAdmin?.fullName || s.adminName || s.principalName || '—';
                    const adminEmail = s.schoolAdmin?.email || s.adminEmail || s.contactEmail || '—';
                    const adminPhone = s.schoolAdmin?.phone || s.adminPhone || s.contactPhone || '—';
                    const created = String(s.createdAt || s.joinedDate || '').slice(0, 10) || '—';

                    return (
                      <tr key={s.id} className="hover:bg-[#F8FAFC]/60 dark:hover:bg-[#1B2036]/40">
                        <td className="py-3 px-4">
                          <p className="font-bold text-[#14182E] dark:text-[#F1F5F9]">{s.name}</p>
                          <p className="text-[10px] font-mono text-[#64748B]">
                            {s.code} · Created {created}
                          </p>
                          {s.approvedAt && ap === 'approved' && (
                            <p className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-0.5">
                              Approved by {s.approvedBy || 'Main Admin'} ({String(s.approvedAt).slice(0, 10)})
                            </p>
                          )}
                          {s.rejectionReason && ap === 'rejected' && (
                            <p className="text-[10px] text-rose-600 dark:text-rose-400 mt-0.5 truncate max-w-[200px]" title={s.rejectionReason}>
                              Reason: {s.rejectionReason}
                            </p>
                          )}
                        </td>
                        <td className="py-3 px-3">
                          <p className="font-semibold">{adminName}</p>
                          <p className="text-[10px] font-mono text-[#475569] dark:text-[#CBD5E1]">{adminEmail}</p>
                          <p className="text-[10px] font-mono text-[#64748B]">{adminPhone}</p>
                        </td>
                        <td className="py-3 px-3 space-y-1">
                          <p className="font-semibold">{sub?.planName || s.subscriptionPlan || 'Standard'}</p>
                          {renderPaymentBadge(sub?.paymentStatus || s.paymentStatus)}
                        </td>
                        <td className="py-3 px-3 font-mono text-[11px] text-[#475569] dark:text-[#CBD5E1]">
                          <p>{sub?.startDate || '—'}</p>
                          <p className="text-[#64748B]">→ {sub?.expiryDate || sub?.endDate || '—'}</p>
                        </td>
                        <td className="py-3 px-3 space-y-1">
                          <div>{renderApprovalBadge(ap)}</div>
                          <div className="flex flex-wrap gap-1">
                            <span className="inline-flex px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-[#475569] dark:text-[#CBD5E1]">
                              Sub: {formatSubscriptionStatusLabel(effSub)}
                            </span>
                            {isSuspended && (
                              <span className="inline-flex px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-100 text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">
                                Suspended
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex flex-wrap justify-end gap-1">
                            {ap !== 'approved' && (
                              <Button
                                size="sm"
                                disabled={busyId === s.id}
                                onClick={() => runAction(s, 'approve')}
                                icon={<CheckCircle2 className="w-3.5 h-3.5" />}
                              >
                                Approve
                              </Button>
                            )}
                            {ap !== 'rejected' && (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busyId === s.id}
                                onClick={() => {
                                  setReasonModal({ school: s, action: 'reject' });
                                  setReasonText('');
                                }}
                                title="Reject School Approval"
                              >
                                <XCircle className="w-3.5 h-3.5 text-rose-600" />
                              </Button>
                            )}
                            {isSuspended ? (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busyId === s.id}
                                onClick={() => runAction(s, 'reactivate')}
                                title="Reactivate School"
                              >
                                <RotateCcw className="w-3.5 h-3.5 text-emerald-600" />
                              </Button>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={busyId === s.id}
                                onClick={() => {
                                  setReasonModal({ school: s, action: 'suspend' });
                                  setReasonText('');
                                }}
                                title="Suspend School"
                              >
                                <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                              </Button>
                            )}
                            <Button
                              size="sm"
                              variant="outline"
                              title="View School Details"
                              onClick={() => onSelectSchool?.(s.id)}
                            >
                              <Eye className="w-3.5 h-3.5" />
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
        </CardContent>
      </Card>

      {/* Reject / Suspend Reason Modal */}
      {reasonModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-3">
          <div className="w-full max-w-md bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] rounded-2xl shadow-xl overflow-hidden">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E2E8F0] dark:border-[#262C47]">
              <h3 className="text-sm font-bold">
                {reasonModal.action === 'reject' ? 'Reject School Approval' : 'Suspend School Account'}
              </h3>
              <button
                type="button"
                onClick={() => setReasonModal(null)}
                className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runAction(reasonModal.school, reasonModal.action, reasonText);
              }}
              className="p-5 space-y-3 text-xs"
            >
              <p className="text-[#64748B]">
                {reasonModal.action === 'reject'
                  ? `Decline approval for ${reasonModal.school.name}. Users will be blocked from accessing the school dashboard.`
                  : `Suspend portal access for ${reasonModal.school.name}. All school data remains preserved.`}
              </p>
              <div>
                <label className="block font-semibold mb-1">Reason (optional)</label>
                <textarea
                  rows={3}
                  value={reasonText}
                  onChange={(e) => setReasonText(e.target.value)}
                  placeholder="Enter internal/customer-facing reason..."
                  className="w-full p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#262C47]">
                <Button type="button" variant="outline" size="sm" onClick={() => setReasonModal(null)}>
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={busyId === reasonModal.school.id}>
                  {busyId === reasonModal.school.id
                    ? 'Saving...'
                    : reasonModal.action === 'reject'
                    ? 'Confirm Reject'
                    : 'Confirm Suspend'}
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default SchoolApprovalPanel;
