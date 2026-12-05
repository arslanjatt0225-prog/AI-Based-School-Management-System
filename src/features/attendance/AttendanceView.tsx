import React, { useMemo, useState } from 'react';
import {
  Clock,
  CheckCircle2,
  XCircle,
  Send,
  CalendarDays,
  Users,
  Check,
  BarChart3,
  ClipboardCheck,
  RotateCcw,
  FileEdit,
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
import { Modal } from '../../components/ui/Modal';
import { SchoolBrandingHeader } from '../../components/layout/SchoolBrandingHeader';
import { AttendanceEntry, AttendanceStatus } from '../../types';
import { useSchoolData } from '../../context/SchoolDataContext';
import { cn } from '../../lib/utils';

interface AttendanceViewProps {
  schoolId?: string;
}

function extractGradeNumber(className: string): number {
  const match = className.match(/\d+/);
  return match ? Number(match[0]) : 999;
}

export const AttendanceView: React.FC<AttendanceViewProps> = () => {
  const {
    activeSchool,
    classes,
    students,
    attendanceRecords,
    updateAttendanceStatus,
    bulkMarkAttendancePresent,
    updateAttendanceEntry,
    updateAttendanceLeaveNote,
    showToast,
  } = useSchoolData();

  const [selectedSession, setSelectedSession] = useState(
    activeSchool.academicSession || '2026–2027'
  );
  const [selectedDate, setSelectedDate] = useState('2026-03-09');
  const [selectedClass, setSelectedClass] = useState('All');
  const [selectedSection, setSelectedSection] = useState('All');
  const [activeTab, setActiveTab] = useState<'marking' | 'reports'>('marking');
  const [reportType, setReportType] = useState<'daily' | 'absent' | 'late' | 'leave'>('daily');

  // Optional modal strictly for Leave authorization metadata
  const [editingLeaveRecord, setEditingLeaveRecord] = useState<AttendanceEntry | null>(null);

  // Scope attendance records to active school
  const schoolRecords = useMemo(
    () => attendanceRecords.filter((r) => r.schoolId === activeSchool.id),
    [attendanceRecords, activeSchool.id]
  );

  // Dynamic Class options from classes, students, and attendance records
  const classOptions = useMemo(() => {
    const set = new Set<string>();
    classes
      .filter((c) => c.schoolId === activeSchool.id)
      .forEach((c) => {
        if (c.name) set.add(c.name);
      });
    students
      .filter((s) => s.schoolId === activeSchool.id)
      .forEach((s) => {
        if (s.class) set.add(s.class);
      });
    schoolRecords.forEach((r) => {
      if (r.class) set.add(r.class);
    });
    return Array.from(set).sort((a, b) => {
      const diff = extractGradeNumber(a) - extractGradeNumber(b);
      return diff !== 0 ? diff : a.localeCompare(b);
    });
  }, [classes, students, schoolRecords, activeSchool.id]);

  // Dynamic Section options scoped to selectedClass when chosen
  const sectionOptions = useMemo(() => {
    const set = new Set<string>();
    classes
      .filter(
        (c) =>
          c.schoolId === activeSchool.id &&
          (selectedClass === 'All' || c.name === selectedClass)
      )
      .forEach((c) => {
        if (c.section) set.add(c.section);
      });
    students
      .filter(
        (s) =>
          s.schoolId === activeSchool.id &&
          (selectedClass === 'All' || s.class === selectedClass)
      )
      .forEach((s) => {
        if (s.section) set.add(s.section);
      });
    schoolRecords
      .filter((r) => selectedClass === 'All' || r.class === selectedClass)
      .forEach((r) => {
        if (r.section) set.add(r.section);
      });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [classes, students, schoolRecords, activeSchool.id, selectedClass]);

  const handleClassFilterChange = (nextClass: string) => {
    setSelectedClass(nextClass);
    setSelectedSection('All');
  };

  // Filtered attendance records
  const records = useMemo(() => {
    return schoolRecords.filter((r) => {
      if (selectedClass !== 'All' && r.class !== selectedClass) return false;
      if (selectedSection !== 'All' && r.section !== selectedSection) return false;
      return true;
    });
  }, [schoolRecords, selectedClass, selectedSection]);

  // Metrics
  const totalCount = records.length;
  const presentCount = records.filter((r) => r.status === 'present').length;
  const absentCount = records.filter((r) => r.status === 'absent').length;
  const lateCount = records.filter((r) => r.status === 'late').length;
  const leaveCount = records.filter((r) => r.status === 'leave').length;
  const attendanceRate =
    totalCount > 0 ? Math.round(((presentCount + lateCount) / totalCount) * 100) : 0;

  const hasActiveFilter = selectedClass !== 'All' || selectedSection !== 'All';

  const handleStatusChange = (recordId: string, newStatus: AttendanceStatus) => {
    updateAttendanceStatus(recordId, newStatus);
  };

  const handleBulkMarkPresent = () => {
    const visibleIds = records.map((r) => r.id);
    bulkMarkAttendancePresent(hasActiveFilter ? visibleIds : undefined);
  };

  const handleSaveLeaveDetails = (updated: AttendanceEntry) => {
    updateAttendanceEntry(updated);
    setEditingLeaveRecord(null);
  };

  const handleSendAbsenceAlerts = () => {
    showToast({
      type: 'info',
      message: `Dispatched ${absentCount} automated WhatsApp absence alert(s).`,
      description: 'Sent to registered guardian phone numbers.',
    });
  };

  const scopeLabel =
    selectedClass === 'All'
      ? 'All Students'
      : selectedSection === 'All'
      ? `${selectedClass} (All Sections)`
      : `${selectedClass} · ${selectedSection}`;

  return (
    <div className="space-y-4">
      {/* School Branding Header */}
      <SchoolBrandingHeader
        school={activeSchool}
        accentTone="violet"
        title="Daily Attendance"
        subtitle="Quick Roll Call & Leave Register"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              icon={<Send className="w-3.5 h-3.5 text-[#4F46E5] dark:text-[#818CF8]" />}
              onClick={handleSendAbsenceAlerts}
              disabled={absentCount === 0}
            >
              Send Absence Alerts ({absentCount})
            </Button>
            <Button
              size="sm"
              variant="secondary"
              icon={<Check className="w-3.5 h-3.5 text-emerald-400" />}
              onClick={handleBulkMarkPresent}
              disabled={records.length === 0}
            >
              Mark All Present
            </Button>
          </div>
        }
      />

      {/* Summary KPI Cards Grid */}
      <div className="space-y-2.5">
        <SectionDivider icon={<ClipboardCheck />} label="Daily Attendance Summary" tone="purple" />
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          <StatCard
            label="Total Cohort"
            value={totalCount}
            subtext={scopeLabel}
            icon={<Users className="w-4 h-4" />}
            tone="blue"
          />
          <StatCard
            label="Present"
            value={presentCount}
            subtext={`${totalCount > 0 ? Math.round((presentCount / totalCount) * 100) : 0}% on-time`}
            icon={<CheckCircle2 className="w-4 h-4" />}
            tone="green"
          />
          <StatCard
            label="Absent"
            value={absentCount}
            subtext="Marked absent"
            icon={<XCircle className="w-4 h-4" />}
            tone="red"
          />
          <StatCard
            label="Late Arrivals"
            value={lateCount}
            subtext="After 08:00 AM"
            icon={<Clock className="w-4 h-4" />}
            tone="orange"
          />
          <StatCard
            label="On Leave"
            value={leaveCount}
            subtext="Leave note optional"
            icon={<CalendarDays className="w-4 h-4" />}
            tone="indigo"
          />
          <StatCard
            label="Overall Rate"
            value={`${attendanceRate}%`}
            subtext="Present + Late rate"
            icon={<BarChart3 className="w-4 h-4" />}
            tone="cyan"
          />
        </div>
      </div>

      {/* Unified Tabs */}
      <Tabs
        activeTab={activeTab}
        onChange={(id) => setActiveTab(id as 'marking' | 'reports')}
        tabs={[
          {
            id: 'marking',
            label: 'Daily Attendance Marking',
            icon: <ClipboardCheck className="w-3.5 h-3.5" />,
            badge: totalCount,
          },
          {
            id: 'reports',
            label: 'Attendance Reports & Analytics',
            icon: <BarChart3 className="w-3.5 h-3.5" />,
          },
        ]}
      />

      {/* TAB 1: DAILY ATTENDANCE MARKING */}
      {activeTab === 'marking' && (
        <Card accentTone="indigo">
          {/* Filter Bar: Session, Date, Class, Section */}
          <CardHeader className="pb-3.5 space-y-3 bg-white/80 dark:bg-[#171B30]">
            <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs flex-1">
                <div>
                  <label
                    htmlFor="att-session-filter"
                    className="block text-[10px] font-bold text-[#64748B] dark:text-[#94A3B8] uppercase tracking-wider mb-1"
                  >
                    Session
                  </label>
                  <select
                    id="att-session-filter"
                    value={selectedSession}
                    onChange={(e) => setSelectedSession(e.target.value)}
                    className="w-full h-9 px-2.5 border border-[#E2E8F0] dark:border-[#262C47] rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] font-medium focus:outline-none focus:border-[#4F46E5]"
                  >
                    <option value="2026–2027">Session 2026–2027</option>
                    <option value="2025–2026">Session 2025–2026</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="att-date-filter"
                    className="block text-[10px] font-bold text-[#64748B] dark:text-[#94A3B8] uppercase tracking-wider mb-1"
                  >
                    Date
                  </label>
                  <input
                    id="att-date-filter"
                    type="date"
                    value={selectedDate}
                    onChange={(e) => setSelectedDate(e.target.value)}
                    className="w-full h-9 px-2.5 border border-[#E2E8F0] dark:border-[#262C47] rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] font-mono focus:outline-none focus:border-[#4F46E5]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="att-class-filter"
                    className="block text-[10px] font-bold text-[#64748B] dark:text-[#94A3B8] uppercase tracking-wider mb-1"
                  >
                    Class
                  </label>
                  <select
                    id="att-class-filter"
                    aria-label="Class Filter"
                    value={selectedClass}
                    onChange={(e) => handleClassFilterChange(e.target.value)}
                    className="w-full h-9 px-2.5 border border-[#E2E8F0] dark:border-[#262C47] rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] font-semibold focus:outline-none focus:border-[#4F46E5]"
                  >
                    <option value="All">All Students</option>
                    {classOptions.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="att-section-filter"
                    className="block text-[10px] font-bold text-[#64748B] dark:text-[#94A3B8] uppercase tracking-wider mb-1"
                  >
                    Section
                  </label>
                  <select
                    id="att-section-filter"
                    aria-label="Section Filter"
                    value={selectedSection}
                    onChange={(e) => setSelectedSection(e.target.value)}
                    className="w-full h-9 px-2.5 border border-[#E2E8F0] dark:border-[#262C47] rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] font-medium focus:outline-none focus:border-[#4F46E5]"
                  >
                    <option value="All">All Sections</option>
                    {sectionOptions.map((sec) => (
                      <option key={sec} value={sec}>
                        {sec}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5 shrink-0">
                <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                  Showing <strong className="text-[#14182E] dark:text-[#F1F5F9]">{records.length}</strong>{' '}
                  {records.length === 1 ? 'student' : 'students'}
                </span>
                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedClass('All');
                      setSelectedSection('All');
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4F46E5] dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Show All Students</span>
                  </button>
                )}
              </div>
            </div>
          </CardHeader>

          {/* Attendance Table */}
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="sp-data-table w-full text-xs text-left">
                <thead className="font-semibold uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="py-3 px-3.5 font-mono whitespace-nowrap">Roll #</th>
                    <th className="py-3 px-3.5 whitespace-nowrap">Student Name</th>
                    <th className="py-3 px-3.5 whitespace-nowrap">Class & Section</th>
                    <th className="py-3 px-3.5 whitespace-nowrap">Check-In</th>
                    <th className="py-3 px-3.5 whitespace-nowrap">Status</th>
                    <th className="py-3 px-3.5 whitespace-nowrap">Leave Note</th>
                    <th className="py-3 px-3.5 text-center whitespace-nowrap">Mark Attendance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                  {records.map((r) => (
                    <tr key={r.id}>
                      <td className="py-3 px-3.5 font-mono tabular-nums font-bold text-[#14182E] dark:text-[#F1F5F9] whitespace-nowrap">
                        #{r.rollNo}
                      </td>
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-1.5">
                          <span className="font-semibold text-[#14182E] dark:text-[#F1F5F9]">
                            {r.studentName}
                          </span>
                          {r.isDemo && (
                            <span className="px-1.5 py-0.5 rounded text-[9.5px] font-semibold bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-500/30">
                              Demo
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3.5 text-[#475569] dark:text-[#CBD5E1] whitespace-nowrap">
                        {r.class} · {r.section}
                      </td>
                      <td className="py-3 px-3.5 font-mono tabular-nums text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
                        {r.status === 'present' || r.status === 'late' ? r.checkInTime || '—' : '—'}
                      </td>

                      {/* Status indicator */}
                      <td className="py-3 px-3.5 whitespace-nowrap">
                        <span
                          className={cn(
                            'inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase font-mono border',
                            r.status === 'present'
                              ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                              : r.status === 'absent'
                              ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-500/30'
                              : r.status === 'late'
                              ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200 dark:border-amber-500/30'
                              : 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-500/30'
                          )}
                        >
                          {r.status}
                        </span>
                      </td>

                      {/* Attendance Note: ONLY shown when status === 'leave' */}
                      <td className="py-2.5 px-3.5 min-w-[200px]">
                        {r.status === 'leave' ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              type="text"
                              value={r.leaveReason || ''}
                              onChange={(e) => updateAttendanceLeaveNote(r.id, e.target.value)}
                              placeholder="Enter leave note..."
                              aria-label={`Leave note for ${r.studentName}`}
                              className="w-full max-w-[230px] h-7.5 px-2.5 rounded-lg border border-indigo-200 dark:border-indigo-500/35 bg-indigo-50/40 dark:bg-indigo-950/30 text-[11px] text-[#14182E] dark:text-[#F1F5F9] placeholder:text-[#94A3B8] focus:outline-none focus:border-[#4F46E5]"
                            />
                            <button
                              type="button"
                              onClick={() => setEditingLeaveRecord(r)}
                              className="p-1 text-[#64748B] hover:text-[#4F46E5] dark:hover:text-indigo-300 rounded-md transition cursor-pointer shrink-0"
                              title="Leave details"
                              aria-label={`Leave details for ${r.studentName}`}
                            >
                              <FileEdit className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-[#94A3B8] dark:text-[#64748B]">—</span>
                        )}
                      </td>

                      {/* 4 Quick Status Buttons: P / A / L / Lv */}
                      <td className="py-3 px-3.5 text-center whitespace-nowrap">
                        <div className="inline-flex items-center gap-1 bg-[#F3F6FC] dark:bg-[#1B2036] p-0.5 rounded-lg border border-[#E2E8F0] dark:border-[#262C47]">
                          <button
                            type="button"
                            onClick={() => handleStatusChange(r.id, 'present')}
                            className={cn(
                              'px-2 py-1 rounded-md text-[10px] font-bold transition cursor-pointer',
                              r.status === 'present'
                                ? 'bg-[#059669] text-white shadow-xs'
                                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-[#F1F5F9]'
                            )}
                            title="Mark Present"
                            aria-label={`Mark ${r.studentName} Present`}
                          >
                            P
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(r.id, 'absent')}
                            className={cn(
                              'px-2 py-1 rounded-md text-[10px] font-bold transition cursor-pointer',
                              r.status === 'absent'
                                ? 'bg-[#E11D48] text-white shadow-xs'
                                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-[#F1F5F9]'
                            )}
                            title="Mark Absent"
                            aria-label={`Mark ${r.studentName} Absent`}
                          >
                            A
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(r.id, 'late')}
                            className={cn(
                              'px-2 py-1 rounded-md text-[10px] font-bold transition cursor-pointer',
                              r.status === 'late'
                                ? 'bg-[#D97706] text-white shadow-xs'
                                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-[#F1F5F9]'
                            )}
                            title="Mark Late"
                            aria-label={`Mark ${r.studentName} Late`}
                          >
                            L
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStatusChange(r.id, 'leave')}
                            className={cn(
                              'px-2 py-1 rounded-md text-[10px] font-bold transition cursor-pointer',
                              r.status === 'leave'
                                ? 'bg-[#4F46E5] text-white shadow-xs'
                                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-[#F1F5F9]'
                            )}
                            title="Mark Leave"
                            aria-label={`Mark ${r.studentName} Leave`}
                          >
                            Lv
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                  {records.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-[#64748B] dark:text-[#94A3B8]">
                        No attendance records match {scopeLabel}. Switch the Class filter back to All Students to view the full register.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 2: ATTENDANCE REPORTS & ANALYTICS */}
      {activeTab === 'reports' && (
        <div className="space-y-4">
          <Card accentTone="purple">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3">
              <div>
                <CardTitle className="text-sm">Attendance Reports Generator</CardTitle>
                <CardDescription>
                  Filtered register for {scopeLabel} · Verified roll-call export
                </CardDescription>
              </div>

              {/* Sub-report selector tabs */}
              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F3F6FC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl text-xs max-w-full">
                {[
                  { id: 'daily', label: 'Full Register' },
                  { id: 'absent', label: `Absent List (${absentCount})` },
                  { id: 'late', label: `Late Arrivals (${lateCount})` },
                  { id: 'leave', label: `Leaves (${leaveCount})` },
                ].map((rep) => (
                  <button
                    key={rep.id}
                    type="button"
                    onClick={() => setReportType(rep.id as 'daily' | 'absent' | 'late' | 'leave')}
                    className={cn(
                      'px-3 py-1 rounded-lg font-medium transition cursor-pointer',
                      reportType === rep.id
                        ? 'bg-white dark:bg-[#272D4B] text-[#14182E] dark:text-[#F1F5F9] shadow-xs font-semibold'
                        : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-[#F1F5F9]'
                    )}
                  >
                    {rep.label}
                  </button>
                ))}
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="sp-data-table w-full text-xs text-left">
                  <thead className="font-semibold uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="p-3">Roll #</th>
                      <th className="p-3">Student Name</th>
                      <th className="p-3">Class & Section</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Check-In</th>
                      <th className="p-3">Leave Note</th>
                      <th className="p-3">Recorded By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                    {records
                      .filter((r) => (reportType === 'daily' ? true : r.status === reportType))
                      .map((row) => (
                        <tr key={row.id}>
                          <td className="p-3 font-mono tabular-nums font-bold text-[#14182E] dark:text-[#F1F5F9]">
                            #{row.rollNo}
                          </td>
                          <td className="p-3 font-semibold text-[#14182E] dark:text-[#F1F5F9]">
                            {row.studentName}
                          </td>
                          <td className="p-3 text-[#64748B] dark:text-[#94A3B8]">
                            {row.class} · {row.section}
                          </td>
                          <td className="p-3">
                            <span
                              className={cn(
                                'inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold capitalize font-mono',
                                row.status === 'present'
                                  ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : row.status === 'absent'
                                  ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                                  : row.status === 'late'
                                  ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
                                  : 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                              )}
                            >
                              {row.status}
                            </span>
                          </td>
                          <td className="p-3 font-mono tabular-nums text-[#64748B] dark:text-[#94A3B8]">
                            {row.status === 'present' || row.status === 'late'
                              ? row.checkInTime || '—'
                              : '—'}
                          </td>
                          <td className="p-3 text-[#14182E] dark:text-[#F1F5F9]">
                            {row.status === 'leave' ? (
                              <span className="text-[#4338CA] dark:text-indigo-300 font-medium">
                                {row.leaveReason?.trim()
                                  ? row.leaveReason
                                  : row.leaveCategory || 'Official Leave'}
                              </span>
                            ) : (
                              <span className="text-[#94A3B8]">—</span>
                            )}
                          </td>
                          <td className="p-3 text-[#64748B] dark:text-[#94A3B8] font-mono text-[11px]">
                            {row.recordedBy || 'Admin'}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* OPTIONAL LEAVE DETAILS MODAL (ONLY FOR LEAVE STATUS) */}
      {editingLeaveRecord && editingLeaveRecord.status === 'leave' && (
        <Modal
          isOpen={true}
          onClose={() => setEditingLeaveRecord(null)}
          title={`Leave Details: ${editingLeaveRecord.studentName} (Roll #${editingLeaveRecord.rollNo})`}
          description="Optional leave category, approval status, and leave note."
        >
          <div className="space-y-4 text-xs">
            <div className="p-3.5 bg-indigo-50/60 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/25 rounded-xl space-y-3">
              <div>
                <label className="block font-semibold text-[#14182E] dark:text-[#F1F5F9] mb-1">
                  Leave Category
                </label>
                <select
                  value={editingLeaveRecord.leaveCategory || 'Personal'}
                  onChange={(e) =>
                    setEditingLeaveRecord({
                      ...editingLeaveRecord,
                      leaveCategory: e.target.value as AttendanceEntry['leaveCategory'],
                    })
                  }
                  className="w-full h-9 px-2.5 border border-[#E2E8F0] dark:border-[#262C47] rounded-xl bg-white dark:bg-[#171B30] text-[#14182E] dark:text-[#F1F5F9] focus:outline-none focus:border-[#4F46E5]"
                >
                  <option value="Medical leave">Medical leave</option>
                  <option value="Family emergency">Family emergency</option>
                  <option value="Official school leave">Official school leave</option>
                  <option value="Personal">Personal reason</option>
                  <option value="Other">Other</option>
                </select>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#14182E] dark:text-[#F1F5F9] mb-1">
                    Approval Status
                  </label>
                  <select
                    value={editingLeaveRecord.leaveApprovalStatus || 'Approved'}
                    onChange={(e) =>
                      setEditingLeaveRecord({
                        ...editingLeaveRecord,
                        leaveApprovalStatus: e.target.value as AttendanceEntry['leaveApprovalStatus'],
                      })
                    }
                    className="w-full h-9 px-2.5 border border-[#E2E8F0] dark:border-[#262C47] rounded-xl bg-white dark:bg-[#171B30] font-semibold text-emerald-700 dark:text-emerald-300 focus:outline-none focus:border-[#4F46E5]"
                  >
                    <option value="Approved">Approved</option>
                    <option value="Pending">Pending Review</option>
                    <option value="Rejected">Rejected</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#14182E] dark:text-[#F1F5F9] mb-1">
                    Approved By
                  </label>
                  <input
                    type="text"
                    value={editingLeaveRecord.leaveApprovedBy || 'Principal'}
                    onChange={(e) =>
                      setEditingLeaveRecord({
                        ...editingLeaveRecord,
                        leaveApprovedBy: e.target.value,
                      })
                    }
                    className="w-full h-9 px-2.5 border border-[#E2E8F0] dark:border-[#262C47] rounded-xl bg-white dark:bg-[#171B30] text-[#14182E] dark:text-[#F1F5F9] focus:outline-none focus:border-[#4F46E5]"
                  />
                </div>
              </div>
              <div>
                <label className="block font-semibold text-[#14182E] dark:text-[#F1F5F9] mb-1">
                  Leave Note / Reason
                </label>
                <textarea
                  rows={2}
                  value={editingLeaveRecord.leaveReason || ''}
                  onChange={(e) =>
                    setEditingLeaveRecord({
                      ...editingLeaveRecord,
                      leaveReason: e.target.value,
                    })
                  }
                  placeholder="Enter leave note or guardian message..."
                  className="w-full p-2.5 border border-[#E2E8F0] dark:border-[#262C47] rounded-xl bg-white dark:bg-[#171B30] text-[#14182E] dark:text-[#F1F5F9] focus:outline-none focus:border-[#4F46E5]"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#262C47]">
              <Button size="sm" variant="outline" onClick={() => setEditingLeaveRecord(null)}>
                Cancel
              </Button>
              <Button size="sm" onClick={() => handleSaveLeaveDetails(editingLeaveRecord)}>
                Save Leave Note
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
