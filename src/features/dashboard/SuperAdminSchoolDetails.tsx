import React from 'react';
import {
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  CreditCard,
  Edit,
  Globe,
  HardDrive,
  History,
  Layers,
  Mail,
  MapPin,
  PauseCircle,
  Phone,
  PlayCircle,
  Power,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import {
  AuditLogItem,
  School,
  SchoolSubscription,
  SubscriptionHistoryEntry,
  SubscriptionPlan,
} from '../../types';
import {
  ALL_SCHOOL_MODULES,
  computeEffectiveSubscriptionStatus,
  computeRemainingDays,
  formatSubscriptionStatusLabel,
} from '../../lib/subscriptionUtils';

interface SuperAdminSchoolDetailsProps {
  school: School;
  subscription?: SchoolSubscription;
  plan?: SubscriptionPlan;
  history: SubscriptionHistoryEntry[];
  auditLogs: AuditLogItem[];
  liveStudentsCount: number;
  liveTeachersCount: number;
  liveClassesCount: number;
  onBack: () => void;
  onEditSchool: (school: School) => void;
  onExtendSubscription: (school: School) => void;
  onManageSubscription: (school: School) => void;
  onActivateDeactivate: (school: School) => void;
  onSuspend: (school: School) => void;
  onRestore: (school: School) => void;
  onDelete: (school: School) => void;
  onSubscriptionAction: (school: School, action: 'activate' | 'pause' | 'renew' | 'cancel') => void;
}

export const SuperAdminSchoolDetails: React.FC<SuperAdminSchoolDetailsProps> = ({
  school,
  subscription,
  plan,
  history,
  auditLogs,
  liveStudentsCount,
  liveTeachersCount,
  liveClassesCount,
  onBack,
  onEditSchool,
  onExtendSubscription,
  onManageSubscription,
  onActivateDeactivate,
  onSuspend,
  onRestore,
  onDelete,
  onSubscriptionAction,
}) => {
  const effectiveSubStatus = computeEffectiveSubscriptionStatus(subscription, school.status);
  const remainingDays = subscription ? computeRemainingDays(subscription.expiryDate) : 0;

  const displayedStudents = Math.max(school.studentsCount, liveStudentsCount);
  const displayedTeachers = Math.max(school.teachersCount, liveTeachersCount);
  const maxStudents = plan?.maxStudents || 500;
  const maxTeachers = plan?.maxTeachers || 50;
  const storageUsedMb = school.storageUsedMb ?? 420;
  const storageLimitMb = plan?.storageLimitMb || 5120;

  const studentPct = Math.min(100, Math.round((displayedStudents / maxStudents) * 100));
  const teacherPct = Math.min(100, Math.round((displayedTeachers / maxTeachers) * 100));
  const storagePct = Math.min(100, Math.round((storageUsedMb / storageLimitMb) * 100));

  const schoolLogs = auditLogs.filter(
    (log) =>
      log.schoolId === school.id ||
      (log.schoolName && log.schoolName.toLowerCase() === school.name.toLowerCase()) ||
      (log.targetId && log.targetId === school.id)
  );

  const subBadgeClass =
    effectiveSubStatus === 'active'
      ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
      : effectiveSubStatus === 'trial'
      ? 'bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-200 dark:border-cyan-500/30'
      : effectiveSubStatus === 'expiring_soon'
      ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30'
      : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30';

  const schoolStatusClass =
    school.status === 'active'
      ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
      : school.status === 'pending'
      ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
      : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300';

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-[#E2E8F0] dark:border-[#262C47]">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Registered Schools</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            icon={<Edit className="w-3.5 h-3.5" />}
            onClick={() => onEditSchool(school)}
          >
            Edit School
          </Button>
          <Button
            size="sm"
            variant="outline"
            icon={<Calendar className="w-3.5 h-3.5" />}
            onClick={() => onExtendSubscription(school)}
          >
            Extend Subscription
          </Button>
          <Button
            size="sm"
            icon={<CreditCard className="w-3.5 h-3.5" />}
            onClick={() => onManageSubscription(school)}
          >
            Change / Manage Plan
          </Button>
          {school.status === 'deleted' ? (
            <Button
              size="sm"
              variant="outline"
              icon={<RotateCcw className="w-3.5 h-3.5" />}
              onClick={() => onRestore(school)}
            >
              Restore School
            </Button>
          ) : (
            <>
              <Button
                size="sm"
                variant="outline"
                icon={<Power className="w-3.5 h-3.5" />}
                onClick={() => onActivateDeactivate(school)}
              >
                {school.status === 'active' ? 'Deactivate' : 'Activate'}
              </Button>
              {school.status !== 'suspended' && (
                <Button
                  size="sm"
                  variant="outline"
                  icon={<ShieldAlert className="w-3.5 h-3.5 text-amber-600" />}
                  onClick={() => onSuspend(school)}
                >
                  Suspend
                </Button>
              )}
            </>
          )}
          <Button
            size="sm"
            variant="danger"
            icon={<Trash2 className="w-3.5 h-3.5" />}
            onClick={() => onDelete(school)}
          >
            Delete
          </Button>
        </div>
      </div>

      {/* School Overview Hero */}
      <div className="bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] rounded-2xl p-5 saas-card-shadow">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-4 min-w-0">
            <div
              className="w-16 h-16 rounded-2xl p-2 flex items-center justify-center shrink-0 border border-[#E2E8F0] dark:border-[#262C47]"
              style={{ backgroundColor: school.secondaryColor || '#1E1B4B' }}
            >
              <img
                src={school.logoUrl || '/logo/schoolpro-logo.svg'}
                alt={school.name}
                className="w-full h-full object-contain"
              />
            </div>

            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-extrabold text-[#14182E] dark:text-[#F1F5F9] tracking-tight">
                  {school.name}
                </h1>
                <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold uppercase ${schoolStatusClass}`}>
                  {school.status}
                </span>
                <span className={`px-2 py-0.5 rounded-md text-[11px] font-bold border ${subBadgeClass}`}>
                  {formatSubscriptionStatusLabel(effectiveSubStatus)}
                </span>
              </div>

              <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                <span className="font-mono font-semibold text-[#14182E] dark:text-[#F1F5F9]">{school.code}</span>
                {' · '}
                {school.campusName} · {school.board} · {school.district}
              </p>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#475569] dark:text-[#CBD5E1] pt-1">
                <span className="inline-flex items-center gap-1">
                  <Mail className="w-3.5 h-3.5 text-[#64748B]" />
                  {school.contactEmail}
                </span>
                <span className="inline-flex items-center gap-1 font-mono">
                  <Phone className="w-3.5 h-3.5 text-[#64748B]" />
                  {school.contactPhone}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#64748B]" />
                  {school.address}
                </span>
                {school.website && (
                  <span className="inline-flex items-center gap-1">
                    <Globe className="w-3.5 h-3.5 text-[#64748B]" />
                    {school.website}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Subscription Quick Summary */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0 text-xs">
            <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
              <span className="text-[10px] uppercase font-bold text-[#64748B] block">Current Plan</span>
              <span className="font-bold text-[#4F46E5] dark:text-indigo-400 mt-0.5 block">
                {subscription?.planName || school.subscriptionPlan}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
              <span className="text-[10px] uppercase font-bold text-[#64748B] block">Start Date</span>
              <span className="font-mono font-bold mt-0.5 block">
                {subscription?.startDate || school.joinedDate}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
              <span className="text-[10px] uppercase font-bold text-[#64748B] block">Expiry Date</span>
              <span className="font-mono font-bold mt-0.5 block">
                {subscription?.expiryDate || '—'}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
              <span className="text-[10px] uppercase font-bold text-[#64748B] block">Remaining</span>
              <span
                className={`font-mono font-bold mt-0.5 block tabular-nums ${
                  remainingDays < 0
                    ? 'text-rose-600'
                    : remainingDays <= 14
                    ? 'text-amber-600'
                    : 'text-emerald-600'
                }`}
              >
                {subscription
                  ? remainingDays >= 0
                    ? `${remainingDays} days`
                    : `${Math.abs(remainingDays)}d overdue`
                  : '—'}
              </span>
            </div>
          </div>
        </div>

        {school.status === 'suspended' && school.suspensionReason && (
          <div className="mt-4 p-3 rounded-xl bg-rose-50 dark:bg-rose-500/15 border border-rose-200 dark:border-rose-500/30 text-xs text-rose-800 dark:text-rose-200 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>
              <strong>Suspension Notice:</strong> {school.suspensionReason}
            </span>
          </div>
        )}
      </div>

      {/* Middle Grid: Usage Quotas, Admin Info & Subscription Quick Actions */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Usage & Plan Enforcement */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-sm">Usage Quotas & Backend Plan Limits</CardTitle>
            <CardDescription>
              Real-time tenant resource usage validated against {plan?.name || school.subscriptionPlan} limits
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#64748B]">Students Enrolled</span>
                  <Users className="w-4 h-4 text-[#4F46E5]" />
                </div>
                <p className="text-lg font-extrabold tabular-nums">
                  {displayedStudents.toLocaleString()} <span className="text-xs font-medium text-[#64748B]">/ {maxStudents.toLocaleString()}</span>
                </p>
                <div className="h-1.5 w-full rounded-full bg-[#E2E8F0] dark:bg-[#262C47] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${studentPct >= 90 ? 'bg-rose-500' : 'bg-[#4F46E5]'}`}
                    style={{ width: `${studentPct}%` }}
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#64748B]">Faculty & Staff</span>
                  <UserCheck className="w-4 h-4 text-cyan-600" />
                </div>
                <p className="text-lg font-extrabold tabular-nums">
                  {displayedTeachers.toLocaleString()} <span className="text-xs font-medium text-[#64748B]">/ {maxTeachers.toLocaleString()}</span>
                </p>
                <div className="h-1.5 w-full rounded-full bg-[#E2E8F0] dark:bg-[#262C47] overflow-hidden">
                  <div
                    className={`h-full rounded-full ${teacherPct >= 90 ? 'bg-rose-500' : 'bg-cyan-500'}`}
                    style={{ width: `${teacherPct}%` }}
                  />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[#64748B]">Document Storage</span>
                  <HardDrive className="w-4 h-4 text-emerald-600" />
                </div>
                <p className="text-lg font-extrabold tabular-nums">
                  {storageUsedMb.toLocaleString()} MB <span className="text-xs font-medium text-[#64748B]">/ {storageLimitMb.toLocaleString()} MB</span>
                </p>
                <div className="h-1.5 w-full rounded-full bg-[#E2E8F0] dark:bg-[#262C47] overflow-hidden">
                  <div className="h-full rounded-full bg-emerald-500" style={{ width: `${storagePct}%` }} />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div className="p-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#262C47]">
                <span className="text-[10px] uppercase text-[#64748B] block">Classes Configured</span>
                <span className="font-bold font-mono">{Math.max(school.classesCount, liveClassesCount)}</span>
              </div>
              <div className="p-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#262C47]">
                <span className="text-[10px] uppercase text-[#64748B] block">Branches Used</span>
                <span className="font-bold font-mono">{school.branchesCount || 1} / {plan?.maxBranches || 1}</span>
              </div>
              <div className="p-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#262C47]">
                <span className="text-[10px] uppercase text-[#64748B] block">Expired Policy</span>
                <span className="font-bold capitalize">{(subscription?.expiredAccessPolicy || 'read_only').replace('_', ' ')}</span>
              </div>
              <div className="p-2.5 rounded-lg border border-[#E2E8F0] dark:border-[#262C47]">
                <span className="text-[10px] uppercase text-[#64748B] block">Papers Generated</span>
                <span className="font-bold font-mono">{school.papersGenerated}</span>
              </div>
            </div>

            {/* Enabled Modules */}
            <div>
              <p className="font-bold text-[#14182E] dark:text-[#F1F5F9] mb-2">
                Enabled Modules ({plan?.enabledModules.length || ALL_SCHOOL_MODULES.length})
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                {ALL_SCHOOL_MODULES.map((mod) => {
                  const enabled = !plan || plan.enabledModules.includes(mod.key);
                  return (
                    <div
                      key={mod.key}
                      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] ${
                        enabled
                          ? 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/60 dark:bg-emerald-500/10 text-emerald-800 dark:text-emerald-200 font-medium'
                          : 'border-[#E2E8F0] dark:border-[#262C47] text-[#94A3B8] line-through'
                      }`}
                    >
                      {enabled ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-600" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 shrink-0 text-[#94A3B8]" />
                      )}
                      <span className="truncate">{mod.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Admin & Subscription Controls */}
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">School Authority & Controls</CardTitle>
            <CardDescription>Principal, portal admin & billing controls</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] space-y-2">
              <div>
                <span className="text-[10px] uppercase font-bold text-[#64748B] block">Principal / Head</span>
                <span className="font-bold text-[#14182E] dark:text-[#F1F5F9]">{school.principalName}</span>
              </div>
              <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#262C47]">
                <span className="text-[10px] uppercase font-bold text-[#64748B] block">Portal Admin Contact</span>
                <span className="font-semibold block">{school.adminName || school.principalName}</span>
                <span className="font-mono text-[11px] text-[#64748B]">{school.adminEmail || school.contactEmail}</span>
              </div>
              <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#262C47] flex items-center justify-between">
                <span className="text-[#64748B]">Joined Platform</span>
                <span className="font-mono font-semibold">{school.joinedDate}</span>
              </div>
            </div>

            <div className="space-y-2">
              <p className="font-bold text-[#14182E] dark:text-[#F1F5F9]">Subscription Lifecycle</p>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  icon={<PlayCircle className="w-3.5 h-3.5 text-emerald-600" />}
                  onClick={() => onSubscriptionAction(school, 'activate')}
                >
                  Activate
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  icon={<PauseCircle className="w-3.5 h-3.5 text-amber-600" />}
                  onClick={() => onSubscriptionAction(school, 'pause')}
                >
                  Pause
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  icon={<RotateCcw className="w-3.5 h-3.5 text-[#4F46E5]" />}
                  onClick={() => onSubscriptionAction(school, 'renew')}
                >
                  Renew Cycle
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  icon={<XCircle className="w-3.5 h-3.5 text-rose-600" />}
                  onClick={() => onSubscriptionAction(school, 'cancel')}
                >
                  Cancel Sub
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Bottom: Subscription History & School Audit Logs */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-1.5">
              <History className="w-4 h-4 text-[#4F46E5]" />
              <span>Subscription Change History</span>
            </CardTitle>
            <CardDescription>Verified plan changes, extensions, and payment records</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {history.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#64748B]">
                No subscription events logged yet for this school.
              </div>
            ) : (
              <div className="divide-y divide-[#E2E8F0] dark:divide-[#262C47] text-xs max-h-80 overflow-y-auto">
                {history.map((entry) => (
                  <div key={entry.id} className="p-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold uppercase text-[11px] text-[#4F46E5] dark:text-indigo-400">
                        {entry.action.replace('_', ' ')}
                      </span>
                      <span className="font-mono text-[11px] text-[#64748B]">{entry.timestamp}</span>
                    </div>
                    <p className="text-[#14182E] dark:text-[#F1F5F9]">{entry.notes}</p>
                    <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#64748B]">
                      {entry.newPlan && <span>Plan: <strong>{entry.newPlan}</strong></span>}
                      {entry.newExpiry && <span className="font-mono">Expiry: {entry.newExpiry}</span>}
                      {typeof entry.amountRecorded === 'number' && entry.amountRecorded > 0 && (
                        <span className="font-mono font-bold text-emerald-600">
                          Paid: PKR {entry.amountRecorded.toLocaleString()}
                        </span>
                      )}
                      <span>By: {entry.actorName}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>School Activity & Governance Audit Logs</span>
            </CardTitle>
            <CardDescription>Immutable actions affecting this tenant</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {schoolLogs.length === 0 ? (
              <div className="p-6 text-center text-xs text-[#64748B]">
                No school-scoped governance audit events recorded yet.
              </div>
            ) : (
              <div className="divide-y divide-[#E2E8F0] dark:divide-[#262C47] text-xs max-h-80 overflow-y-auto">
                {schoolLogs.slice(0, 20).map((log) => (
                  <div key={log.id} className="p-3.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#14182E] dark:text-[#F1F5F9]">{log.action}</span>
                      <span className="font-mono text-[11px] text-[#64748B]">{log.timestamp}</span>
                    </div>
                    {log.details && <p className="text-[11px] text-[#64748B]">{log.details}</p>}
                    <p className="text-[11px] text-[#64748B]">
                      Actor: <strong>{log.actorName}</strong> ({log.actorRole}) · {log.module}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
