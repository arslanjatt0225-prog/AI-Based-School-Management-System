import React, { useMemo } from 'react';
import {
  GraduationCap,
  Users,
  CreditCard,
  CalendarDays,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  BookOpen,
  UserCheck,
  UserPlus,
  Sparkles,
  Settings,
  Megaphone,
  TrendingUp,
  BarChart3,
  Zap,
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
import { Button } from '../../components/ui/Button';
import { BarChartWidget, DonutChartWidget } from '../../components/ui/Charts';
import { useSchoolData } from '../../context/SchoolDataContext';
import { mockAuditLogs, mockWhatsAppDeliveries } from '../../services/mockData';

interface SchoolAdminDashboardProps {
  onNavigate: (navId: string) => void;
  schoolId?: string;
}

const CHART_PALETTE = ['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#06B6D4', '#EC4899'];

export const SchoolAdminDashboard: React.FC<SchoolAdminDashboardProps> = ({
  onNavigate,
}) => {
  const {
    activeSchool,
    students,
    teachers,
    classes,
    attendanceRecords,
    feeChallans,
    examinations,
    generatedPapers,
    marksRecords,
  } = useSchoolData();

  // Tenant-scoped collections
  const schoolStudents = useMemo(
    () => students.filter((s) => s.schoolId === activeSchool.id),
    [students, activeSchool.id]
  );
  const schoolTeachers = useMemo(
    () => teachers.filter((t) => t.schoolId === activeSchool.id),
    [teachers, activeSchool.id]
  );
  const schoolClasses = useMemo(
    () => classes.filter((c) => c.schoolId === activeSchool.id),
    [classes, activeSchool.id]
  );
  const schoolExams = useMemo(
    () => examinations.filter((e) => e.schoolId === activeSchool.id),
    [examinations, activeSchool.id]
  );
  const schoolPapers = useMemo(
    () => generatedPapers.filter((p) => p.schoolId === activeSchool.id),
    [generatedPapers, activeSchool.id]
  );

  const schoolAttendance = useMemo(
    () => attendanceRecords.filter((r) => r.schoolId === activeSchool.id),
    [attendanceRecords, activeSchool.id]
  );

  // Core counts
  const totalStudents = schoolStudents.length;
  const totalTeachers = schoolTeachers.length;
  const activeTeachersCount = schoolTeachers.filter((t) => t.status === 'active').length;
  const onLeaveTeachersCount = schoolTeachers.filter((t) => t.status !== 'active').length;
  const totalClasses = schoolClasses.length;
  const studentTeacherRatio =
    totalTeachers > 0 ? Math.max(1, Math.round(totalStudents / totalTeachers)) : 0;

  // Attendance Overview (strictly computed from school-scoped attendanceRecords)
  const presentCount = schoolAttendance.filter((r) => r.status === 'present').length;
  const absentCount = schoolAttendance.filter((r) => r.status === 'absent').length;
  const lateCount = schoolAttendance.filter((r) => r.status === 'late').length;
  const leaveCount = schoolAttendance.filter((r) => r.status === 'leave').length;
  const totalMarked = presentCount + absentCount + lateCount + leaveCount;
  const attendancePct =
    totalMarked > 0 ? Math.round(((presentCount + lateCount) / totalMarked) * 100) : 0;
  const attendanceRate = totalMarked > 0 ? `${attendancePct}%` : '0%';

  // Fee Management Overview (strictly computed from feeChallans + student outstanding balances)
  const schoolStudentIds = useMemo(
    () => new Set(schoolStudents.map((s) => s.id)),
    [schoolStudents]
  );
  const relevantChallans = useMemo(() => {
    const matched = feeChallans.filter(
      (c) =>
        (c.studentId && schoolStudentIds.has(c.studentId)) ||
        schoolStudents.some((s) => s.name === c.studentName)
    );
    return matched.length > 0 ? matched : feeChallans;
  }, [feeChallans, schoolStudentIds, schoolStudents]);

  const totalBilled = relevantChallans.reduce((sum, c) => sum + c.amount, 0);
  const totalCollected = relevantChallans
    .filter((c) => c.status === 'paid')
    .reduce((sum, c) => sum + c.amount, 0);
  const totalUnpaidChallan = relevantChallans
    .filter((c) => c.status === 'unpaid')
    .reduce((sum, c) => sum + c.amount, 0);
  const totalOverdueChallan = relevantChallans
    .filter((c) => c.status === 'overdue')
    .reduce((sum, c) => sum + c.amount, 0);
  const totalPendingChallan = totalUnpaidChallan + totalOverdueChallan;
  const paidChallansCount = relevantChallans.filter((c) => c.status === 'paid').length;
  const collectionPct = totalBilled > 0 ? Math.round((totalCollected / totalBilled) * 100) : 0;

  const studentOutstandingTotal = schoolStudents.reduce(
    (acc, s) => acc + (s.outstandingBalance || 0),
    0
  );
  const defaulterStudents = schoolStudents.filter(
    (s) => s.feeStatus === 'due' || s.outstandingBalance > 0
  );

  // Student Overview: Class-wise distribution from actual schoolStudents
  const classDistribution = useMemo(() => {
    const counts = new Map<string, number>();
    schoolStudents.forEach((s) => {
      const key = s.class || 'Unassigned';
      counts.set(key, (counts.get(key) || 0) + 1);
    });
    return Array.from(counts.entries()).map(([label, value], idx) => ({
      label,
      value,
      color: CHART_PALETTE[idx % CHART_PALETTE.length],
    }));
  }, [schoolStudents]);

  // Academic Performance
  const academicPerformanceData = useMemo(() => {
    const schoolStudentNames = new Set(schoolStudents.map((s) => s.name));
    const relevantMarks = marksRecords.filter((m) => schoolStudentNames.has(m.studentName));

    if (relevantMarks.length > 0) {
      const byClass = new Map<string, { obtained: number; total: number }>();
      relevantMarks.forEach((m) => {
        const studentMatch = schoolStudents.find((s) => s.name === m.studentName);
        const key = studentMatch?.class || 'Assessed';
        const cur = byClass.get(key) || { obtained: 0, total: 0 };
        byClass.set(key, {
          obtained: cur.obtained + m.obtainedMarks,
          total: cur.total + m.totalMarks,
        });
      });

      return Array.from(byClass.entries()).map(([label, agg], idx) => {
        const pct = agg.total > 0 ? Math.round((agg.obtained / agg.total) * 100) : 0;
        return {
          label,
          value: pct,
          displayValue: `${pct}%`,
          color: CHART_PALETTE[idx % CHART_PALETTE.length],
        };
      });
    }

    const byClass = new Map<string, { sum: number; count: number }>();
    schoolStudents.forEach((s) => {
      const key = s.class || 'Cohort';
      const cur = byClass.get(key) || { sum: 0, count: 0 };
      byClass.set(key, { sum: cur.sum + (s.attendanceRate || 0), count: cur.count + 1 });
    });

    return Array.from(byClass.entries()).map(([label, agg], idx) => {
      const avg = agg.count > 0 ? Math.round(agg.sum / agg.count) : 0;
      return {
        label,
        value: avg,
        displayValue: `${avg}%`,
        color: CHART_PALETTE[idx % CHART_PALETTE.length],
      };
    });
  }, [marksRecords, schoolStudents]);

  // Announcements & Live Academy Notices
  const announcements = useMemo(() => {
    const examNotices = schoolExams.slice(0, 2).map((exam) => ({
      id: `ann-${exam.id}`,
      title: exam.name,
      detail: `${exam.type} · ${exam.schedules.length} paper(s) · Status: ${exam.status}`,
      meta: `${exam.startDate} to ${exam.endDate}`,
      tone: 'indigo' as const,
      actionNav: 'examinations',
    }));
    const dispatchNotices = mockWhatsAppDeliveries.slice(0, 2).map((wa) => ({
      id: `wa-${wa.id}`,
      title: `${wa.type} Notice — ${wa.recipientName}`,
      detail: wa.preview,
      meta: `${wa.status} · ${wa.timestamp}`,
      tone: wa.status === 'Delivered' ? ('green' as const) : ('orange' as const),
      actionNav: 'notifications',
    }));
    return [...examNotices, ...dispatchNotices];
  }, [schoolExams]);

  const upcomingSchedules = useMemo(
    () =>
      schoolExams.flatMap((ex) =>
        ex.schedules.map((sch) => ({ ...sch, examName: ex.name }))
      ),
    [schoolExams]
  );

  const recentAdmissions = schoolStudents.slice(0, 4);
  const publishedPapersCount = schoolPapers.filter(
    (p) => p.status === 'Approved' || p.status === 'Published'
  ).length;

  const quickActions = [
    {
      label: 'Student Admissions',
      desc: 'Enroll or manage roster',
      icon: UserPlus,
      nav: 'students',
      iconGrad: 'from-blue-500 to-indigo-600 shadow-blue-500/25',
      hoverBorder: 'hover:border-blue-300 dark:hover:border-blue-500/50',
    },
    {
      label: 'Mark Attendance',
      desc: 'Daily cohort roll call',
      icon: UserCheck,
      nav: 'attendance',
      iconGrad: 'from-violet-500 to-purple-600 shadow-violet-500/25',
      hoverBorder: 'hover:border-violet-300 dark:hover:border-violet-500/50',
    },
    {
      label: 'Fee Challans',
      desc: 'Billing & collections',
      icon: CreditCard,
      nav: 'fees',
      iconGrad: 'from-amber-500 to-orange-600 shadow-orange-500/25',
      hoverBorder: 'hover:border-amber-300 dark:hover:border-amber-500/50',
    },
    {
      label: 'Create Exam',
      desc: 'Schedule assessments',
      icon: CalendarDays,
      nav: 'create-exam',
      iconGrad: 'from-emerald-500 to-teal-600 shadow-emerald-500/25',
      hoverBorder: 'hover:border-emerald-300 dark:hover:border-emerald-500/50',
    },
    {
      label: 'AI Paper Studio',
      desc: 'Generate from textbooks',
      icon: Sparkles,
      nav: 'paper-generator',
      iconGrad: 'from-cyan-500 to-sky-600 shadow-cyan-500/25',
      hoverBorder: 'hover:border-cyan-300 dark:hover:border-cyan-500/50',
    },
    {
      label: 'School Settings',
      desc: 'Branding & session',
      icon: Settings,
      nav: 'settings',
      iconGrad: 'from-pink-500 to-rose-600 shadow-pink-500/25',
      hoverBorder: 'hover:border-pink-300 dark:hover:border-pink-500/50',
    },
  ];

  return (
    <div className="space-y-4">
      {/* Vibrant Animated Welcome Banner */}
      <div
        className="relative overflow-hidden rounded-2xl px-4 py-4 sm:px-6 sm:py-5 text-white saas-card-shadow sp-card-stagger"
        style={{
          background:
            'linear-gradient(125deg, var(--school-secondary, #141A3B) 0%, #243076 42%, var(--school-primary, #4F46E5) 78%, var(--school-accent, #7C3AED) 108%)',
        }}
      >
        {/* Decorative Ambient Mesh Orbs */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-12 w-56 h-56 rounded-full bg-cyan-400/20 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-20 left-1/3 w-64 h-64 rounded-full bg-pink-500/15 blur-3xl"
        />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-white p-2 flex items-center justify-center shrink-0 shadow-xl ring-2 ring-white/25">
              <img
                src={activeSchool.logoUrl || '/logo/schoolpro-logo.svg'}
                alt="Al Miftah Academy"
                className="w-full h-full object-contain"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).style.display = 'none';
                }}
              />
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-indigo-100/90">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/15 font-bold text-white backdrop-blur-xs">
                  Al Miftah Academy
                </span>
                <span className="font-semibold text-cyan-200 truncate">
                  {activeSchool.name} ({activeSchool.campusName})
                </span>
                <span className="hidden sm:inline font-mono text-white/75">
                  · Session {activeSchool.academicSession || '2026–2027'}
                </span>
              </div>
              <h1 className="text-lg sm:text-xl font-extrabold text-white tracking-tight leading-snug mt-1">
                Dashboard
              </h1>
              <p className="text-xs text-indigo-100/85 leading-snug mt-0.5 max-w-2xl">
                Welcome back, Admin · Managing {totalStudents} students across {totalClasses} classes, {totalTeachers}{' '}
                faculty members, and {schoolExams.length} examination cycles.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {/* Crisp Educational Vector Accent (Hidden on small mobile) */}
            <svg
              aria-hidden="true"
              className="hidden xl:block w-24 h-16 shrink-0 sp-float-gentle opacity-90"
              viewBox="0 0 120 80"
              fill="none"
            >
              <rect x="8" y="16" width="66" height="48" rx="10" fill="white" fillOpacity="0.14" stroke="white" strokeOpacity="0.3" />
              <rect x="16" y="26" width="22" height="6" rx="3" fill="#38BDF8" />
              <rect x="16" y="38" width="46" height="4" rx="2" fill="white" fillOpacity="0.7" />
              <rect x="16" y="47" width="34" height="4" rx="2" fill="white" fillOpacity="0.45" />
              <circle cx="90" cy="40" r="22" fill="url(#bannerOrb)" />
              <path d="M80 41l6 6 14-14" stroke="white" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
              <defs>
                <linearGradient id="bannerOrb" x1="68" y1="18" x2="112" y2="62" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#22D3EE" />
                  <stop offset="1" stopColor="#10B981" />
                </linearGradient>
              </defs>
            </svg>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onNavigate('textbooks')}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-semibold text-white transition cursor-pointer backdrop-blur-xs"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Textbook Ingestion</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('students')}
                className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-white text-[#141A3B] hover:bg-indigo-50 text-xs font-bold shadow-md transition cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Student Admissions</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Campus Overview Section */}
      <div className="space-y-2.5">
        <SectionDivider icon={<TrendingUp />} label="Campus Overview" tone="blue" />

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          <StatCard
            label="Total Students"
            value={totalStudents.toLocaleString()}
            subtext={`${totalClasses} active classes`}
            icon={<GraduationCap className="w-4.5 h-4.5" />}
            tone="blue"
            onClick={() => onNavigate('students')}
          />
          <StatCard
            label="Total Teachers"
            value={totalTeachers}
            subtext={
              totalTeachers > 0
                ? `${activeTeachersCount} active · 1:${studentTeacherRatio} ratio`
                : 'Faculty roster'
            }
            icon={<Users className="w-4.5 h-4.5" />}
            tone="purple"
            onClick={() => onNavigate('faculty')}
          />
          <StatCard
            label="Attendance Today"
            value={attendanceRate}
            subtext={`${presentCount} present · ${absentCount} absent`}
            icon={<CheckCircle2 className="w-4.5 h-4.5" />}
            tone="green"
            onClick={() => onNavigate('attendance')}
          />
          <StatCard
            label="Collected Fees"
            value={`Rs. ${totalCollected.toLocaleString()}`}
            subtext={`${paidChallansCount} of ${relevantChallans.length} challans paid`}
            icon={<CreditCard className="w-4.5 h-4.5" />}
            tone="cyan"
            onClick={() => onNavigate('fees')}
          />
          <StatCard
            label="Pending & Overdue"
            value={`Rs. ${(totalPendingChallan || studentOutstandingTotal).toLocaleString()}`}
            subtext={`${defaulterStudents.length} pending student accounts`}
            icon={<AlertCircle className="w-4.5 h-4.5" />}
            tone="orange"
            onClick={() => onNavigate('fee-defaulters')}
          />
          <StatCard
            label="Examinations"
            value={schoolExams.length}
            subtext={`${publishedPapersCount} approved / published papers`}
            icon={<CalendarDays className="w-4.5 h-4.5" />}
            tone="pink"
            onClick={() => onNavigate('examinations')}
          />
        </div>
      </div>

      {/* Colorful Interactive Quick Actions Grid */}
      <div className="space-y-2.5">
        <SectionDivider icon={<Zap />} label="Quick Actions" tone="purple" />
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {quickActions.map((qa) => {
            const Icon = qa.icon;
            return (
              <button
                key={qa.nav}
                type="button"
                title={qa.desc}
                onClick={() => onNavigate(qa.nav)}
                className={`group sp-glossy-card rounded-2xl border border-[#E2E8F0] dark:border-[#262C47] ${qa.hoverBorder} p-3 text-left saas-card-shadow hover:saas-card-shadow-hover hover:-translate-y-0.5 active:translate-y-0 transition-all duration-200 cursor-pointer flex items-center gap-2.5`}
              >
                <span
                  className={`w-9 h-9 rounded-xl bg-gradient-to-br ${qa.iconGrad} text-white flex items-center justify-center shrink-0 shadow-md transition-transform duration-200 group-hover:scale-105 group-hover:rotate-3`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-bold text-[#14182E] dark:text-[#F1F5F9] truncate leading-tight">
                    {qa.label}
                  </p>
                  <p className="text-[10.5px] text-[#64748B] dark:text-[#94A3B8] truncate mt-0.5">
                    {qa.desc}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 1 Overview */}
      <div className="space-y-2.5">
        <SectionDivider icon={<BarChart3 />} label="Students, Attendance & Fees Overview" tone="cyan" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
          <Card accentTone="blue" className="lg:col-span-4 h-full flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div className="min-w-0">
                <CardTitle>Student Overview</CardTitle>
                <CardDescription>Enrolled distribution by class</CardDescription>
              </div>
              <Button size="sm" variant="ghost" onClick={() => onNavigate('students')}>
                Directory <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="flex-1 flex items-center">
              {classDistribution.length > 0 ? (
                <div className="w-full">
                  <DonutChartWidget
                    centerValue={totalStudents}
                    centerLabel="Students"
                    segments={classDistribution}
                  />
                </div>
              ) : (
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] py-4 text-center w-full">
                  No student records found for this campus.
                </p>
              )}
            </CardContent>
          </Card>

          <Card accentTone="green" className="lg:col-span-4 h-full flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div className="min-w-0">
                <CardTitle>Attendance Overview</CardTitle>
                <CardDescription>Live roll-call register summary</CardDescription>
              </div>
              <Button size="sm" variant="ghost" onClick={() => onNavigate('attendance')}>
                Register <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="flex-1 flex items-center">
              <div className="w-full">
                <DonutChartWidget
                  centerValue={attendanceRate}
                  centerLabel="Present"
                  segments={[
                    { label: 'Present On-Time', value: presentCount, color: '#10B981' },
                    { label: 'Late Arrival', value: lateCount, color: '#F59E0B' },
                    { label: 'Official Leave', value: leaveCount, color: '#6366F1' },
                    { label: 'Absent', value: absentCount, color: '#F43F5E' },
                  ]}
                />
              </div>
            </CardContent>
          </Card>

          <Card accentTone="cyan" className="lg:col-span-4 h-full flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div className="min-w-0">
                <CardTitle>Fee Management Overview</CardTitle>
                <CardDescription>Realized vs pending cycle balances</CardDescription>
              </div>
              <Button size="sm" variant="ghost" onClick={() => onNavigate('fees')}>
                Challans <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="flex-1 flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="font-semibold text-[#475569] dark:text-[#CBD5E1]">
                    Challan Realization
                  </span>
                  <span className="font-mono font-bold text-indigo-600 dark:text-indigo-300 tabular-nums">
                    {collectionPct}% Collected
                  </span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-[#EEF2FF] dark:bg-[#1B2036] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${collectionPct}%`,
                      background:
                        'linear-gradient(90deg, var(--school-primary, #4F46E5), #06B6D4, #10B981)',
                    }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div className="p-2.5 rounded-xl bg-blue-50/60 dark:bg-blue-500/10 border border-blue-200/70 dark:border-blue-500/25">
                  <span className="text-[10px] font-semibold text-blue-600 dark:text-blue-300 block">
                    Total Billed
                  </span>
                  <span className="text-[13px] font-bold text-[#14182E] dark:text-[#F1F5F9] tabular-nums mt-0.5 block">
                    Rs. {totalBilled.toLocaleString()}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-emerald-50/70 dark:bg-emerald-500/15 border border-emerald-200/70 dark:border-emerald-500/30">
                  <span className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-300 block">
                    Collected
                  </span>
                  <span className="text-[13px] font-bold text-emerald-600 dark:text-emerald-300 tabular-nums mt-0.5 block">
                    Rs. {totalCollected.toLocaleString()}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-amber-50/70 dark:bg-amber-500/15 border border-amber-200/70 dark:border-amber-500/30">
                  <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-300 block">
                    Unpaid Challans
                  </span>
                  <span className="text-[13px] font-bold text-amber-600 dark:text-amber-300 tabular-nums mt-0.5 block">
                    Rs. {totalUnpaidChallan.toLocaleString()}
                  </span>
                </div>
                <div className="p-2.5 rounded-xl bg-rose-50/70 dark:bg-rose-500/15 border border-rose-200/70 dark:border-rose-500/30">
                  <span className="text-[10px] font-semibold text-rose-600 dark:text-rose-300 block">
                    Overdue Arrears
                  </span>
                  <span className="text-[13px] font-bold text-rose-600 dark:text-rose-300 tabular-nums mt-0.5 block">
                    Rs. {totalOverdueChallan.toLocaleString()}
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Row 2: Academic Performance + Teachers Overview + Upcoming Exams */}
      <div className="space-y-2.5">
        <SectionDivider icon={<BookOpen />} label="Academics, Faculty & Exam Schedule" tone="green" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
          <Card accentTone="purple" className="lg:col-span-5 h-full flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div className="min-w-0">
                <CardTitle>Academic Performance</CardTitle>
                <CardDescription>
                  {marksRecords.length > 0
                    ? 'Average scored percentage by class from exam marks'
                    : 'Average cohort attendance standing by class'}
                </CardDescription>
              </div>
              <Button size="sm" variant="ghost" onClick={() => onNavigate('item-analysis')}>
                Analytics <TrendingUp className="w-3.5 h-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="flex-1 flex items-center">
              {academicPerformanceData.length > 0 ? (
                <div className="w-full">
                  <BarChartWidget data={academicPerformanceData} heightClass="h-36" />
                </div>
              ) : (
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] py-8 text-center w-full">
                  No academic records evaluated yet.
                </p>
              )}
            </CardContent>
          </Card>

          <Card accentTone="indigo" className="lg:col-span-4 h-full flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div className="min-w-0">
                <CardTitle>Teachers Overview</CardTitle>
                <CardDescription>
                  {activeTeachersCount} Active · {onLeaveTeachersCount} On Leave
                </CardDescription>
              </div>
              <Button size="sm" variant="ghost" onClick={() => onNavigate('faculty')}>
                Faculty <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="p-0 flex-1">
              <div className="divide-y divide-[#EFF3FA] dark:divide-[#1D223A] text-xs">
                {schoolTeachers.slice(0, 4).map((t, idx) => (
                  <div
                    key={t.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2.5 hover:bg-[#EEF3FC]/60 dark:hover:bg-[#1B2036] transition"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-7 h-7 rounded-lg text-[10px] font-bold text-white flex items-center justify-center shrink-0 shadow-xs"
                        style={{ backgroundColor: CHART_PALETTE[idx % CHART_PALETTE.length] }}
                      >
                        {t.name
                          .split(' ')
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join('')}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-[#14182E] dark:text-[#F1F5F9] truncate">
                          {t.name}
                        </p>
                        <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                          {t.department || 'Academic Faculty'} · {t.subjects.slice(0, 2).join(', ')}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[10px] font-bold capitalize shrink-0 ${
                        t.status === 'active'
                          ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                          : 'bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-300'
                      }`}
                    >
                      {t.status === 'on_leave' ? 'On Leave' : 'Active'}
                    </span>
                  </div>
                ))}
                {schoolTeachers.length === 0 && (
                  <p className="p-4 text-center text-[#64748B] dark:text-[#94A3B8]">
                    No teachers assigned yet.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>

          <Card accentTone="orange" className="lg:col-span-3 h-full flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div className="min-w-0">
                <CardTitle>Exam Schedule</CardTitle>
                <CardDescription>{upcomingSchedules.length} scheduled papers</CardDescription>
              </div>
              <Button size="sm" variant="ghost" onClick={() => onNavigate('examinations')}>
                Hub <ArrowRight className="w-3.5 h-3.5" />
              </Button>
            </CardHeader>
            <CardContent className="p-0 flex-1">
              <div className="divide-y divide-[#EFF3FA] dark:divide-[#1D223A] text-xs">
                {upcomingSchedules.slice(0, 4).map((sch) => (
                  <div
                    key={sch.id}
                    className="px-3.5 py-2.5 hover:bg-[#EEF3FC]/60 dark:hover:bg-[#1B2036] transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#14182E] dark:text-[#F1F5F9] truncate">
                        {sch.subjectName}
                      </span>
                      <span className="font-mono text-[10px] text-purple-600 dark:text-purple-300 bg-purple-50 dark:bg-purple-500/15 px-1.5 py-0.5 rounded-md font-bold shrink-0">
                        {sch.totalMarks}m
                      </span>
                    </div>
                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5 truncate">
                      {sch.className} ({sch.section}) · {sch.mode}
                    </p>
                    <p className="text-[10px] font-mono text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                      {sch.date} · {sch.startTime}
                    </p>
                  </div>
                ))}
                {upcomingSchedules.length === 0 && (
                  <p className="p-4 text-center text-[#64748B] dark:text-[#94A3B8]">
                    No exams scheduled yet.
                  </p>
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Row 3: Announcements, Recent Admissions & Audit Stream */}
      <div className="space-y-2.5">
        <SectionDivider icon={<Megaphone />} label="Announcements, Admissions & Audit Stream" tone="pink" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch">
          <Card accentTone="pink" className="lg:col-span-4 h-full flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Megaphone className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <CardTitle>Announcements</CardTitle>
                  <CardDescription>Academy notices & dispatches</CardDescription>
                </div>
              </div>
              <Button size="sm" variant="outline" onClick={() => onNavigate('notifications')}>
                All Alerts
              </Button>
            </CardHeader>
            <CardContent className="p-0 flex-1">
              <div className="divide-y divide-[#EFF3FA] dark:divide-[#1D223A] text-xs">
                {announcements.map((ann) => (
                  <button
                    key={ann.id}
                    type="button"
                    onClick={() => onNavigate(ann.actionNav)}
                    className="w-full text-left px-3.5 py-2.5 hover:bg-[#EEF3FC]/60 dark:hover:bg-[#1B2036] transition cursor-pointer"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#14182E] dark:text-[#F1F5F9] truncate">
                        {ann.title}
                      </span>
                      <span className="text-[10px] font-mono text-[#64748B] dark:text-[#94A3B8] shrink-0">
                        {ann.meta}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5 line-clamp-1">
                      {ann.detail}
                    </p>
                  </button>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card accentTone="teal" className="lg:col-span-4 h-full flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div className="min-w-0">
                <CardTitle>Recent Admissions</CardTitle>
                <CardDescription>Enrolled students for active session</CardDescription>
              </div>
              <Button size="sm" variant="outline" onClick={() => onNavigate('students')}>
                View All
              </Button>
            </CardHeader>
            <CardContent className="p-0 flex-1">
              <div className="divide-y divide-[#EFF3FA] dark:divide-[#1D223A] text-xs">
                {recentAdmissions.map((s, idx) => (
                  <div
                    key={s.id}
                    className="px-3.5 py-2.5 flex items-center justify-between gap-2.5 hover:bg-[#EEF3FC]/60 dark:hover:bg-[#1B2036] transition"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className="w-7 h-7 rounded-lg text-[10px] font-bold text-white flex items-center justify-center shrink-0 shadow-xs"
                        style={{ backgroundColor: CHART_PALETTE[(idx + 2) % CHART_PALETTE.length] }}
                      >
                        {s.name
                          .split(' ')
                          .map((n) => n[0])
                          .slice(0, 2)
                          .join('')}
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-[#14182E] dark:text-[#F1F5F9] truncate">
                          {s.name}
                        </p>
                        <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] truncate">
                          Roll #{s.rollNo} · {s.class} ({s.section})
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-[10px] font-mono font-bold text-emerald-600 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 px-1.5 py-0.5 rounded-md">
                        Grade {s.academicGrade}
                      </span>
                      <p className="text-[10px] text-[#64748B] dark:text-[#94A3B8] font-mono mt-0.5">
                        {s.admissionDate}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card accentTone="blue" className="lg:col-span-4 h-full flex flex-col">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <div className="min-w-0">
                <CardTitle>Administrative Activity</CardTitle>
                <CardDescription>Recent academy audit stream</CardDescription>
              </div>
              <Button size="sm" variant="outline" onClick={() => onNavigate('audit-logs')}>
                Audit Stream
              </Button>
            </CardHeader>
            <CardContent className="p-0 flex-1">
              <div className="divide-y divide-[#EFF3FA] dark:divide-[#1D223A] text-xs">
                {mockAuditLogs.slice(0, 4).map((log) => (
                  <div
                    key={log.id}
                    className="px-3.5 py-2.5 hover:bg-[#EEF3FC]/60 dark:hover:bg-[#1B2036] transition"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-[#14182E] dark:text-[#F1F5F9] truncate">
                        {log.actorName}
                      </span>
                      <span className="text-[10px] text-[#64748B] dark:text-[#94A3B8] font-mono shrink-0">
                        {log.timestamp.split(' ')[1]}
                      </span>
                    </div>
                    <p className="text-[#475569] dark:text-[#CBD5E1] mt-0.5 font-medium truncate">
                      {log.action}
                    </p>
                    <p className="text-[10px] text-indigo-600 dark:text-indigo-400 mt-0.5 font-mono font-semibold">
                      {log.module}
                    </p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
