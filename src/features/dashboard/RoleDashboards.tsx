import React, { useMemo } from 'react';
import {
  GraduationCap,
  Clock,
  Sparkles,
  BookOpen,
  FileBox,
  CreditCard,
  UserPlus,
  Download,
  CheckCircle2,
  AlertCircle,
  CalendarDays,
  Layers,
  Bell,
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
import { SchoolBrandingHeader } from '../../components/layout/SchoolBrandingHeader';
import { useSchoolData } from '../../context/SchoolDataContext';
import { mockWhatsAppDeliveries } from '../../services/mockData';
import { downloadCsv } from '../../lib/exportUtils';
import { StudentDashboard as IsolatedStudentDashboard } from '../student-portal/StudentPortalViews';

interface RoleDashboardProps {
  onNavigate: (navId: string) => void;
}

export const StudentDashboard = IsolatedStudentDashboard;

export const TeacherDashboard: React.FC<RoleDashboardProps> = ({ onNavigate }) => {
  const {
    activeSchool,
    teachers,
    classes,
    students,
    teachingAssignments,
    generatedPapers,
    examinations,
    attendanceRecords,
  } = useSchoolData();

  const schoolTeachers = teachers.filter((t) => t.schoolId === activeSchool.id);
  const currentTeacher = schoolTeachers[0] || teachers[0];
  const teacherAssignments = teachingAssignments.filter(
    (a) => a.schoolId === activeSchool.id && a.teacherId === currentTeacher?.id
  );
  const schoolClasses = classes.filter((c) => c.schoolId === activeSchool.id);
  const schoolStudents = students.filter((s) => s.schoolId === activeSchool.id);
  const schoolPapers = generatedPapers.filter((p) => p.schoolId === activeSchool.id);
  const schoolExams = examinations.filter((e) => e.schoolId === activeSchool.id);

  const presentCount = attendanceRecords.filter((r) => r.status === 'present').length;
  const attendancePct =
    attendanceRecords.length > 0
      ? Math.round((presentCount / attendanceRecords.length) * 100)
      : 0;

  const assignedClassRows =
    teacherAssignments.length > 0
      ? teacherAssignments.map((a) => ({
          id: a.id,
          title: `${a.className} - ${a.section} (${a.subjectName})`,
          meta: `${a.weeklyPeriods || 5} Weekly Periods · Session ${a.academicSession}`,
        }))
      : schoolClasses.slice(0, 3).map((c) => ({
          id: c.id,
          title: `${c.name} - ${c.section}`,
          meta: `${c.roomNumber || 'Room 102'} · ${c.studentCount} Enrolled`,
        }));

  const chartData = useMemo(() => {
    const palette = ['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#06B6D4'];
    const byClass = new Map<string, { sum: number; count: number }>();
    schoolStudents.forEach((s) => {
      const cur = byClass.get(s.class) || { sum: 0, count: 0 };
      byClass.set(s.class, { sum: cur.sum + (s.attendanceRate || 0), count: cur.count + 1 });
    });
    return Array.from(byClass.entries()).map(([label, agg], idx) => {
      const avg = agg.count > 0 ? Math.round(agg.sum / agg.count) : 0;
      return {
        label,
        value: avg,
        displayValue: `${avg}%`,
        color: palette[idx % palette.length],
      };
    });
  }, [schoolStudents]);

  return (
    <div className="space-y-4">
      <SchoolBrandingHeader
        school={activeSchool}
        accentTone="green"
        title={`Welcome back, ${currentTeacher?.name || 'Teacher'}!`}
        subtitle={`${currentTeacher?.department || 'Academic'} Department · Teaching Portal & AI Exam Studio`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              icon={<Sparkles className="w-3.5 h-3.5" />}
              onClick={() => onNavigate('question-generation')}
            >
              Generate AI Questions (C2)
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={<FileBox className="w-3.5 h-3.5" />}
              onClick={() => onNavigate('paper-assembly')}
            >
              Assemble Exam Paper
            </Button>
          </div>
        }
      />

      <div className="space-y-2.5">
        <SectionDivider icon={<Layers />} label="Teaching Overview" tone="green" />
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            label="Assigned Classes"
            value={assignedClassRows.length}
            subtext="Active teaching schedule"
            icon={<Layers className="w-4.5 h-4.5" />}
            tone="blue"
            onClick={() => onNavigate('classes')}
          />
          <StatCard
            label="Enrolled Students"
            value={schoolStudents.length}
            subtext={`${attendancePct}% register presence`}
            icon={<GraduationCap className="w-4.5 h-4.5" />}
            tone="green"
            onClick={() => onNavigate('students')}
          />
          <StatCard
            label="Generated Exam Papers"
            value={schoolPapers.length}
            subtext="Textbook-grounded question sets"
            icon={<BookOpen className="w-4.5 h-4.5" />}
            tone="purple"
            onClick={() => onNavigate('question-bank')}
          />
          <StatCard
            label="Scheduled Examinations"
            value={schoolExams.length}
            subtext="Marks evaluation open"
            icon={<CalendarDays className="w-4.5 h-4.5" />}
            tone="orange"
            onClick={() => onNavigate('marks-entry')}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <Card className="lg:col-span-5 h-full flex flex-col">
          <CardHeader>
            <CardTitle>Class Attendance Standing</CardTitle>
            <CardDescription>Average student attendance by grade level</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex items-center">
            {chartData.length > 0 ? (
              <div className="w-full">
                <BarChartWidget data={chartData} heightClass="h-36" />
              </div>
            ) : (
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] py-6 text-center w-full">
                No class cohorts active.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7 h-full flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>My Assigned Classes & Daily Registers</CardTitle>
              <CardDescription>Quick actions for roll-call attendance and student rosters</CardDescription>
            </div>
            <Button size="sm" variant="outline" onClick={() => onNavigate('classes')}>
              All Classes
            </Button>
          </CardHeader>
          <CardContent className="space-y-2 flex-1">
            {assignedClassRows.map((cls) => (
              <div
                key={cls.id}
                className="p-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] hover:border-indigo-300 dark:hover:border-indigo-500/40 hover:bg-white dark:hover:bg-[#2A2742] transition-colors duration-150 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#1E1B2E] dark:text-[#F3F4F6] truncate">
                    {cls.title}
                  </p>
                  <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] mt-0.5 truncate">
                    {cls.meta}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button size="sm" variant="outline" onClick={() => onNavigate('attendance')}>
                    Mark Attendance
                  </Button>
                  <Button size="sm" onClick={() => onNavigate('marks-entry')}>
                    Enter Marks
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
        <Card className="h-full flex flex-col">
          <CardHeader>
            <CardTitle>Faculty Profile & Invigilation Overview</CardTitle>
            <CardDescription>Official teaching credentials and assigned subjects</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs flex-1">
            <div className="p-2.5 rounded-lg bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45]">
              <span className="text-[10px] uppercase text-[#6B7280] dark:text-[#9CA3AF] font-semibold block">
                Employee ID
              </span>
              <span className="font-mono font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">
                {currentTeacher?.employeeId || 'EMP-001'}
              </span>
            </div>
            <div className="p-2.5 rounded-lg bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45]">
              <span className="text-[10px] uppercase text-[#6B7280] dark:text-[#9CA3AF] font-semibold block">
                Qualification
              </span>
              <span className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">
                {currentTeacher?.qualification || 'Faculty Scholar'}
              </span>
            </div>
            <div className="sm:col-span-2 p-2.5 rounded-lg bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45]">
              <span className="text-[10px] uppercase text-[#6B7280] dark:text-[#9CA3AF] font-semibold block">
                Assigned Subjects
              </span>
              <span className="font-semibold text-[#4F46E5] dark:text-indigo-400">
                {(currentTeacher?.subjects || []).join(' · ') || 'General Curriculum'}
              </span>
            </div>
          </CardContent>
        </Card>

        <Card className="h-full flex flex-col">
          <CardHeader>
            <CardTitle>AI Examination Studio</CardTitle>
            <CardDescription>
              Curriculum alignment, source-grounded question generation & psychometric analytics
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs flex-1 flex flex-col justify-between">
            <div className="p-3 bg-indigo-50/70 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 rounded-lg">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#1E1B4B] dark:text-indigo-200">
                  Textbook Passage Grounding
                </span>
                <span className="text-[11px] font-mono text-[#4F46E5] dark:text-indigo-300 font-bold">
                  {schoolPapers.length} Active Papers
                </span>
              </div>
              <p className="text-[11px] text-indigo-900 dark:text-indigo-200/80 mt-0.5">
                Prescribed chapters segmented into verifiable page-linked passages for balanced exam
                drafting.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                onClick={() => onNavigate('question-generation')}
                icon={<Sparkles className="w-3.5 h-3.5" />}
              >
                Generate New Questions
              </Button>
              <Button size="sm" variant="outline" onClick={() => onNavigate('item-analysis')}>
                Psychometric Analysis
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export const AccountantDashboard: React.FC<RoleDashboardProps> = ({ onNavigate }) => {
  const { activeSchool, feeChallans, showToast } = useSchoolData();

  const totalBilled = feeChallans.reduce((acc, c) => acc + c.amount, 0);
  const totalPaid = feeChallans
    .filter((c) => c.status === 'paid')
    .reduce((acc, c) => acc + c.amount, 0);
  const totalOverdue = feeChallans
    .filter((c) => c.status === 'overdue')
    .reduce((acc, c) => acc + c.amount, 0);
  const recoveryPct = totalBilled > 0 ? Math.round((totalPaid / totalBilled) * 100) : 0;
  const feeNoticesCount = mockWhatsAppDeliveries.filter(
    (d) => d.type.toLowerCase().includes('fee')
  ).length;

  return (
    <div className="space-y-4">
      <SchoolBrandingHeader
        school={activeSchool}
        accentTone="orange"
        title="Welcome back, Accounts Officer!"
        subtitle="Chief Accounts Office · Monthly Billing Cycles, Automated Challans & Bank Reconciliation"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              icon={<FileBox className="w-3.5 h-3.5" />}
              onClick={() => onNavigate('fee-challans')}
            >
              Manage Monthly Challans
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={() => {
                downloadCsv(
                  `${activeSchool.code}_1Link_Settlement_${new Date().toISOString().split('T')[0]}.csv`,
                  ['Challan Number', 'Student Name', 'Class', 'Amount', 'Due Date', 'Status'],
                  feeChallans.map((c) => [
                    c.challanNumber,
                    c.studentName,
                    `${c.class} (${c.section})`,
                    c.amount,
                    c.dueDate,
                    c.status,
                  ])
                );
                showToast({
                  type: 'success',
                  message: 'Bank Reconciliation File Exported',
                  description: `${activeSchool.code} 1-Link / Kuickpay settlement CSV downloaded.`,
                });
              }}
            >
              Export 1-Link File
            </Button>
          </div>
        }
      />

      <div className="space-y-2.5">
        <SectionDivider icon={<CreditCard />} label="Monthly Billing & Collections Summary" tone="orange" />
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            label="Total Billed Cycle"
            value={`Rs. ${totalBilled.toLocaleString()}`}
            subtext={`${feeChallans.length} active challans issued`}
            icon={<CreditCard className="w-4.5 h-4.5" />}
            tone="blue"
          />
          <StatCard
            label="Collected to Date"
            value={`Rs. ${totalPaid.toLocaleString()}`}
            subtext={`${recoveryPct}% of billed total realized`}
            icon={<CheckCircle2 className="w-4.5 h-4.5" />}
            tone="green"
          />
          <StatCard
            label="Overdue Arrears"
            value={`Rs. ${totalOverdue.toLocaleString()}`}
            subtext={`${feeChallans.filter((c) => c.status === 'overdue').length} overdue accounts`}
            icon={<AlertCircle className="w-4.5 h-4.5" />}
            tone="orange"
            onClick={() => onNavigate('fee-defaulters')}
          />
          <StatCard
            label="Fee Reminder Notices"
            value={`${feeNoticesCount} Queued`}
            subtext="Guardian outreach log"
            icon={<Bell className="w-4.5 h-4.5" />}
            tone="cyan"
            onClick={() => onNavigate('notifications')}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <Card className="lg:col-span-4 h-full flex flex-col">
          <CardHeader>
            <CardTitle>Collection Realization Split</CardTitle>
            <CardDescription>Current monthly cycle payment breakdown</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex items-center">
            <div className="w-full">
              <DonutChartWidget
                centerValue={`${recoveryPct}%`}
                centerLabel="Collected"
                segments={[
                  { label: 'Paid Challans', value: feeChallans.filter((c) => c.status === 'paid').length, color: '#10B981' },
                  { label: 'Unpaid (Within Due)', value: feeChallans.filter((c) => c.status === 'unpaid').length, color: '#3B82F6' },
                  { label: 'Overdue Defaulters', value: feeChallans.filter((c) => c.status === 'overdue').length, color: '#F43F5E' },
                ]}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-8 h-full flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>Recent Challans & Defaulter Watchlist</CardTitle>
              <CardDescription>Active school fee collection records</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => onNavigate('fee-challans')}>
              View All Challans
            </Button>
          </CardHeader>
          <CardContent className="p-0 flex-1">
            <div className="overflow-x-auto">
              <table className="sp-data-table w-full text-xs text-left">
                <thead className="uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="py-2.5 px-3.5">Challan #</th>
                    <th className="py-2.5 px-3.5">Student Name</th>
                    <th className="py-2.5 px-3.5">Class</th>
                    <th className="py-2.5 px-3.5 text-right">Amount</th>
                    <th className="py-2.5 px-3.5">Due Date</th>
                    <th className="py-2.5 px-3.5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#2D2A45]">
                  {feeChallans.map((fc) => (
                    <tr key={fc.id}>
                      <td className="py-2.5 px-3.5 font-mono font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">
                        {fc.challanNumber}
                      </td>
                      <td className="py-2.5 px-3.5 font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">
                        {fc.studentName}
                      </td>
                      <td className="py-2.5 px-3.5 text-[#6B7280] dark:text-[#9CA3AF]">
                        {fc.class} ({fc.section})
                      </td>
                      <td className="py-2.5 px-3.5 text-right font-mono font-bold text-[#1E1B2E] dark:text-[#F3F4F6] tabular-nums">
                        Rs. {fc.amount.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3.5 font-mono text-[#6B7280] dark:text-[#9CA3AF]">
                        {fc.dueDate}
                      </td>
                      <td className="py-2.5 px-3.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-semibold capitalize ${
                            fc.status === 'paid'
                              ? 'bg-emerald-50 dark:bg-emerald-500/15 text-[#059669] dark:text-emerald-300'
                              : fc.status === 'overdue'
                              ? 'bg-rose-50 dark:bg-rose-500/15 text-[#E11D48] dark:text-rose-300'
                              : 'bg-amber-50 dark:bg-amber-500/15 text-[#D97706] dark:text-amber-300'
                          }`}
                        >
                          {fc.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};

export const ReceptionistDashboard: React.FC<RoleDashboardProps> = ({ onNavigate }) => {
  const { activeSchool, students, classes } = useSchoolData();
  const schoolStudents = students.filter((s) => s.schoolId === activeSchool.id);
  const schoolClasses = classes.filter((c) => c.schoolId === activeSchool.id);

  const activeStudentsCount = schoolStudents.filter((s) => s.status === 'Active').length;
  const dueFeesCount = schoolStudents.filter((s) => s.feeStatus === 'due').length;

  const intakeBars = useMemo(() => {
    const palette = ['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#06B6D4'];
    const byClass = new Map<string, number>();
    schoolStudents.forEach((s) => {
      byClass.set(s.class, (byClass.get(s.class) || 0) + 1);
    });
    return Array.from(byClass.entries()).map(([label, value], idx) => ({
      label,
      value,
      displayValue: `${value}`,
      color: palette[idx % palette.length],
    }));
  }, [schoolStudents]);

  return (
    <div className="space-y-4">
      <SchoolBrandingHeader
        school={activeSchool}
        accentTone="blue"
        title="Welcome back, Admissions Officer!"
        subtitle="Front Desk & Admissions Portal · Student Enrollment, Verification & Registry Imports"
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              icon={<UserPlus className="w-3.5 h-3.5" />}
              onClick={() => onNavigate('admissions')}
            >
              New Student Admission
            </Button>
            <Button
              variant="outline"
              size="sm"
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={() => onNavigate('excel-import')}
            >
              Excel Batch Import
            </Button>
          </div>
        }
      />

      <div className="space-y-2.5">
        <SectionDivider icon={<UserPlus />} label="Admissions & Registration Summary" tone="blue" />
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            label="Total Registered"
            value={schoolStudents.length.toLocaleString()}
            subtext={`Enrolled in ${activeSchool.name}`}
            icon={<GraduationCap className="w-4.5 h-4.5" />}
            tone="blue"
            onClick={() => onNavigate('students')}
          />
          <StatCard
            label="Active Students"
            value={activeStudentsCount}
            subtext="Verified active enrollments"
            icon={<CheckCircle2 className="w-4.5 h-4.5" />}
            tone="green"
            onClick={() => onNavigate('students')}
          />
          <StatCard
            label="Active Classes"
            value={schoolClasses.length}
            subtext="Available sections for placement"
            icon={<Layers className="w-4.5 h-4.5" />}
            tone="purple"
            onClick={() => onNavigate('classes')}
          />
          <StatCard
            label="Pending Fee Clearances"
            value={dueFeesCount}
            subtext="Accounts flagged due"
            icon={<Clock className="w-4.5 h-4.5" />}
            tone="orange"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <Card className="lg:col-span-5 h-full flex flex-col">
          <CardHeader>
            <CardTitle>Grade-Wise Enrollment Distribution</CardTitle>
            <CardDescription>Current registered seats by grade cohort</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex items-center">
            {intakeBars.length > 0 ? (
              <div className="w-full">
                <BarChartWidget data={intakeBars} heightClass="h-36" />
              </div>
            ) : (
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] py-6 text-center w-full">
                No enrolled students yet.
              </p>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-7 h-full flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>Recent Student Enrollment Pipeline</CardTitle>
              <CardDescription>Validated registrations and classroom placements</CardDescription>
            </div>
            <Button variant="outline" size="sm" onClick={() => onNavigate('students')}>
              Search Directory
            </Button>
          </CardHeader>
          <CardContent className="p-0 flex-1">
            <div className="divide-y divide-[#E5E7EB] dark:divide-[#2D2A45] text-xs">
              {schoolStudents.slice(0, 5).map((s) => (
                <div
                  key={s.id}
                  className="px-4 py-2.5 flex items-center justify-between gap-2.5 hover:bg-[#F5F6FA] dark:hover:bg-[#221F35] transition"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6] truncate">
                      {s.name}
                    </p>
                    <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] truncate">
                      Roll #{s.rollNo} · {s.class} ({s.section}) · Contact: {s.fatherPhone}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] font-mono font-semibold text-[#059669] dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 px-1.5 py-0.5 rounded">
                      {s.status}
                    </span>
                    <span className="text-[11px] font-mono text-[#6B7280] dark:text-[#9CA3AF] hidden sm:inline">
                      {s.admissionDate}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
};
