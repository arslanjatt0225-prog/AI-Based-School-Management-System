import React, { useState, useEffect, useMemo } from 'react';
import {
  Building2,
  Users,
  GraduationCap,
  Plus,
  ArrowUpRight,
  Download,
  Eye,
  X,
  ShieldCheck,
  BarChart3,
  Globe,
  CreditCard,
  CalendarClock,
  Edit,
  Calendar,
  Power,
  ShieldAlert,
  Trash2,
  RotateCcw,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Wallet,
} from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  SectionDivider,
} from '../../components/ui/Card';
import { StatCard } from '../../components/ui/StatCard';
import { Tabs } from '../../components/ui/Tabs';
import { Button } from '../../components/ui/Button';
import { SearchInput } from '../../components/ui/SearchInput';
import { BarChartWidget, DonutChartWidget } from '../../components/ui/Charts';
import { mockUsers } from '../../services/mockData';
import { useSchoolData } from '../../context/SchoolDataContext';
import { downloadCsv } from '../../lib/exportUtils';
import { ExpiredAccessPolicy, School, SubscriptionPlan } from '../../types';
import {
  ALL_SCHOOL_MODULES,
  computeEffectiveSubscriptionStatus,
  computeRemainingDays,
  formatSubscriptionStatusLabel,
  isSubscriptionExpiringSoon,
} from '../../lib/subscriptionUtils';
import {
  DeleteSchoolModal,
  PlanFormModal,
  QuickExtendModal,
  SchoolFormModal,
  SubscriptionManageModal,
  SuspendSchoolModal,
} from './SuperAdminSchoolModals';
import { SuperAdminSchoolDetails } from './SuperAdminSchoolDetails';

export type SuperAdminSection =
  | 'overview'
  | 'schools'
  | 'subscriptions'
  | 'plans'
  | 'users'
  | 'analytics';

interface SuperAdminDashboardProps {
  onNavigate: (navId: string) => void;
  activeSection?: SuperAdminSection;
}

export const SuperAdminDashboard: React.FC<SuperAdminDashboardProps> = ({
  onNavigate,
  activeSection = 'overview',
}) => {
  const {
    schools,
    students,
    teachers,
    classes,
    subscriptionPlans,
    subscriptions,
    subscriptionHistory,
    auditLogs,
    platformSettings,
    previewThemeSchoolId,
    setPreviewThemeSchoolId,
    getSchoolSubscription,
    getSchoolPlan,
    createSchoolSuperAdmin,
    updateSchoolSuperAdmin,
    updateSchoolStatusSuperAdmin,
    deleteSchoolSuperAdmin,
    restoreSchoolSuperAdmin,
    assignOrUpdateSubscription,
    extendSchoolSubscription,
    performSubscriptionAction,
    createSubscriptionPlan,
    updateSubscriptionPlan,
    updatePlatformSettings,
    showToast,
  } = useSchoolData();

  const [section, setSection] = useState<SuperAdminSection>(activeSection);
  const [selectedSchoolId, setSelectedSchoolId] = useState<string | null>(null);

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedBoard, setSelectedBoard] = useState<string>('All');
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [planFilter, setPlanFilter] = useState<string>('All');
  const [expiryFilter, setExpiryFilter] = useState<string>('All');

  // Modals
  const [schoolFormOpen, setSchoolFormOpen] = useState(false);
  const [editingSchool, setEditingSchool] = useState<School | null>(null);
  const [subModalSchool, setSubModalSchool] = useState<School | null>(null);
  const [extendModalSchool, setExtendModalSchool] = useState<School | null>(null);
  const [suspendModalSchool, setSuspendModalSchool] = useState<School | null>(null);
  const [deleteModalSchool, setDeleteModalSchool] = useState<School | null>(null);
  const [planFormOpen, setPlanFormOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<SubscriptionPlan | null>(null);

  useEffect(() => {
    setSection(activeSection);
    setSelectedSchoolId(null);
  }, [activeSection]);

  const nonDeletedSchools = useMemo(
    () => schools.filter((s) => s.status !== 'deleted'),
    [schools]
  );
  const archivedSchools = useMemo(
    () => schools.filter((s) => s.status === 'deleted'),
    [schools]
  );

  // KPI Metrics (Strictly computed from real records)
  const kpiStats = useMemo(() => {
    let activeCount = 0;
    let trialCount = 0;
    let suspendedCount = 0;
    let expiredCount = 0;
    let expiringSoonCount = 0;

    nonDeletedSchools.forEach((sch) => {
      const sub = getSchoolSubscription(sch.id);
      const eff = computeEffectiveSubscriptionStatus(
        sub,
        sch.status,
        platformSettings.expiryWarningDays
      );
      if (sch.status === 'suspended' || eff === 'suspended') suspendedCount += 1;
      else if (eff === 'expired') expiredCount += 1;
      else if (eff === 'trial') trialCount += 1;
      else if (sch.status === 'active') activeCount += 1;

      if (isSubscriptionExpiringSoon(sub, sch.status, 30)) {
        expiringSoonCount += 1;
      }
    });

    const totalStudents = nonDeletedSchools.reduce((acc, s) => acc + s.studentsCount, 0);
    const totalTeachers = nonDeletedSchools.reduce((acc, s) => acc + s.teachersCount, 0);
    const totalPapers = nonDeletedSchools.reduce((acc, s) => acc + s.papersGenerated, 0);

    // Honest Revenue: sum ONLY actual payment amounts recorded in subscription history for current calendar month
    const nowMonth = new Date().toISOString().slice(0, 7); // YYYY-MM
    const monthlyRecordedRevenue = subscriptionHistory.reduce((sum, entry) => {
      if (
        entry.timestamp.startsWith(nowMonth) &&
        typeof entry.amountRecorded === 'number' &&
        entry.amountRecorded > 0
      ) {
        return sum + entry.amountRecorded;
      }
      return sum;
    }, 0);

    const totalRecordedRevenue = subscriptionHistory.reduce((sum, entry) => {
      if (typeof entry.amountRecorded === 'number' && entry.amountRecorded > 0) {
        return sum + entry.amountRecorded;
      }
      return sum;
    }, 0);

    return {
      totalSchools: nonDeletedSchools.length,
      activeCount,
      trialCount,
      suspendedCount,
      expiredCount,
      expiringSoonCount,
      totalStudents,
      totalTeachers,
      totalPapers,
      monthlyRecordedRevenue,
      totalRecordedRevenue,
    };
  }, [nonDeletedSchools, getSchoolSubscription, platformSettings.expiryWarningDays, subscriptionHistory]);

  // Filtered Schools
  const filteredSchools = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const basePool = statusFilter === 'deleted' ? archivedSchools : nonDeletedSchools;

    return basePool.filter((sch) => {
      const sub = getSchoolSubscription(sch.id);
      const effSubStatus = computeEffectiveSubscriptionStatus(
        sub,
        sch.status,
        platformSettings.expiryWarningDays
      );
      const remaining = sub ? computeRemainingDays(sub.expiryDate) : 365;

      const matchesSearch =
        !q ||
        sch.name.toLowerCase().includes(q) ||
        sch.code.toLowerCase().includes(q) ||
        sch.district.toLowerCase().includes(q) ||
        sch.principalName.toLowerCase().includes(q) ||
        sch.contactEmail.toLowerCase().includes(q);

      const matchesBoard = selectedBoard === 'All' || sch.board.includes(selectedBoard);

      const matchesStatus =
        statusFilter === 'All' ||
        statusFilter === 'deleted' ||
        (statusFilter === 'expired'
          ? effSubStatus === 'expired'
          : statusFilter === 'trial'
          ? effSubStatus === 'trial'
          : sch.status === statusFilter);

      const matchesPlan =
        planFilter === 'All' ||
        (sub?.planId === planFilter || sch.subscriptionPlan.toLowerCase() === planFilter.toLowerCase());

      const matchesExpiry =
        expiryFilter === 'All' ||
        (expiryFilter === 'expiring_7' && remaining >= 0 && remaining <= 7) ||
        (expiryFilter === 'expiring_30' && remaining >= 0 && remaining <= 30) ||
        (expiryFilter === 'expired' && remaining < 0);

      return matchesSearch && matchesBoard && matchesStatus && matchesPlan && matchesExpiry;
    });
  }, [
    searchQuery,
    statusFilter,
    archivedSchools,
    nonDeletedSchools,
    selectedBoard,
    planFilter,
    expiryFilter,
    getSchoolSubscription,
    platformSettings.expiryWarningDays,
  ]);

  const schoolBarData = nonDeletedSchools.slice(0, 8).map((s, idx) => ({
    label: s.code.split('-')[0],
    value: s.studentsCount,
    displayValue: `${s.studentsCount}`,
    color: ['#3B82F6', '#8B5CF6', '#10B981', '#06B6D4', '#F59E0B', '#EC4899'][idx % 6],
  }));

  const subscriptionStatusDonut = [
    { label: 'Active', value: kpiStats.activeCount, color: '#10B981' },
    { label: 'Trial', value: kpiStats.trialCount, color: '#06B6D4' },
    { label: 'Expired', value: kpiStats.expiredCount, color: '#F59E0B' },
    { label: 'Suspended', value: kpiStats.suspendedCount, color: '#EF4444' },
  ].filter((d) => d.value > 0);

  const platformUsers = [
    ...Object.values(mockUsers).map((u) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      schoolName: u.schoolName || 'Al Miftah Academy Cloud Authority',
      designation: u.designation || u.role,
      status: 'Active',
    })),
    ...nonDeletedSchools.map((s) => ({
      id: `principal-${s.id}`,
      name: s.adminName || s.principalName,
      email: s.adminEmail || s.contactEmail,
      role: 'school-admin',
      schoolName: s.name,
      designation: 'Principal & Portal Admin',
      status: s.status === 'active' ? 'Active' : s.status,
    })),
  ];

  // If inspecting a specific school full-page details view
  const inspectedSchool = selectedSchoolId
    ? schools.find((s) => s.id === selectedSchoolId) || null
    : null;

  const handleActivateDeactivate = async (school: School) => {
    const nextStatus = school.status === 'active' ? 'inactive' : 'active';
    await updateSchoolStatusSuperAdmin(school.id, nextStatus);
  };

  const handleQuickSubAction = async (
    school: School,
    action: 'activate' | 'pause' | 'renew' | 'cancel'
  ) => {
    await performSubscriptionAction(school.id, { action });
  };

  const renderStatusPill = (school: School) => {
    const sub = getSchoolSubscription(school.id);
    const eff = computeEffectiveSubscriptionStatus(
      sub,
      school.status,
      platformSettings.expiryWarningDays
    );
    const toneClass =
      eff === 'active'
        ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
        : eff === 'trial'
        ? 'bg-cyan-50 dark:bg-cyan-500/15 text-cyan-700 dark:text-cyan-300'
        : eff === 'expiring_soon'
        ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
        : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300';

    return (
      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold ${toneClass}`}>
        {school.status === 'deleted' ? 'Archived' : formatSubscriptionStatusLabel(eff)}
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {inspectedSchool ? (
        <SuperAdminSchoolDetails
          school={inspectedSchool}
          subscription={getSchoolSubscription(inspectedSchool.id)}
          plan={getSchoolPlan(inspectedSchool.id)}
          history={subscriptionHistory.filter((h) => h.schoolId === inspectedSchool.id)}
          auditLogs={auditLogs}
          liveStudentsCount={students.filter((st) => st.schoolId === inspectedSchool.id).length}
          liveTeachersCount={teachers.filter((t) => t.schoolId === inspectedSchool.id).length}
          liveClassesCount={classes.filter((c) => c.schoolId === inspectedSchool.id).length}
          onBack={() => setSelectedSchoolId(null)}
          onEditSchool={(sch) => {
            setEditingSchool(sch);
            setSchoolFormOpen(true);
          }}
          onExtendSubscription={(sch) => setExtendModalSchool(sch)}
          onManageSubscription={(sch) => setSubModalSchool(sch)}
          onActivateDeactivate={handleActivateDeactivate}
          onSuspend={(sch) => setSuspendModalSchool(sch)}
          onRestore={(sch) => restoreSchoolSuperAdmin(sch.id)}
          onDelete={(sch) => setDeleteModalSchool(sch)}
          onSubscriptionAction={handleQuickSubAction}
        />
      ) : (
        <>
          {/* Platform Control Header */}
          <div className="relative overflow-hidden sp-glossy-card border border-[#E2E8F0] dark:border-[#262C47] rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4 saas-card-shadow flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-blue-500 via-indigo-500 to-cyan-500"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                <Globe className="w-3.5 h-3.5 shrink-0" />
                <span>Multi-Tenant SaaS Control Center</span>
              </div>
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-[#14182E] dark:text-[#F1F5F9] mt-0.5 leading-snug">
                Super Admin Control Center
              </h1>
              <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5 leading-snug">
                Register and govern isolated schools, manage subscription plans & renewals, enforce quota limits, and monitor security audit logs.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                icon={<Download className="w-3.5 h-3.5" />}
                onClick={() => {
                  downloadCsv(
                    `SaaS_Schools_Subscriptions_${new Date().toISOString().split('T')[0]}.csv`,
                    ['Code', 'School Name', 'Campus', 'Board', 'Status', 'Plan', 'Sub Status', 'Expiry Date', 'Students', 'Teachers'],
                    nonDeletedSchools.map((sch) => {
                      const sub = getSchoolSubscription(sch.id);
                      const eff = computeEffectiveSubscriptionStatus(sub, sch.status);
                      return [
                        sch.code,
                        sch.name,
                        sch.campusName,
                        sch.board,
                        sch.status,
                        sub?.planName || sch.subscriptionPlan,
                        eff,
                        sub?.expiryDate || '',
                        sch.studentsCount,
                        sch.teachersCount,
                      ];
                    })
                  );
                  showToast({
                    type: 'success',
                    message: 'Tenant & subscription report exported.',
                  });
                }}
              >
                Export Report
              </Button>
              <Button
                size="sm"
                icon={<Plus className="w-3.5 h-3.5" />}
                onClick={() => {
                  setEditingSchool(null);
                  setSchoolFormOpen(true);
                }}
              >
                Add New School
              </Button>
            </div>
          </div>

          {/* Section Navigation Tabs */}
          <Tabs
            activeTab={section}
            onChange={(id) => setSection(id as SuperAdminSection)}
            tabs={[
              { id: 'overview', label: 'Overview', icon: <Building2 className="w-3.5 h-3.5" /> },
              {
                id: 'schools',
                label: 'Schools',
                icon: <Globe className="w-3.5 h-3.5" />,
                badge: nonDeletedSchools.length,
              },
              {
                id: 'subscriptions',
                label: 'Subscriptions',
                icon: <CreditCard className="w-3.5 h-3.5" />,
                badge: kpiStats.expiringSoonCount > 0 ? `${kpiStats.expiringSoonCount} Expiring` : undefined,
              },
              {
                id: 'plans',
                label: 'Plans & Limits',
                icon: <Layers className="w-3.5 h-3.5" />,
                badge: subscriptionPlans.length,
              },
              {
                id: 'users',
                label: 'Admins & Users',
                icon: <Users className="w-3.5 h-3.5" />,
                badge: platformUsers.length,
              },
              { id: 'analytics', label: 'Analytics', icon: <BarChart3 className="w-3.5 h-3.5" /> },
            ]}
          />

          {/* KPI Strip */}
          <div className="space-y-2.5">
            <SectionDivider icon={<Globe />} label="Live SaaS Governance KPIs" tone="blue" />
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
              <StatCard
                label="Registered Schools"
                value={kpiStats.totalSchools}
                subtext={`${kpiStats.activeCount} active · ${kpiStats.trialCount} trial`}
                tone="blue"
                icon={<Building2 className="w-4.5 h-4.5" />}
                onClick={() => setSection('schools')}
              />
              <StatCard
                label="Suspended / Expired"
                value={`${kpiStats.suspendedCount} / ${kpiStats.expiredCount}`}
                subtext={`${archivedSchools.length} archived in trash`}
                tone="red"
                icon={<ShieldAlert className="w-4.5 h-4.5" />}
                onClick={() => {
                  setStatusFilter('expired');
                  setSection('schools');
                }}
              />
              <StatCard
                label="Upcoming Expirations"
                value={kpiStats.expiringSoonCount}
                subtext="Renewals due within 30 days"
                tone="orange"
                icon={<CalendarClock className="w-4.5 h-4.5" />}
                onClick={() => setSection('subscriptions')}
              />
              <StatCard
                label="Total Students"
                value={kpiStats.totalStudents.toLocaleString()}
                subtext="Across active tenants"
                tone="purple"
                icon={<GraduationCap className="w-4.5 h-4.5" />}
              />
              <StatCard
                label="Total Teachers"
                value={kpiStats.totalTeachers.toLocaleString()}
                subtext="Verified staff seats"
                tone="cyan"
                icon={<Users className="w-4.5 h-4.5" />}
              />
              <StatCard
                label="Monthly Revenue"
                value={`PKR ${kpiStats.monthlyRecordedRevenue.toLocaleString()}`}
                subtext={
                  kpiStats.totalRecordedRevenue > 0
                    ? `PKR ${kpiStats.totalRecordedRevenue.toLocaleString()} total recorded`
                    : 'From recorded payments only'
                }
                tone="green"
                icon={<Wallet className="w-4.5 h-4.5" />}
                onClick={() => setSection('subscriptions')}
              />
            </div>
          </div>

          {/* SECTION: OVERVIEW OR SCHOOLS */}
          {(section === 'overview' || section === 'schools') && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-start">
              <Card className={section === 'schools' ? 'lg:col-span-3' : 'lg:col-span-2'}>
                <CardHeader className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                    <div>
                      <CardTitle>
                        {statusFilter === 'deleted' ? 'Archived / Soft-Deleted Schools' : 'School Tenants Registry'}
                      </CardTitle>
                      <CardDescription>
                        Search, filter, inspect full school details, manage status, or recover archived tenants
                      </CardDescription>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {archivedSchools.length > 0 && (
                        <Button
                          size="sm"
                          variant={statusFilter === 'deleted' ? 'primary' : 'outline'}
                          icon={<RotateCcw className="w-3.5 h-3.5" />}
                          onClick={() =>
                            setStatusFilter((prev) => (prev === 'deleted' ? 'All' : 'deleted'))
                          }
                        >
                          Trash ({archivedSchools.length})
                        </Button>
                      )}
                      <Button
                        size="sm"
                        icon={<Plus className="w-3.5 h-3.5" />}
                        onClick={() => {
                          setEditingSchool(null);
                          setSchoolFormOpen(true);
                        }}
                      >
                        Add School
                      </Button>
                    </div>
                  </div>

                  {/* Multi-Criteria Search & Filter Bar */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 text-xs">
                    <div className="sm:col-span-2">
                      <SearchInput
                        placeholder="Search school name, code, district, principal..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        onClear={() => setSearchQuery('')}
                      />
                    </div>
                    <select
                      aria-label="Filter by Status"
                      value={statusFilter}
                      onChange={(e) => setStatusFilter(e.target.value)}
                      className="h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                    >
                      <option value="All">All Active/Listed</option>
                      <option value="active">Active</option>
                      <option value="trial">Trial</option>
                      <option value="expired">Expired</option>
                      <option value="suspended">Suspended</option>
                      <option value="inactive">Deactivated</option>
                      <option value="deleted">Archived (Trash)</option>
                    </select>
                    <select
                      aria-label="Filter by Subscription Plan"
                      value={planFilter}
                      onChange={(e) => setPlanFilter(e.target.value)}
                      className="h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                    >
                      <option value="All">All Plans</option>
                      {subscriptionPlans.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Filter by Expiry Date"
                      value={expiryFilter}
                      onChange={(e) => setExpiryFilter(e.target.value)}
                      className="h-9 px-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                    >
                      <option value="All">Any Expiry</option>
                      <option value="expiring_7">Expiring in 7 Days</option>
                      <option value="expiring_30">Expiring in 30 Days</option>
                      <option value="expired">Already Expired</option>
                    </select>
                  </div>
                </CardHeader>

                <CardContent className="p-0">
                  {filteredSchools.length === 0 ? (
                    <div className="p-10 text-center text-xs text-[#64748B]">
                      No schools match the selected filters.
                    </div>
                  ) : (
                    <>
                      <div className="hidden md:block overflow-x-auto">
                        <table className="sp-data-table w-full text-xs text-left">
                          <thead className="font-semibold">
                            <tr>
                              <th className="py-2.5 px-4">School & Code</th>
                              <th className="py-2.5 px-3">Plan</th>
                              <th className="py-2.5 px-3">Status</th>
                              <th className="py-2.5 px-3">Expiry</th>
                              <th className="py-2.5 px-3 text-right">Students</th>
                              <th className="py-2.5 px-4 text-right">Actions</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                            {filteredSchools.map((s) => {
                              const sub = getSchoolSubscription(s.id);
                              const remaining = sub ? computeRemainingDays(sub.expiryDate) : null;
                              const isPreviewing = previewThemeSchoolId === s.id;

                              return (
                                <tr key={s.id}>
                                  <td className="py-2.5 px-4">
                                    <button
                                      type="button"
                                      onClick={() => setSelectedSchoolId(s.id)}
                                      className="flex items-center gap-2.5 text-left cursor-pointer group"
                                    >
                                      <div
                                        className="w-8 h-8 rounded-lg p-1 flex items-center justify-center shrink-0"
                                        style={{ backgroundColor: s.secondaryColor || '#1E1B4B' }}
                                      >
                                        <img
                                          src={s.logoUrl || '/logo/schoolpro-logo.svg'}
                                          alt={s.name}
                                          className="w-full h-full object-contain"
                                        />
                                      </div>
                                      <div>
                                        <p className="font-semibold text-[#14182E] dark:text-[#F1F5F9] group-hover:text-[#4F46E5] transition-colors">
                                          {s.name}
                                        </p>
                                        <p className="text-[11px] text-[#64748B] font-mono">
                                          {s.code} · {s.district}
                                        </p>
                                      </div>
                                    </button>
                                  </td>
                                  <td className="py-2.5 px-3 font-medium text-[#14182E] dark:text-[#F1F5F9]">
                                    {sub?.planName || s.subscriptionPlan}
                                  </td>
                                  <td className="py-2.5 px-3">{renderStatusPill(s)}</td>
                                  <td className="py-2.5 px-3 font-mono text-[11px]">
                                    {sub ? (
                                      <div>
                                        <span>{sub.expiryDate}</span>
                                        {remaining !== null && (
                                          <span
                                            className={`block text-[10px] ${
                                              remaining < 0
                                                ? 'text-rose-600'
                                                : remaining <= 14
                                                ? 'text-amber-600'
                                                : 'text-[#64748B]'
                                            }`}
                                          >
                                            {remaining >= 0 ? `${remaining}d left` : `${Math.abs(remaining)}d overdue`}
                                          </span>
                                        )}
                                      </div>
                                    ) : (
                                      '—'
                                    )}
                                  </td>
                                  <td className="py-2.5 px-3 text-right tabular-nums font-semibold">
                                    {s.studentsCount.toLocaleString()}
                                  </td>
                                  <td className="py-2.5 px-4 text-right">
                                    <div className="inline-flex items-center justify-end gap-1">
                                      <button
                                        type="button"
                                        onClick={() => setSelectedSchoolId(s.id)}
                                        className="px-2 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-500/15 text-[#4F46E5] dark:text-indigo-300 font-semibold hover:bg-indigo-100 cursor-pointer inline-flex items-center gap-1"
                                        title="Open Full School Details"
                                      >
                                        <span>View</span>
                                        <ArrowUpRight className="w-3 h-3" />
                                      </button>
                                      {s.status === 'deleted' ? (
                                        <button
                                          type="button"
                                          onClick={() => restoreSchoolSuperAdmin(s.id)}
                                          className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 cursor-pointer"
                                          title="Restore School"
                                        >
                                          <RotateCcw className="w-3.5 h-3.5" />
                                        </button>
                                      ) : (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setEditingSchool(s);
                                              setSchoolFormOpen(true);
                                            }}
                                            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#4F46E5] hover:bg-[#F8FAFC] dark:hover:bg-[#1B2036] cursor-pointer"
                                            title="Edit School"
                                          >
                                            <Edit className="w-3.5 h-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => setExtendModalSchool(s)}
                                            className="p-1.5 rounded-lg text-[#64748B] hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 cursor-pointer"
                                            title="Extend Subscription"
                                          >
                                            <Calendar className="w-3.5 h-3.5" />
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setPreviewThemeSchoolId(isPreviewing ? null : s.id)
                                            }
                                            className={`p-1.5 rounded-lg cursor-pointer ${
                                              isPreviewing
                                                ? 'bg-[#4F46E5] text-white'
                                                : 'text-[#64748B] hover:text-[#4F46E5] hover:bg-[#F8FAFC]'
                                            }`}
                                            title="Preview School Theme"
                                          >
                                            {isPreviewing ? <X className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() =>
                                              s.status === 'suspended'
                                                ? handleActivateDeactivate(s)
                                                : setSuspendModalSchool(s)
                                            }
                                            className="p-1.5 rounded-lg text-[#64748B] hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-500/15 cursor-pointer"
                                            title={s.status === 'suspended' ? 'Unsuspend / Activate' : 'Suspend School'}
                                          >
                                            {s.status === 'suspended' ? (
                                              <Power className="w-3.5 h-3.5 text-emerald-600" />
                                            ) : (
                                              <ShieldAlert className="w-3.5 h-3.5" />
                                            )}
                                          </button>
                                        </>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => setDeleteModalSchool(s)}
                                        className="p-1.5 rounded-lg text-[#64748B] hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-500/15 cursor-pointer"
                                        title="Delete School"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      {/* Mobile Card View */}
                      <div className="md:hidden divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                        {filteredSchools.map((s) => {
                          const sub = getSchoolSubscription(s.id);
                          return (
                            <div key={s.id} className="p-4 space-y-3 text-xs">
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <p className="font-bold text-sm text-[#14182E] dark:text-[#F1F5F9]">
                                    {s.name}
                                  </p>
                                  <p className="text-[11px] font-mono text-[#64748B]">
                                    {s.code} · {s.board}
                                  </p>
                                </div>
                                {renderStatusPill(s)}
                              </div>
                              <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036]">
                                <div>
                                  <span className="text-[10px] text-[#64748B] block">Plan</span>
                                  <span className="font-bold">{sub?.planName || s.subscriptionPlan}</span>
                                </div>
                                <div>
                                  <span className="text-[10px] text-[#64748B] block">Expiry</span>
                                  <span className="font-mono font-bold">{sub?.expiryDate || '—'}</span>
                                </div>
                                <div>
                                  <span className="text-[10px] text-[#64748B] block">Students</span>
                                  <span className="font-mono font-bold">{s.studentsCount}</span>
                                </div>
                              </div>
                              <div className="flex flex-wrap gap-2">
                                <Button size="sm" className="flex-1" onClick={() => setSelectedSchoolId(s.id)}>
                                  Details
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => setExtendModalSchool(s)}>
                                  Extend
                                </Button>
                                <Button size="sm" variant="outline" onClick={() => setDeleteModalSchool(s)}>
                                  Delete
                                </Button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>

              {/* Overview Right Column */}
              {section === 'overview' && (
                <div className="space-y-4">
                  <Card>
                    <CardHeader>
                      <CardTitle>Upcoming Subscription Expirations</CardTitle>
                      <CardDescription>Schools requiring renewal follow-up within 30 days</CardDescription>
                    </CardHeader>
                    <CardContent className="p-0">
                      {(() => {
                        const expiringList = nonDeletedSchools.filter((sch) =>
                          isSubscriptionExpiringSoon(getSchoolSubscription(sch.id), sch.status, 30)
                        );
                        if (expiringList.length === 0) {
                          return (
                            <div className="p-5 text-center text-xs text-[#64748B]">
                              All active school subscriptions are in good standing.
                            </div>
                          );
                        }
                        return (
                          <div className="divide-y divide-[#E2E8F0] dark:divide-[#262C47] text-xs">
                            {expiringList.map((sch) => {
                              const sub = getSchoolSubscription(sch.id)!;
                              const days = computeRemainingDays(sub.expiryDate);
                              return (
                                <div key={sch.id} className="p-3.5 flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="font-semibold truncate">{sch.name}</p>
                                    <p className="text-[11px] font-mono text-amber-600">
                                      Expires {sub.expiryDate} ({days}d left)
                                    </p>
                                  </div>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setExtendModalSchool(sch)}
                                  >
                                    Extend
                                  </Button>
                                </div>
                              );
                            })}
                          </div>
                        );
                      })()}
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                      <div>
                        <CardTitle>Recent Platform Audit Logs</CardTitle>
                        <CardDescription>Governance & tenant mutation stream</CardDescription>
                      </div>
                      <Button size="sm" variant="ghost" onClick={() => onNavigate('audit-logs')}>
                        All Logs
                      </Button>
                    </CardHeader>
                    <CardContent className="p-0">
                      <div className="divide-y divide-[#E2E8F0] dark:divide-[#262C47] text-xs">
                        {auditLogs.slice(0, 5).map((log) => (
                          <div key={log.id} className="px-4 py-2.5">
                            <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                              <span className="font-semibold text-[#14182E] dark:text-[#F1F5F9]">
                                {log.actorName}
                              </span>
                              <span className="font-mono">{log.timestamp}</span>
                            </div>
                            <p className="font-medium mt-0.5 truncate">{log.action}</p>
                            <p className="text-[10px] text-[#64748B] mt-0.5">
                              {log.schoolName || log.module}
                            </p>
                          </div>
                        ))}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              )}
            </div>
          )}

          {/* SECTION: SUBSCRIPTIONS & BILLING CONTROL */}
          {section === 'subscriptions' && (
            <div className="space-y-4">
              {/* Platform Expiry Policy Configuration */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Default Expired Access Governance Policy</CardTitle>
                  <CardDescription>
                    Controls portal access when a school subscription expires. School databases and records are never deleted automatically.
                  </CardDescription>
                </CardHeader>
                <CardContent className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold mb-1">Default Expired Mode</label>
                    <select
                      value={platformSettings.defaultExpiredAccessPolicy}
                      onChange={(e) =>
                        updatePlatformSettings({
                          defaultExpiredAccessPolicy: e.target.value as ExpiredAccessPolicy,
                        })
                      }
                      className="w-full h-9 px-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                    >
                      <option value="read_only">Read-Only Mode (View & Export)</option>
                      <option value="grace_period">Grace Period (Limited Days)</option>
                      <option value="blocked">Restricted Portal Login</option>
                    </select>
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Default Grace Period (Days)</label>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={platformSettings.defaultGracePeriodDays}
                      onChange={(e) =>
                        updatePlatformSettings({
                          defaultGracePeriodDays: Number(e.target.value) || 0,
                        })
                      }
                      className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                    />
                  </div>
                  <div>
                    <label className="block font-semibold mb-1">Expiry Warning Lead Time (Days)</label>
                    <input
                      type="number"
                      min={1}
                      max={60}
                      value={platformSettings.expiryWarningDays}
                      onChange={(e) =>
                        updatePlatformSettings({
                          expiryWarningDays: Math.max(1, Number(e.target.value) || 14),
                        })
                      }
                      className="w-full h-9 px-3 rounded-xl font-mono bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                    />
                  </div>
                </CardContent>
              </Card>

              {/* School Subscriptions Table */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">All School Subscriptions & Lifecycle Controls</CardTitle>
                  <CardDescription>
                    Assign plans, extend validity by days/months/years, apply discounts or complimentary days, pause, renew, or cancel
                  </CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="sp-data-table w-full text-xs text-left">
                      <thead className="font-semibold">
                        <tr>
                          <th className="py-2.5 px-4">School</th>
                          <th className="py-2.5 px-3">Plan & Cycle</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3">Start → Expiry</th>
                          <th className="py-2.5 px-3">Expired Policy</th>
                          <th className="py-2.5 px-3 text-right">Recorded Paid</th>
                          <th className="py-2.5 px-4 text-right">Manage</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                        {nonDeletedSchools.map((sch) => {
                          const sub = getSchoolSubscription(sch.id);
                          const remaining = sub ? computeRemainingDays(sub.expiryDate) : 0;
                          return (
                            <tr key={sch.id}>
                              <td className="py-2.5 px-4">
                                <button
                                  type="button"
                                  onClick={() => setSelectedSchoolId(sch.id)}
                                  className="text-left font-semibold hover:text-[#4F46E5] cursor-pointer"
                                >
                                  {sch.name}
                                  <span className="block text-[11px] font-mono font-normal text-[#64748B]">
                                    {sch.code}
                                  </span>
                                </button>
                              </td>
                              <td className="py-2.5 px-3">
                                <span className="font-semibold">{sub?.planName || sch.subscriptionPlan}</span>
                                <span className="block text-[11px] text-[#64748B] capitalize">
                                  {sub?.billingCycle || 'annual'}
                                  {sub?.discountPercent ? ` · ${sub.discountPercent}% off` : ''}
                                  {sub?.complimentaryDays ? ` · +${sub.complimentaryDays}d comp` : ''}
                                </span>
                              </td>
                              <td className="py-2.5 px-3">{renderStatusPill(sch)}</td>
                              <td className="py-2.5 px-3 font-mono text-[11px]">
                                <span>{sub?.startDate || '—'} → {sub?.expiryDate || '—'}</span>
                                <span
                                  className={`block text-[10px] ${
                                    remaining < 0
                                      ? 'text-rose-600'
                                      : remaining <= 14
                                      ? 'text-amber-600'
                                      : 'text-emerald-600'
                                  }`}
                                >
                                  {remaining >= 0 ? `${remaining} days left` : `${Math.abs(remaining)} days overdue`}
                                </span>
                              </td>
                              <td className="py-2.5 px-3 capitalize text-[#64748B]">
                                {(sub?.expiredAccessPolicy || 'read_only').replace('_', ' ')}
                              </td>
                              <td className="py-2.5 px-3 text-right font-mono font-semibold tabular-nums">
                                PKR {(sub?.amountPaid || 0).toLocaleString()}
                              </td>
                              <td className="py-2.5 px-4 text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() =>
                                      extendSchoolSubscription(sch.id, {
                                        unit: 'days',
                                        amount: 30,
                                        isComplimentary: true,
                                        notes: 'Quick 30-day complimentary extension',
                                      })
                                    }
                                  >
                                    +30d
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => setExtendModalSchool(sch)}
                                  >
                                    Extend
                                  </Button>
                                  <Button size="sm" onClick={() => setSubModalSchool(sch)}>
                                    Configure
                                  </Button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>

              {/* Subscription Mutation History */}
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Subscription History & Billing Ledger</CardTitle>
                  <CardDescription>Verified plan changes, renewals, trials, and concessions</CardDescription>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto max-h-80">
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
                        {subscriptionHistory.slice(0, 25).map((h) => {
                          const sch = schools.find((s) => s.id === h.schoolId);
                          return (
                            <tr key={h.id}>
                              <td className="py-2 px-4 font-mono text-[11px] text-[#64748B]">
                                {h.timestamp}
                              </td>
                              <td className="py-2 px-3 font-semibold">{sch?.name || h.schoolId}</td>
                              <td className="py-2 px-3 uppercase font-semibold text-[11px] text-[#4F46E5]">
                                {h.action.replace('_', ' ')}
                              </td>
                              <td className="py-2 px-3 text-[#475569] dark:text-[#CBD5E1]">{h.notes}</td>
                              <td className="py-2 px-3 text-right font-mono font-semibold tabular-nums">
                                {typeof h.amountRecorded === 'number' && h.amountRecorded > 0
                                  ? `PKR ${h.amountRecorded.toLocaleString()}`
                                  : '—'}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </div>
          )}

          {/* SECTION: SUBSCRIPTION PLANS */}
          {section === 'plans' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-[#14182E] dark:text-[#F1F5F9]">
                    Subscription Plans & Enforceable Quotas
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Limits configured here are strictly enforced by backend API guards when schools add students, staff, or access restricted modules.
                  </p>
                </div>
                <Button
                  size="sm"
                  icon={<Plus className="w-3.5 h-3.5" />}
                  onClick={() => {
                    setEditingPlan(null);
                    setPlanFormOpen(true);
                  }}
                >
                  Create New Plan
                </Button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {subscriptionPlans.map((plan) => {
                  const schoolsUsingPlan = subscriptions.filter((s) => s.planId === plan.id).length;
                  return (
                    <Card key={plan.id} className="flex flex-col justify-between">
                      <CardHeader>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <CardTitle className="text-base">{plan.name}</CardTitle>
                            <CardDescription>{plan.description}</CardDescription>
                          </div>
                          <span className="font-mono text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-500/15 text-[#4F46E5] dark:text-indigo-300">
                            {plan.code}
                          </span>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3 text-xs flex-1 flex flex-col justify-between">
                        <div className="space-y-3">
                          <div className="grid grid-cols-2 gap-2 p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
                            <div>
                              <span className="text-[10px] uppercase text-[#64748B] block">Monthly</span>
                              <span className="font-mono font-bold text-sm">
                                {plan.currency} {plan.monthlyPrice.toLocaleString()}
                              </span>
                            </div>
                            <div>
                              <span className="text-[10px] uppercase text-[#64748B] block">Annual</span>
                              <span className="font-mono font-bold text-sm">
                                {plan.currency} {plan.annualPrice.toLocaleString()}
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div className="p-2 rounded-lg border border-[#E2E8F0] dark:border-[#262C47]">
                              <span className="text-[10px] text-[#64748B] block">Max Students</span>
                              <span className="font-mono font-bold">{plan.maxStudents.toLocaleString()}</span>
                            </div>
                            <div className="p-2 rounded-lg border border-[#E2E8F0] dark:border-[#262C47]">
                              <span className="text-[10px] text-[#64748B] block">Max Teachers</span>
                              <span className="font-mono font-bold">{plan.maxTeachers.toLocaleString()}</span>
                            </div>
                            <div className="p-2 rounded-lg border border-[#E2E8F0] dark:border-[#262C47]">
                              <span className="text-[10px] text-[#64748B] block">Branches</span>
                              <span className="font-mono font-bold">{plan.maxBranches}</span>
                            </div>
                            <div className="p-2 rounded-lg border border-[#E2E8F0] dark:border-[#262C47]">
                              <span className="text-[10px] text-[#64748B] block">Storage</span>
                              <span className="font-mono font-bold">{plan.storageLimitMb.toLocaleString()} MB</span>
                            </div>
                          </div>

                          <div>
                            <p className="font-semibold mb-1.5">
                              Enabled Modules ({plan.enabledModules.length}/{ALL_SCHOOL_MODULES.length})
                            </p>
                            <div className="flex flex-wrap gap-1">
                              {plan.enabledModules.slice(0, 6).map((modKey) => {
                                const meta = ALL_SCHOOL_MODULES.find((m) => m.key === modKey);
                                return (
                                  <span
                                    key={modKey}
                                    className="px-1.5 py-0.5 rounded text-[10px] bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                                  >
                                    {meta?.label || modKey}
                                  </span>
                                );
                              })}
                              {plan.enabledModules.length > 6 && (
                                <span className="px-1.5 py-0.5 rounded text-[10px] bg-[#F8FAFC] dark:bg-[#1B2036] text-[#64748B]">
                                  +{plan.enabledModules.length - 6} more
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="pt-3 border-t border-[#E2E8F0] dark:border-[#262C47] flex items-center justify-between gap-2">
                          <span className="text-[11px] text-[#64748B]">
                            Assigned to <strong>{schoolsUsingPlan}</strong> school{schoolsUsingPlan === 1 ? '' : 's'}
                          </span>
                          <Button
                            size="sm"
                            variant="outline"
                            icon={<Edit className="w-3.5 h-3.5" />}
                            onClick={() => {
                              setEditingPlan(plan);
                              setPlanFormOpen(true);
                            }}
                          >
                            Edit Plan
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          )}

          {/* SECTION: USERS & ADMINS */}
          {section === 'users' && (
            <Card>
              <CardHeader>
                <CardTitle>School Users & Role Authorities</CardTitle>
                <CardDescription>
                  Registered principals, portal administrators, and platform governance accounts
                </CardDescription>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                  <table className="sp-data-table w-full text-xs text-left">
                    <thead className="font-semibold">
                      <tr>
                        <th className="py-2.5 px-4">User Name</th>
                        <th className="py-2.5 px-3">Email</th>
                        <th className="py-2.5 px-3">Role</th>
                        <th className="py-2.5 px-3">Assigned School / Scope</th>
                        <th className="py-2.5 px-3">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                      {platformUsers.map((u) => (
                        <tr key={u.id}>
                          <td className="py-2.5 px-4 font-semibold">{u.name}</td>
                          <td className="py-2.5 px-3 font-mono text-[#64748B]">{u.email}</td>
                          <td className="py-2.5 px-3 capitalize font-medium text-[#4F46E5]">
                            {u.role.replace('-', ' ')}
                          </td>
                          <td className="py-2.5 px-3">{u.schoolName}</td>
                          <td className="py-2.5 px-3 capitalize font-semibold text-emerald-600">
                            {u.status}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </CardContent>
            </Card>
          )}

          {/* SECTION: PLATFORM ANALYTICS */}
          {section === 'analytics' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
              <Card className="h-full flex flex-col">
                <CardHeader>
                  <CardTitle>Enrolled Students by School Tenant</CardTitle>
                  <CardDescription>Live student headcount distribution across registered institutions</CardDescription>
                </CardHeader>
                <CardContent className="flex-1 flex items-center">
                  <div className="w-full">
                    <BarChartWidget data={schoolBarData} heightClass="h-48" />
                  </div>
                </CardContent>
              </Card>

              <Card className="h-full flex flex-col">
                <CardHeader>
                  <CardTitle>Subscription Health Breakdown</CardTitle>
                  <CardDescription>Active, trial, expired, and suspended tenant distribution</CardDescription>
                </CardHeader>
                <CardContent className="flex-1 flex items-center">
                  <div className="w-full">
                    <DonutChartWidget
                      segments={subscriptionStatusDonut}
                      centerValue={nonDeletedSchools.length}
                      centerLabel="Schools"
                    />
                  </div>
                </CardContent>
              </Card>
            </div>
          )}
        </>
      )}

      {/* Modals */}
      <SchoolFormModal
        isOpen={schoolFormOpen}
        onClose={() => {
          setSchoolFormOpen(false);
          setEditingSchool(null);
        }}
        editingSchool={editingSchool}
        plans={subscriptionPlans}
        onSubmitSchool={async (payload, isEdit) => {
          if (isEdit && editingSchool) {
            return await updateSchoolSuperAdmin(editingSchool.id, payload);
          }
          return await createSchoolSuperAdmin(payload);
        }}
      />

      <SubscriptionManageModal
        isOpen={!!subModalSchool}
        onClose={() => setSubModalSchool(null)}
        school={subModalSchool}
        subscription={subModalSchool ? getSchoolSubscription(subModalSchool.id) : undefined}
        plans={subscriptionPlans}
        onSaveSubscription={assignOrUpdateSubscription}
      />

      <QuickExtendModal
        isOpen={!!extendModalSchool}
        onClose={() => setExtendModalSchool(null)}
        school={extendModalSchool}
        subscription={extendModalSchool ? getSchoolSubscription(extendModalSchool.id) : undefined}
        onExtend={extendSchoolSubscription}
      />

      <SuspendSchoolModal
        isOpen={!!suspendModalSchool}
        onClose={() => setSuspendModalSchool(null)}
        school={suspendModalSchool}
        onConfirmSuspend={(id, reason) => updateSchoolStatusSuperAdmin(id, 'suspended', reason)}
      />

      <DeleteSchoolModal
        isOpen={!!deleteModalSchool}
        onClose={() => setDeleteModalSchool(null)}
        school={deleteModalSchool}
        onDeleteSchool={async (id, mode, confirmCode) => {
          const res = await deleteSchoolSuperAdmin(id, mode, confirmCode);
          if (res.success && selectedSchoolId === id) {
            setSelectedSchoolId(null);
          }
          return res;
        }}
      />

      <PlanFormModal
        isOpen={planFormOpen}
        onClose={() => {
          setPlanFormOpen(false);
          setEditingPlan(null);
        }}
        editingPlan={editingPlan}
        onSavePlan={async (payload, planId) => {
          if (planId) return await updateSubscriptionPlan(planId, payload);
          return await createSubscriptionPlan(payload);
        }}
      />
    </div>
  );
};
