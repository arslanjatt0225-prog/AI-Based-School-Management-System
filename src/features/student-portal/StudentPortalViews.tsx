import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  Layers,
  MapPin,
  MessageCircle,
  Monitor,
  Phone,
  Printer,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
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
import { BarChartWidget, DonutChartWidget } from '../../components/ui/Charts';
import { SchoolBrandingHeader } from '../../components/layout/SchoolBrandingHeader';
import { useSchoolData } from '../../context/SchoolDataContext';
import { copyToClipboard } from '../../lib/exportUtils';
import { mockStudents, mockStudentExamResults } from '../../services/mockData';
import { FeeChallan, Student } from '../../types';
import { StudentProfilePdfModal } from '../students/StudentProfilePdfModal';

interface StudentPortalProps {
  onNavigate: (navId: string) => void;
}

function useActiveStudent() {
  const {
    activeSchool,
    students,
    classes,
    examinations,
    attendanceRecords,
    feeChallans,
    getClassForStudent,
    getClassInchargeForStudent,
    showToast,
  } = useSchoolData();

  const schoolStudents = students.filter((s) => s.schoolId === activeSchool.id);
  const student: Student = schoolStudents[0] || students[0] || mockStudents[0];
  const studentClass = getClassForStudent(student) || classes.find((c) => c.schoolId === activeSchool.id);
  const incharge = getClassInchargeForStudent(student);

  const studentFeeChallans = feeChallans.filter(
    (fc) =>
      fc.studentId === student.id ||
      fc.rollNo === student.rollNo ||
      fc.studentName.toLowerCase() === student.name.toLowerCase()
  );

  const studentAttendance = attendanceRecords.filter(
    (r) =>
      r.studentId === student.id ||
      r.rollNo === student.rollNo ||
      r.studentName.toLowerCase() === student.name.toLowerCase()
  );

  const upcomingSchedules = examinations
    .filter((ex) => ex.schoolId === activeSchool.id || true)
    .flatMap((ex) =>
      ex.schedules
        .filter((sch) => sch.className.toLowerCase() === student.class.toLowerCase())
        .map((sch) => ({ ...sch, examName: ex.name, examType: ex.type }))
    );

  return {
    activeSchool,
    student,
    studentClass,
    incharge,
    studentFeeChallans: studentFeeChallans.length > 0 ? studentFeeChallans : feeChallans.slice(0, 1),
    studentAttendance,
    upcomingSchedules,
    showToast,
  };
}

const DEFAULT_SUBJECT_SCORES = [
  { subject: 'Physics SSC-II', urduName: 'طبیعیات (فزکس)', total: 75, obtained: 68, grade: 'A+', remarks: 'Exceptional conceptual understanding of wave mechanics and optics.' },
  { subject: 'Chemistry SSC-II', urduName: 'کیمیا (کیمسٹری)', total: 75, obtained: 64, grade: 'A', remarks: 'Good grasp on stoichiometry; practice chemical bonding diagrams.' },
  { subject: 'Mathematics SSC-II', urduName: 'ریاضی (میتھ)', total: 75, obtained: 71, grade: 'A+', remarks: 'Highest score in class on quadratic equations.' },
  { subject: 'Computer Science', urduName: 'کمپیوٹر سائنس', total: 75, obtained: 67, grade: 'A+', remarks: 'Solid understanding of networking protocols and logic gates.' },
  { subject: 'English Compulsory', urduName: 'انگریزی لازمی', total: 75, obtained: 60, grade: 'A', remarks: 'Good analytical essay writing and comprehension.' },
  { subject: 'Urdu Lazmi', urduName: 'اردو لازمی', total: 75, obtained: 62, grade: 'A', remarks: 'Well-articulated answers with neat Nastaliq handwriting.' },
];

export const StudentDashboard: React.FC<StudentPortalProps> = ({ onNavigate }) => {
  const {
    activeSchool,
    student,
    studentClass,
    incharge,
    upcomingSchedules,
    showToast,
  } = useActiveStudent();

  const barData = DEFAULT_SUBJECT_SCORES.map((s, idx) => ({
    label: s.subject.split(' ')[0],
    value: Math.round((s.obtained / s.total) * 100),
    displayValue: `${Math.round((s.obtained / s.total) * 100)}%`,
    color: ['#3B82F6', '#8B5CF6', '#10B981', '#06B6D4', '#F59E0B', '#EC4899'][idx % 6],
  }));

  const nextExam = upcomingSchedules[0];

  return (
    <div className="space-y-4">
      <SchoolBrandingHeader
        school={activeSchool}
        accentTone="cyan"
        title="My Academic Dashboard"
        subtitle={`${student.name} · ${student.class} (${student.section}) · Roll #${student.rollNo}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              icon={<FileText className="w-3.5 h-3.5" />}
              onClick={() => onNavigate('report-cards')}
            >
              My Report Card
            </Button>
            <Button
              size="sm"
              icon={<Monitor className="w-3.5 h-3.5" />}
              onClick={() => onNavigate('online-exams')}
            >
              Online Exam Room
            </Button>
          </div>
        }
      />

      {/* Live Online Examination Callout */}
      <div
        className="relative overflow-hidden rounded-2xl px-4 py-4 sm:px-5 text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-3 saas-card-shadow sp-card-stagger"
        style={{
          background: `linear-gradient(125deg, var(--school-secondary, #141A3B) 0%, #243076 45%, var(--school-primary, #4F46E5) 85%, #06B6D4 120%)`,
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 -right-10 w-44 h-44 rounded-full bg-cyan-400/20 blur-2xl"
        />
        <div className="relative z-10 space-y-1 max-w-2xl">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold text-white/90">
            <span className="inline-flex items-center gap-1 bg-white/15 px-2.5 py-0.5 rounded-lg backdrop-blur-xs">
              <Sparkles className="w-3 h-3 text-cyan-300" />
              Live Online Assessment Ready
            </span>
            <span className="opacity-80">{activeSchool.academicSession || '2026–2027'} Session</span>
          </div>
          <h2 className="text-base sm:text-[17px] font-extrabold tracking-tight">
            {nextExam
              ? `${nextExam.subjectName} — ${nextExam.examName}`
              : 'Physics SSC-II Objective Paper (PHY-10-MTRM)'}
          </h2>
          <p className="text-xs text-white/85">
            {nextExam
              ? `${nextExam.totalMarks} Marks · ${nextExam.durationMinutes} Minutes · Scheduled ${nextExam.date} at ${nextExam.startTime}`
              : '15 Questions · 20 Marks · 30 Minutes · Instant Auto-Grading & Result Certificate'}
          </p>
        </div>
        <div className="relative z-10 flex flex-wrap items-center gap-2 shrink-0">
          <Button
            size="sm"
            className="bg-white text-[#141A3B] hover:bg-indigo-50 font-bold border-none bg-none"
            onClick={() => onNavigate('online-exams')}
          >
            Start Online Exam
          </Button>
          <Button
            size="sm"
            variant="outline"
            className="border-white/40 text-white hover:bg-white/15 bg-transparent"
            onClick={() => onNavigate('exam-schedule')}
          >
            Exam Timetable
          </Button>
        </div>
      </div>

      {/* Personal KPI Grid */}
      <div className="space-y-2.5">
        <SectionDivider icon={<GraduationCap />} label="Student Overview" tone="cyan" />
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
            label="My Attendance Rate"
            value={`${student.attendanceRate}%`}
            trend="Good Standing"
            subtext="Session 2026–2027 verified log"
            icon={<CheckCircle2 className="w-4.5 h-4.5" />}
            tone="green"
            onClick={() => onNavigate('student-attendance')}
          />
          <StatCard
            label="Academic Standing"
            value={`Grade ${student.academicGrade}`}
            trend="Top 5%"
            subtext="88.4% Aggregate Score"
            icon={<Award className="w-4.5 h-4.5" />}
            tone="blue"
            onClick={() => onNavigate('student-results')}
          />
          <StatCard
            label="Fee Clearance"
            value={student.feeStatus === 'paid' ? 'Cleared' : `Rs. ${student.outstandingBalance.toLocaleString()}`}
            trend={student.feeStatus === 'paid' ? 'Paid' : 'Pending'}
            trendPositive={student.feeStatus === 'paid'}
            subtext={student.feeStatus === 'paid' ? 'Current billing cycle settled' : 'View fee challan details'}
            icon={<CreditCard className="w-4.5 h-4.5" />}
            tone={student.feeStatus === 'paid' ? 'cyan' : 'orange'}
            onClick={() => onNavigate('settings')}
          />
          <StatCard
            label="Upcoming Examinations"
            value={upcomingSchedules.length || 3}
            subtext={nextExam ? `Next: ${nextExam.subjectName} (${nextExam.date})` : 'Timetable published'}
            icon={<CalendarDays className="w-4.5 h-4.5" />}
            tone="purple"
            onClick={() => onNavigate('exam-schedule')}
          />
        </div>
      </div>

      {/* Subject Score Visualization & Class/Incharge Info */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <Card className="lg:col-span-7 h-full flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>Subject Performance Analytics</CardTitle>
              <CardDescription>First Term assessment percentage across enrolled subjects</CardDescription>
            </div>
            <Button size="sm" variant="outline" onClick={() => onNavigate('student-results')}>
              Full Results
            </Button>
          </CardHeader>
          <CardContent className="flex-1 flex items-center">
            <div className="w-full">
              <BarChartWidget data={barData} heightClass="h-36" />
            </div>
          </CardContent>
        </Card>

        {/* Class Incharge & WhatsApp Community Card */}
        <Card className="lg:col-span-5 h-full flex flex-col">
          <CardHeader>
            <CardTitle>Class Details & Incharge Contact</CardTitle>
            <CardDescription>
              {studentClass ? `${studentClass.name} (${studentClass.section}) · ${studentClass.roomNumber || 'Academic Wing'}` : `${student.class} (${student.section})`}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs flex-1">
            <div className="p-2.5 rounded-lg bg-[#F5F6FA] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[#6B7280] dark:text-[#9CA3AF] font-medium">Class Incharge</span>
                <span className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">{incharge.inchargeName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[#6B7280] dark:text-[#9CA3AF] font-medium">Official Phone</span>
                <span className="font-mono font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] flex items-center gap-1">
                  <Phone className="w-3.5 h-3.5 text-[#4F46E5] dark:text-indigo-400" />
                  {incharge.inchargePhone}
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <p className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">Authorized WhatsApp Channels</p>
              {studentClass?.whatsappGroupLink && (
                <div className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-emerald-900 dark:text-emerald-200 truncate">
                      {student.class} ({student.section}) Class Group
                    </p>
                    <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-mono truncate">
                      {studentClass.whatsappGroupLink}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    icon={<MessageCircle className="w-3.5 h-3.5 text-emerald-600" />}
                    onClick={async () => {
                      await copyToClipboard(studentClass.whatsappGroupLink!);
                      showToast({
                        type: 'success',
                        message: 'Class WhatsApp group invite copied to clipboard.',
                        description: studentClass.whatsappGroupLink,
                      });
                    }}
                  >
                    Join / Copy
                  </Button>
                </div>
              )}

              {activeSchool.whatsappGroupLink && (
                <div className="p-3 rounded-xl border border-[#E5E7EB] dark:border-[#2D2A45] bg-white dark:bg-[#181627] flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] truncate">
                      {activeSchool.whatsappGroupName || `${activeSchool.name} Updates`}
                    </p>
                    <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-mono truncate">
                      {activeSchool.whatsappGroupLink}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    icon={<ExternalLink className="w-3.5 h-3.5" />}
                    onClick={async () => {
                      await copyToClipboard(activeSchool.whatsappGroupLink!);
                      showToast({
                        type: 'info',
                        message: 'School notice group link copied to clipboard.',
                        description: activeSchool.whatsappGroupLink,
                      });
                    }}
                  >
                    Copy Link
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Subject Grades Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>My Subject Grades & Term Performance</CardTitle>
            <CardDescription>First Term examination scores & faculty feedback</CardDescription>
          </div>
          <Button size="sm" variant="outline" onClick={() => onNavigate('exam-schedule')}>
            View Timetable
          </Button>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left sp-data-table">
              <thead className="bg-[#F8F9FC] dark:bg-[#221F35] border-b border-[#E5E7EB] dark:border-[#2D2A45] text-[#6B7280] dark:text-[#9CA3AF] uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-2.5 px-3.5">Subject</th>
                  <th className="py-2.5 px-3.5 text-right">Total Marks</th>
                  <th className="py-2.5 px-3.5 text-right">Obtained</th>
                  <th className="py-2.5 px-3.5 text-right">Percentage</th>
                  <th className="py-2.5 px-3.5">Grade</th>
                  <th className="py-2.5 px-3.5">Teacher Remarks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#2D2A45]">
                {DEFAULT_SUBJECT_SCORES.map((row) => {
                  const pct = ((row.obtained / row.total) * 100).toFixed(1);
                  return (
                    <tr key={row.subject} className="hover:bg-[#F8F9FC] dark:hover:bg-[#221F35] transition">
                      <td className="py-2.5 px-3.5 font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">{row.subject}</td>
                      <td className="py-2.5 px-3.5 text-right tabular-nums font-mono text-[#6B7280] dark:text-[#9CA3AF]">{row.total}</td>
                      <td className="py-2.5 px-3.5 text-right tabular-nums font-mono font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">{row.obtained}</td>
                      <td className="py-2.5 px-3.5 text-right tabular-nums font-mono font-semibold text-[#4F46E5] dark:text-indigo-400">{pct}%</td>
                      <td className="py-2.5 px-3.5">
                        <span className="font-bold text-emerald-600">{row.grade}</span>
                      </td>
                      <td className="py-2.5 px-3.5 text-[#6B7280] dark:text-[#9CA3AF]">{row.remarks}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export const StudentAttendanceView: React.FC<StudentPortalProps> = () => {
  const { activeSchool, student, studentAttendance } = useActiveStudent();

  const sampleLog =
    studentAttendance.length > 0
      ? studentAttendance
      : [
          {
            id: 'att-s-1',
            date: '2026-03-09',
            status: 'present' as const,
            checkInTime: '07:52 AM',
            remarks: 'On time at morning assembly',
          },
          {
            id: 'att-s-2',
            date: '2026-03-08',
            status: 'present' as const,
            checkInTime: '07:55 AM',
            remarks: 'Regular attendance',
          },
          {
            id: 'att-s-3',
            date: '2026-03-07',
            status: 'late' as const,
            checkInTime: '08:12 AM',
            remarks: 'Traffic delay on route (+12m)',
          },
          {
            id: 'att-s-4',
            date: '2026-03-06',
            status: 'present' as const,
            checkInTime: '07:49 AM',
            remarks: 'Regular attendance',
          },
        ];

  return (
    <div className="space-y-4">
      <SchoolBrandingHeader
        school={activeSchool}
        title="My Attendance Log"
        subtitle={`${student.name} · Roll #${student.rollNo} · ${student.class} (${student.section}) · Read-Only Student Record`}
      />

      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Overall Session Rate"
          value={`${student.attendanceRate}%`}
          trend="Board Eligible"
          subtext="Minimum 80% required"
          icon={<CheckCircle2 className="w-4 h-4" />}
          tone="green"
        />
        <StatCard
          label="Days Present"
          value="108"
          subtext="Out of 112 school days"
          icon={<Calendar className="w-4 h-4" />}
          tone="blue"
        />
        <StatCard
          label="Late Arrivals"
          value="3"
          subtext="Gate check-in after 08:00 AM"
          icon={<Clock className="w-4 h-4" />}
          tone="orange"
        />
        <StatCard
          label="Approved Leaves"
          value="1"
          subtext="Medical / Guardian request"
          icon={<FileText className="w-4 h-4" />}
          tone="purple"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <Card className="lg:col-span-5 h-full flex flex-col">
          <CardHeader>
            <CardTitle>Session Attendance Breakdown</CardTitle>
            <CardDescription>Cumulative presence summary for Academic Session {student.academicSession}</CardDescription>
          </CardHeader>
          <CardContent className="flex-1 flex items-center">
            <div className="w-full">
              <DonutChartWidget
                centerValue={`${student.attendanceRate}%`}
                centerLabel="Present"
                segments={[
                  { label: 'Present On-Time', value: 105, color: '#16A34A' },
                  { label: 'Late Check-In', value: 3, color: '#F59E0B' },
                  { label: 'Authorized Leave', value: 3, color: '#4F46E5' },
                  { label: 'Absent', value: 1, color: '#EF4444' },
                ]}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7 h-full flex flex-col">
          <CardHeader>
            <CardTitle>Recent Daily Check-In Log</CardTitle>
            <CardDescription>Personal biometric and classroom roll-call timestamps</CardDescription>
          </CardHeader>
          <CardContent className="p-0 flex-1">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left sp-data-table">
                <thead className="bg-[#F8F9FC] dark:bg-[#221F35] border-b border-[#E5E7EB] dark:border-[#2D2A45] text-[#6B7280] dark:text-[#9CA3AF] uppercase text-[10px] tracking-wider">
                  <tr>
                    <th className="py-2.5 px-3.5">Date</th>
                    <th className="py-2.5 px-3.5">Check-In</th>
                    <th className="py-2.5 px-3.5">Status</th>
                    <th className="py-2.5 px-3.5">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#2D2A45]">
                  {sampleLog.map((entry: any) => (
                    <tr key={entry.id} className="hover:bg-[#F8F9FC] dark:hover:bg-[#221F35]">
                      <td className="py-2.5 px-3.5 font-mono font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">{entry.date}</td>
                      <td className="py-2.5 px-3.5 font-mono text-[#6B7280] dark:text-[#9CA3AF]">{entry.checkInTime || '—'}</td>
                      <td className="py-2.5 px-3.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase font-mono ${
                            entry.status === 'present'
                              ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : entry.status === 'late'
                              ? 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
                              : entry.status === 'leave'
                              ? 'bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300'
                              : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {entry.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 text-[#6B7280] dark:text-[#9CA3AF]">
                        {entry.remarks || entry.lateReason || entry.absentReason || entry.leaveCategory || 'Verified'}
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

export const StudentResultsView: React.FC<StudentPortalProps> = () => {
  const { activeSchool, student, showToast } = useActiveStudent();
  const [layoutMode, setLayoutMode] = useState<'english' | 'urdu' | 'bilingual'>('english');

  const totalMarks = DEFAULT_SUBJECT_SCORES.reduce((a, b) => a + b.total, 0);
  const totalObtained = DEFAULT_SUBJECT_SCORES.reduce((a, b) => a + b.obtained, 0);
  const percentage = ((totalObtained / totalMarks) * 100).toFixed(1);

  return (
    <div className="space-y-4">
      <SchoolBrandingHeader
        school={activeSchool}
        title="My Examination Results & Report Card"
        subtitle={`${student.name} · Roll #${student.rollNo} · ${student.class} (${student.section})`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={() => {
                window.print();
                showToast({
                  type: 'success',
                  message: 'Opened print / save-as-PDF transcript dialog.',
                  description: `${student.name} — First Term Summative Assessment (${percentage}%).`,
                });
              }}
            >
              Save as PDF
            </Button>
            <Button size="sm" icon={<Printer className="w-3.5 h-3.5" />} onClick={() => window.print()}>
              Print Report Card
            </Button>
          </div>
        }
      />

      <Tabs
        activeTab={layoutMode}
        onChange={(id) => setLayoutMode(id as 'english' | 'urdu' | 'bilingual')}
        tabs={[
          { id: 'english', label: 'English Transcript' },
          { id: 'urdu', label: 'اردو رزلٹ کارڈ (Urdu RTL)' },
          { id: 'bilingual', label: 'Bilingual (English + Urdu)' },
        ]}
      />

      <Card className="printable-card">
        <CardContent className="p-4 sm:p-6 text-xs space-y-4">
          <div className="text-center border-b-2 border-[#1E1B2E] dark:border-[#3D395C] pb-4 space-y-1">
            <div
              className="w-12 h-12 mx-auto mb-2 rounded-2xl p-1.5 flex items-center justify-center"
              style={{ backgroundColor: 'var(--school-secondary, #1E1B4B)' }}
            >
              <img
                src={activeSchool.logoUrl || '/logo/schoolpro-logo.svg'}
                alt={activeSchool.name}
                className="w-full h-full object-contain"
              />
            </div>
            <h2 className="text-lg font-extrabold uppercase tracking-wide text-[#1E1B2E] dark:text-[#F3F4F6]">
              {activeSchool.name} ({activeSchool.campusName})
            </h2>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              Affiliated with {activeSchool.board} · Institution Code: {activeSchool.code}
            </p>
            <h3
              className="text-sm font-bold pt-1"
              style={{ color: 'var(--school-primary, #4F46E5)' }}
            >
              {layoutMode === 'urdu'
                ? 'پہلی ششماہی امتحانی نتیجہ کارڈ ۲۰۲۶ (OFFICIAL STUDENT RESULT CARD)'
                : 'FIRST TERM SUMMATIVE ASSESSMENT REPORT CARD 2026'}
            </h3>
          </div>

          <div
            className={`grid grid-cols-2 sm:grid-cols-4 gap-4 pb-4 border-b border-[#E5E7EB] dark:border-[#2D2A45] ${
              layoutMode === 'urdu' ? 'text-right' : 'text-left'
            }`}
            dir={layoutMode === 'urdu' ? 'rtl' : 'ltr'}
          >
            <div>
              <span className="text-[10px] uppercase font-semibold text-[#6B7280] dark:text-[#9CA3AF] block">
                {layoutMode === 'urdu' ? 'طالب علم کا نام' : 'Student Name'}
              </span>
              <span className="text-xs font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">{student.name}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-semibold text-[#6B7280] dark:text-[#9CA3AF] block">
                {layoutMode === 'urdu' ? 'ولدیت' : "Father's Name"}
              </span>
              <span className="text-xs font-medium text-[#1E1B2E] dark:text-[#F3F4F6]">{student.fatherName}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-semibold text-[#6B7280] dark:text-[#9CA3AF] block">
                {layoutMode === 'urdu' ? 'رول نمبر / جماعت' : 'Roll No / Class'}
              </span>
              <span className="text-xs font-mono font-bold text-[#4F46E5] dark:text-indigo-400">
                #{student.rollNo} · {student.class} ({student.section})
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-semibold text-[#6B7280] dark:text-[#9CA3AF] block">
                {layoutMode === 'urdu' ? 'حاضری کا تناسب' : 'Attendance Rate'}
              </span>
              <span className="text-xs font-mono font-bold text-emerald-600">
                {student.attendanceRate}% Present
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border border-[#E5E7EB] dark:border-[#2D2A45]" dir={layoutMode === 'urdu' ? 'rtl' : 'ltr'}>
              <thead className="bg-[#F8F9FC] dark:bg-[#221F35] border-b border-[#E5E7EB] dark:border-[#2D2A45] text-[#6B7280] dark:text-[#9CA3AF] font-semibold">
                <tr>
                  <th className="p-3 text-left">
                    {layoutMode === 'urdu'
                      ? 'مضمون (Subject)'
                      : layoutMode === 'bilingual'
                      ? 'Subject (مضمون)'
                      : 'Subject'}
                  </th>
                  <th className="p-3 text-right font-mono">Total Marks</th>
                  <th className="p-3 text-right font-mono">Obtained</th>
                  <th className="p-3 text-right font-mono">Percentage</th>
                  <th className="p-3 text-center">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#2D2A45]">
                {DEFAULT_SUBJECT_SCORES.map((sub) => (
                  <tr key={sub.subject} className="hover:bg-[#F8F9FC] dark:hover:bg-[#221F35]">
                    <td className="p-3 font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">
                      {layoutMode === 'urdu'
                        ? sub.urduName
                        : layoutMode === 'bilingual'
                        ? `${sub.subject} · ${sub.urduName}`
                        : sub.subject}
                    </td>
                    <td className="p-3 text-right font-mono tabular-nums text-[#6B7280] dark:text-[#9CA3AF]">{sub.total}</td>
                    <td className="p-3 text-right font-mono tabular-nums font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">{sub.obtained}</td>
                    <td className="p-3 text-right font-mono tabular-nums font-semibold text-[#4F46E5] dark:text-indigo-400">
                      {((sub.obtained / sub.total) * 100).toFixed(1)}%
                    </td>
                    <td className="p-3 text-center font-bold text-emerald-600">{sub.grade}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="bg-[#F8F9FC] dark:bg-[#221F35] font-bold border-t-2 border-[#1E1B2E] dark:border-[#3D395C]">
                <tr>
                  <td className="p-3 text-left">
                    {layoutMode === 'urdu' ? 'کل حاصل کردہ نمبر (TOTAL)' : 'TOTAL AGGREGATE'}
                  </td>
                  <td className="p-3 text-right font-mono tabular-nums">{totalMarks}</td>
                  <td className="p-3 text-right font-mono tabular-nums text-base text-[#4F46E5] dark:text-indigo-400">{totalObtained}</td>
                  <td className="p-3 text-right font-mono tabular-nums text-base text-emerald-600">{percentage}%</td>
                  <td className="p-3 text-center text-base text-emerald-600">A+</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export const StudentProfileAndFeesView: React.FC<StudentPortalProps> = () => {
  const { activeSchool, student, studentClass, incharge, studentFeeChallans, studentAttendance, showToast } =
    useActiveStudent();
  const { marksRecords } = useSchoolData();
  const [printingChallan, setPrintingChallan] = useState<FeeChallan | null>(null);
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);

  return (
    <div className="space-y-4">
      <SchoolBrandingHeader
        school={activeSchool}
        title="My Student Profile, Fee Records & Class Information"
        subtitle={`${student.name} · Admission #${student.admissionNo} · Roll #${student.rollNo}`}
        action={
          <Button
            size="sm"
            icon={<Download className="w-3.5 h-3.5" />}
            onClick={() => setIsPdfModalOpen(true)}
          >
            Download Profile PDF
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Student Identity Card */}
        <Card className="lg:col-span-5 h-full flex flex-col">
          <CardHeader>
            <CardTitle>Digital Student ID & Particulars</CardTitle>
            <CardDescription>Verified institutional enrollment profile</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs flex-1">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-[#F5F6FA] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45]">
              <div
                className="w-11 h-11 rounded-xl text-white font-bold text-base flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--school-primary, #4F46E5)' }}
              >
                {student.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#1E1B2E] dark:text-[#F3F4F6] truncate">{student.name}</h3>
                <p className="text-[#6B7280] dark:text-[#9CA3AF] font-mono">
                  Roll #{student.rollNo} · {student.class} ({student.section})
                </p>
                <p className="text-[11px] text-emerald-600 font-semibold mt-0.5">
                  Status: {student.status} · Blood Group: {student.bloodGroup || 'B+'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-0.5">
              <div className="p-2.5 rounded-lg border border-[#E5E7EB] dark:border-[#2D2A45]">
                <span className="text-[10px] uppercase text-[#6B7280] dark:text-[#9CA3AF] font-semibold block">Admission No</span>
                <span className="font-mono font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">{student.admissionNo}</span>
              </div>
              <div className="p-2.5 rounded-lg border border-[#E5E7EB] dark:border-[#2D2A45]">
                <span className="text-[10px] uppercase text-[#6B7280] dark:text-[#9CA3AF] font-semibold block">Academic Session</span>
                <span className="font-mono font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">{student.academicSession}</span>
              </div>
              <div className="p-2.5 rounded-lg border border-[#E5E7EB] dark:border-[#2D2A45]">
                <span className="text-[10px] uppercase text-[#6B7280] dark:text-[#9CA3AF] font-semibold block">Guardian Name</span>
                <span className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">{student.fatherName}</span>
              </div>
              <div className="p-2.5 rounded-lg border border-[#E5E7EB] dark:border-[#2D2A45]">
                <span className="text-[10px] uppercase text-[#6B7280] dark:text-[#9CA3AF] font-semibold block">Emergency Contact</span>
                <span className="font-mono font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">{student.fatherPhone}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Class Information, Incharge & WhatsApp Links */}
        <Card className="lg:col-span-7 h-full flex flex-col">
          <CardHeader>
            <CardTitle>Class Information, Incharge & WhatsApp Channels</CardTitle>
            <CardDescription>Assigned faculty coordinator and authorized student groups</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs flex-1">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <div className="p-2.5 rounded-lg bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45]">
                <span className="text-[10px] uppercase font-semibold text-[#6B7280] dark:text-[#9CA3AF] block">Assigned Class</span>
                <p className="text-xs sm:text-sm font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mt-0.5">
                  {student.class} ({student.section})
                </p>
                <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                  {studentClass?.roomNumber || 'Academic Block B'}
                </p>
              </div>
              <div className="p-2.5 rounded-lg bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45]">
                <span className="text-[10px] uppercase font-semibold text-[#6B7280] dark:text-[#9CA3AF] block">Class Incharge</span>
                <p className="text-xs sm:text-sm font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mt-0.5">{incharge.inchargeName}</p>
                <p className="text-[11px] text-[#4F46E5] dark:text-indigo-400 font-mono mt-0.5">{incharge.inchargePhone}</p>
              </div>
              <div className="p-2.5 rounded-lg bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45]">
                <span className="text-[10px] uppercase font-semibold text-[#6B7280] dark:text-[#9CA3AF] block">Campus Contact</span>
                <p className="text-xs sm:text-sm font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mt-0.5">{activeSchool.campusName}</p>
                <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-mono mt-0.5">{activeSchool.contactPhone}</p>
              </div>
            </div>

            <div className="space-y-2 pt-0.5">
              <p className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">Authorized WhatsApp Invite Links</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="p-2.5 rounded-lg border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 space-y-1.5">
                  <p className="font-bold text-emerald-900 dark:text-emerald-200">Class WhatsApp Group</p>
                  <p className="text-[11px] text-emerald-800 dark:text-emerald-300 font-mono truncate">
                    {studentClass?.whatsappGroupLink || 'https://chat.whatsapp.com/BMS-Grade10A'}
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    icon={<MessageCircle className="w-3.5 h-3.5 text-emerald-600" />}
                    onClick={async () => {
                      const link = studentClass?.whatsappGroupLink || 'https://chat.whatsapp.com/BMS-Grade10A';
                      await copyToClipboard(link);
                      showToast({
                        type: 'success',
                        message: 'Class WhatsApp group invite copied to clipboard.',
                        description: link,
                      });
                    }}
                  >
                    Copy Class Invite
                  </Button>
                </div>

                <div className="p-2.5 rounded-lg border border-[#E5E7EB] dark:border-[#2D2A45] bg-white dark:bg-[#181627] space-y-1.5">
                  <p className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">Official School Community</p>
                  <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-mono truncate">
                    {activeSchool.whatsappGroupLink || 'https://chat.whatsapp.com/BMS-Official'}
                  </p>
                  <Button
                    size="sm"
                    variant="outline"
                    icon={<ExternalLink className="w-3.5 h-3.5" />}
                    onClick={async () => {
                      const link = activeSchool.whatsappGroupLink || 'https://chat.whatsapp.com/BMS-Official';
                      await copyToClipboard(link);
                      showToast({
                        type: 'info',
                        message: 'School WhatsApp link copied to clipboard.',
                        description: link,
                      });
                    }}
                  >
                    Copy School Invite
                  </Button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Personal Fee Records */}
      <Card>
        <CardHeader>
          <CardTitle>My Fee Records & Challans</CardTitle>
          <CardDescription>Monthly tuition vouchers and verified payment receipts for {student.name}</CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left sp-data-table">
              <thead className="bg-[#F8F9FC] dark:bg-[#221F35] border-b border-[#E5E7EB] dark:border-[#2D2A45] text-[#6B7280] dark:text-[#9CA3AF] uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="p-3.5">Challan #</th>
                  <th className="p-3.5">Billing Month</th>
                  <th className="p-3.5 text-right">Amount</th>
                  <th className="p-3.5">Due Date</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Voucher</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#2D2A45]">
                {studentFeeChallans.map((fc) => (
                  <tr key={fc.id} className="hover:bg-[#F8F9FC] dark:hover:bg-[#221F35]">
                    <td className="p-3.5 font-mono font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">{fc.challanNumber}</td>
                    <td className="p-3.5 font-medium text-[#1E1B2E] dark:text-[#F3F4F6]">{fc.month || 'March 2026'}</td>
                    <td className="p-3.5 text-right font-mono font-bold tabular-nums text-[#1E1B2E] dark:text-[#F3F4F6]">
                      Rs. {fc.amount.toLocaleString()}
                    </td>
                    <td className="p-3.5 font-mono text-[#6B7280] dark:text-[#9CA3AF]">{fc.dueDate}</td>
                    <td className="p-3.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold capitalize ${
                          fc.status === 'paid'
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : fc.status === 'overdue'
                            ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                            : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
                        }`}
                      >
                        {fc.status}
                      </span>
                    </td>
                    <td className="p-3.5 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        icon={<Printer className="w-3.5 h-3.5" />}
                        onClick={() => setPrintingChallan(fc)}
                      >
                        Print Copy
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {printingChallan && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/70 backdrop-blur-xs sp-modal-backdrop">
          <div className="w-full max-w-lg bg-white dark:bg-[#181627] rounded-2xl shadow-2xl border border-[#E5E7EB] dark:border-[#2D2A45] max-h-[92dvh] flex flex-col overflow-hidden sp-modal-panel">
            <div className="px-4 sm:px-5 py-3 border-b border-[#E5E7EB] dark:border-[#2D2A45] flex flex-wrap items-center justify-between gap-2 bg-[#F8F9FC] dark:bg-[#221F35]">
              <span className="font-bold text-xs sm:text-sm text-[#1E1B2E] dark:text-[#F3F4F6] truncate">
                Student Fee Receipt — {printingChallan.challanNumber}
              </span>
              <div className="flex items-center gap-2">
                <Button size="sm" variant="outline" icon={<Printer className="w-3.5 h-3.5" />} onClick={() => window.print()}>
                  Print
                </Button>
                <Button size="sm" onClick={() => setPrintingChallan(null)}>
                  Close
                </Button>
              </div>
            </div>
            <div className="p-4 sm:p-5 overflow-y-auto space-y-3 text-xs printable-card">
              <div className="text-center border-b border-[#E5E7EB] dark:border-[#2D2A45] pb-3">
                <p className="font-bold text-sm text-[#1E1B2E] dark:text-[#F3F4F6]">{activeSchool.name}</p>
                <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">{activeSchool.campusName}</p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <span className="text-[#6B7280] dark:text-[#9CA3AF] block">Student Name</span>
                  <span className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">{student.name}</span>
                </div>
                <div>
                  <span className="text-[#6B7280] dark:text-[#9CA3AF] block">Roll No / Class</span>
                  <span className="font-mono font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">
                    #{student.rollNo} · {student.class}
                  </span>
                </div>
                <div>
                  <span className="text-[#6B7280] dark:text-[#9CA3AF] block">Amount</span>
                  <span className="font-mono font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">
                    Rs. {printingChallan.amount.toLocaleString()}
                  </span>
                </div>
                <div>
                  <span className="text-[#6B7280] dark:text-[#9CA3AF] block">Status</span>
                  <span className="font-bold uppercase text-emerald-600">{printingChallan.status}</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <StudentProfilePdfModal
        isOpen={isPdfModalOpen}
        onClose={() => setIsPdfModalOpen(false)}
        student={student}
        school={activeSchool}
        currentRole="student"
        studentClass={studentClass}
        inchargeName={incharge.inchargeName}
        inchargePhone={incharge.inchargePhone}
        attendanceRecords={studentAttendance}
        feeChallans={studentFeeChallans}
        examResults={mockStudentExamResults[student.id] || []}
        marksRecords={marksRecords.filter((m) => m.studentId === student.id)}
      />
    </div>
  );
};
