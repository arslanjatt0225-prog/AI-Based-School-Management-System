'use client';

import { useState } from "react";
import { SchoolLogo } from "../../components/shared/SchoolLogo";
import {
  Award,
  Calendar,
  CalendarDays,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  GraduationCap,
  MessageCircle,
  Monitor,
  Phone,
  Printer,
  Sparkles
} from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  SectionDivider
} from "../../components/ui/Card";
import { StatCard } from "../../components/ui/StatCard";
import { Tabs } from "../../components/ui/Tabs";
import { Button } from "../../components/ui/Button";
import { BarChartWidget, DonutChartWidget } from "../../components/ui/Charts";
import { SchoolBrandingHeader } from "../../components/layout/SchoolBrandingHeader";
import { useSchoolData } from "../../context/SchoolDataContext";
import { copyToClipboard } from "../../lib/exportUtils";
import { StudentProfilePdfModal } from "../students/StudentProfilePdfModal";
function useActiveStudent() {
  const {
    activeSchool,
    students,
    classes,
    examinations,
    attendanceRecords,
    feeChallans,
    marksRecords,
    getClassForStudent,
    getClassInchargeForStudent,
    showToast,
    getNavAccess,
    canAccessModule
  } = useSchoolData();
  const schoolStudents = students.filter((s) => s.schoolId === activeSchool.id);
  const student = schoolStudents[0] || {
    id: "",
    schoolId: activeSchool.id,
    name: "No Student Linked",
    rollNo: "—",
    admissionNo: "—",
    academicSession: activeSchool.academicSession || "2026–2027",
    class: "",
    section: "",
    status: "Pending Link",
    fatherName: "—",
    fatherPhone: "—",
    guardianName: "—",
    contact: "—",
    attendanceRate: 0,
    academicGrade: "",
    feeStatus: "paid",
    outstandingBalance: 0
  };
  const studentClass = student.id ? (getClassForStudent(student) || classes.find((c) => c.schoolId === activeSchool.id)) : null;
  const incharge = student.id ? getClassInchargeForStudent(student) : { inchargeName: "Not Assigned", inchargePhone: "—" };
  const studentFeeChallans = student.id
    ? feeChallans.filter(
        (fc) => fc.studentId === student.id || fc.rollNo === student.rollNo || (fc.studentName || "").toLowerCase() === (student.name || "").toLowerCase()
      )
    : [];
  const studentAttendance = student.id
    ? attendanceRecords.filter(
        (r) => r.studentId === student.id || r.rollNo === student.rollNo || (r.studentName || "").toLowerCase() === (student.name || "").toLowerCase()
      )
    : [];
  const studentMarks = student.id
    ? (marksRecords || []).filter(
        (m) => m.schoolId === activeSchool.id && (m.studentId === student.id || m.rollNo === student.rollNo)
      )
    : [];
  const upcomingSchedules = student.class
    ? examinations.filter((ex) => ex.schoolId === activeSchool.id).flatMap(
        (ex) => (ex.schedules || []).filter((sch) => (sch.className || "").toLowerCase() === student.class.toLowerCase()).map((sch) => ({ ...sch, examName: ex.name, examType: ex.type }))
      )
    : [];
  return {
    activeSchool,
    student,
    studentClass,
    incharge,
    studentFeeChallans,
    studentAttendance,
    studentMarks,
    upcomingSchedules,
    showToast,
    getNavAccess,
    canAccessModule
  };
}
const StudentDashboard = ({ onNavigate }) => {
  const {
    activeSchool,
    student,
    studentClass,
    incharge,
    studentMarks,
    upcomingSchedules,
    showToast,
    getNavAccess
  } = useActiveStudent();
  const subjectRows = studentMarks.map((m) => {
    const total = Number(m.totalMarks) || 0;
    const obtained = m.isAbsent ? 0 : Number(m.obtainedMarks) || 0;
    const pct = total > 0 ? Math.round((obtained / total) * 100) : 0;
    return {
      subject: m.subjectName || "Subject",
      urduName: m.subjectName || "Subject",
      total,
      obtained,
      pct,
      grade: m.isAbsent ? "AB" : m.grade || (pct >= 80 ? "A+" : pct >= 70 ? "A" : pct >= 60 ? "B" : pct >= 50 ? "C" : pct >= 40 ? "D" : "F"),
      remarks: m.remarks || (m.isAbsent ? "Absent" : "Evaluated")
    };
  });
  const barData = subjectRows.map((s, idx) => ({
    label: s.subject.split(" ")[0],
    value: s.pct,
    displayValue: `${s.pct}%`,
    color: ["#3B82F6", "#8B5CF6", "#10B981", "#06B6D4", "#F59E0B", "#EC4899"][idx % 6]
  }));
  const nextExam = upcomingSchedules[0];
  return <div className="space-y-4">
      <SchoolBrandingHeader
    school={activeSchool}
    accentTone="cyan"
    title="My Academic Dashboard"
    subtitle={student.id ? `${student.name} \xB7 ${student.class} (${student.section}) \xB7 Roll #${student.rollNo}` : "Parent & Student Portal \xB7 Contact your school admin to link a student profile"}
    action={<div className="flex flex-wrap items-center gap-2">
            {getNavAccess("report-cards").allowed && <Button
      size="sm"
      variant="outline"
      icon={<FileText className="w-3.5 h-3.5" />}
      onClick={() => onNavigate("report-cards")}
    >
              My Report Card
            </Button>}
            {getNavAccess("online-exams").allowed && <Button
      size="sm"
      icon={<Monitor className="w-3.5 h-3.5" />}
      onClick={() => onNavigate("online-exams")}
    >
              Online Exam Room
            </Button>}
          </div>}
  />

      {
    /* Live Online Examination Callout */
  }
      <div
    className="relative overflow-hidden rounded-2xl px-4 py-4 sm:px-5 text-white flex flex-col md:flex-row items-start md:items-center justify-between gap-3 saas-card-shadow sp-card-stagger"
    style={{
      background: `linear-gradient(125deg, var(--school-secondary, #141A3B) 0%, #243076 45%, var(--school-primary, #4F46E5) 85%, #06B6D4 120%)`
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
              {nextExam ? "Live Online Assessment Ready" : "Assessment & Schedule Portal"}
            </span>
            <span className="opacity-80">{activeSchool.academicSession || "2026\u20132027"} Session</span>
          </div>
          <h2 className="text-base sm:text-[17px] font-extrabold tracking-tight">
            {nextExam ? `${nextExam.subjectName} \u2014 ${nextExam.examName}` : "No Upcoming Online Exams Scheduled"}
          </h2>
          <p className="text-xs text-white/85">
            {nextExam ? `${nextExam.totalMarks} Marks \xB7 ${nextExam.durationMinutes} Minutes \xB7 Scheduled ${nextExam.date} at ${nextExam.startTime}` : "Published online assessments and date sheets from your school will appear here automatically."}
          </p>
        </div>
        <div className="relative z-10 flex flex-wrap items-center gap-2 shrink-0">
          {getNavAccess("online-exams").allowed && <Button
    size="sm"
    className="bg-white text-[#141A3B] hover:bg-indigo-50 font-bold border-none bg-none"
    onClick={() => onNavigate("online-exams")}
  >
            Start Online Exam
          </Button>}
          {getNavAccess("exam-schedule").allowed && <Button
    size="sm"
    variant="outline"
    className="border-white/40 text-white hover:bg-white/15 bg-transparent"
    onClick={() => onNavigate("exam-schedule")}
  >
            Exam Timetable
          </Button>}
        </div>
      </div>

      {
    /* Personal KPI Grid */
  }
      <div className="space-y-2.5">
        <SectionDivider icon={<GraduationCap />} label="Student Overview" tone="cyan" />
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-3">
          <StatCard
    label="My Attendance Rate"
    value={`${student.attendanceRate ?? 0}%`}
    trend={student.id ? "Recorded" : "No Record"}
    subtext={`Session ${student.academicSession || activeSchool.academicSession || "2026–2027"}`}
    icon={<CheckCircle2 className="w-4.5 h-4.5" />}
    tone="green"
    onClick={getNavAccess("student-attendance").allowed ? () => onNavigate("student-attendance") : void 0}
  />
          <StatCard
    label="Academic Standing"
    value={student.academicGrade ? `Grade ${student.academicGrade}` : "Pending"}
    trend={subjectRows.length > 0 ? `${subjectRows.length} Subject(s)` : "No Marks"}
    subtext={subjectRows.length > 0 ? "Verified exam marks" : "Awaiting exam publication"}
    icon={<Award className="w-4.5 h-4.5" />}
    tone="blue"
    onClick={getNavAccess("student-results").allowed ? () => onNavigate("student-results") : void 0}
  />
          <StatCard
    label="Fee Clearance"
    value={student.feeStatus === "paid" ? "Cleared" : `Rs. ${Number(student.outstandingBalance || 0).toLocaleString()}`}
    trend={student.feeStatus === "paid" ? "Paid" : "Pending"}
    trendPositive={student.feeStatus === "paid"}
    subtext={student.feeStatus === "paid" ? "Current billing cycle settled" : "View fee challan details"}
    icon={<CreditCard className="w-4.5 h-4.5" />}
    tone={student.feeStatus === "paid" ? "cyan" : "orange"}
    onClick={getNavAccess("settings").allowed ? () => onNavigate("settings") : void 0}
  />
          <StatCard
    label="Upcoming Examinations"
    value={upcomingSchedules.length}
    subtext={nextExam ? `Next: ${nextExam.subjectName} (${nextExam.date})` : "No exams scheduled"}
    icon={<CalendarDays className="w-4.5 h-4.5" />}
    tone="purple"
    onClick={getNavAccess("exam-schedule").allowed ? () => onNavigate("exam-schedule") : void 0}
  />
        </div>
      </div>

      {
    /* Subject Score Visualization & Class/Incharge Info */
  }
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <Card className="lg:col-span-7 h-full flex flex-col">
          <CardHeader className="flex flex-row items-center justify-between gap-2">
            <div>
              <CardTitle>Subject Performance Analytics</CardTitle>
              <CardDescription>Assessment percentage across evaluated subjects</CardDescription>
            </div>
            {getNavAccess("student-results").allowed && <Button size="sm" variant="outline" onClick={() => onNavigate("student-results")}>
              Full Results
            </Button>}
          </CardHeader>
          <CardContent className="flex-1 flex items-center">
            {barData.length > 0 ? <div className="w-full">
              <BarChartWidget data={barData} heightClass="h-36" />
            </div> : <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] py-6 text-center w-full">
                No examination marks published for this student yet.
              </p>}
          </CardContent>
        </Card>

        {
    /* Class Incharge & WhatsApp Community Card */
  }
        <Card className="lg:col-span-5 h-full flex flex-col">
          <CardHeader>
            <CardTitle>Class Details & Incharge Contact</CardTitle>
            <CardDescription>
              {studentClass ? `${studentClass.name} (${studentClass.section}) \xB7 ${studentClass.roomNumber || "Academic Wing"}` : `${student.class} (${student.section})`}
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
              {studentClass?.whatsappGroupLink && <div className="p-3 rounded-xl border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50/70 dark:bg-emerald-500/10 flex items-center justify-between gap-2">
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
      await copyToClipboard(studentClass.whatsappGroupLink);
      showToast({
        type: "success",
        message: "Class WhatsApp group invite copied to clipboard.",
        description: studentClass.whatsappGroupLink
      });
    }}
  >
                    Join / Copy
                  </Button>
                </div>}

              {activeSchool.whatsappGroupLink && <div className="p-3 rounded-xl border border-[#E5E7EB] dark:border-[#2D2A45] bg-white dark:bg-[#181627] flex items-center justify-between gap-2">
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
      await copyToClipboard(activeSchool.whatsappGroupLink);
      showToast({
        type: "info",
        message: "School notice group link copied to clipboard.",
        description: activeSchool.whatsappGroupLink
      });
    }}
  >
                    Copy Link
                  </Button>
                </div>}
            </div>
          </CardContent>
        </Card>
      </div>

      {
    /* Subject Grades Table */
  }
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle>My Subject Grades & Term Performance</CardTitle>
            <CardDescription>Published examination scores & faculty feedback</CardDescription>
          </div>
          {getNavAccess("exam-schedule").allowed && <Button size="sm" variant="outline" onClick={() => onNavigate("exam-schedule")}>
            View Timetable
          </Button>}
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
                {subjectRows.length === 0 ? <tr>
                    <td colSpan={6} className="py-6 text-center text-[#6B7280] dark:text-[#9CA3AF]">
                      No subject marks entered yet.
                    </td>
                  </tr> : subjectRows.map((row) => <tr key={row.subject} className="hover:bg-[#F8F9FC] dark:hover:bg-[#221F35] transition">
                      <td className="py-2.5 px-3.5 font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">{row.subject}</td>
                      <td className="py-2.5 px-3.5 text-right tabular-nums font-mono text-[#6B7280] dark:text-[#9CA3AF]">{row.total}</td>
                      <td className="py-2.5 px-3.5 text-right tabular-nums font-mono font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">{row.obtained}</td>
                      <td className="py-2.5 px-3.5 text-right tabular-nums font-mono font-semibold text-[#4F46E5] dark:text-indigo-400">{row.pct}%</td>
                      <td className="py-2.5 px-3.5">
                        <span className="font-bold text-emerald-600">{row.grade}</span>
                      </td>
                      <td className="py-2.5 px-3.5 text-[#6B7280] dark:text-[#9CA3AF]">{row.remarks}</td>
                    </tr>)}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>;
};
const StudentAttendanceView = () => {
  const { activeSchool, student, studentAttendance } = useActiveStudent();
  const presentDays = studentAttendance.filter((r) => r.status === "present").length;
  const lateDays = studentAttendance.filter((r) => r.status === "late").length;
  const leaveDays = studentAttendance.filter((r) => r.status === "leave").length;
  const absentDays = studentAttendance.filter((r) => r.status === "absent").length;
  const totalDays = studentAttendance.length;
  const computedRate = totalDays > 0 ? Math.round(((presentDays + lateDays) / totalDays) * 100) : (student.attendanceRate ?? 0);
  return <div className="space-y-4">
      <SchoolBrandingHeader
    school={activeSchool}
    title="My Attendance Log"
    subtitle={student.id ? `${student.name} \xB7 Roll #${student.rollNo} \xB7 ${student.class} (${student.section}) \xB7 Read-Only Student Record` : "Read-Only Student Attendance Record"}
  />

      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
    label="Overall Session Rate"
    value={`${computedRate}%`}
    trend={computedRate >= 80 ? "Board Eligible" : "Tracked"}
    subtext="Minimum 80% required"
    icon={<CheckCircle2 className="w-4 h-4" />}
    tone="green"
  />
        <StatCard
    label="Days Present"
    value={String(presentDays)}
    subtext={`Out of ${totalDays} marked day(s)`}
    icon={<Calendar className="w-4 h-4" />}
    tone="blue"
  />
        <StatCard
    label="Late Arrivals"
    value={String(lateDays)}
    subtext="Marked late on roll call"
    icon={<Clock className="w-4 h-4" />}
    tone="orange"
  />
        <StatCard
    label="Approved Leaves"
    value={String(leaveDays)}
    subtext="Authorized leave records"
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
    centerValue={`${computedRate}%`}
    centerLabel="Present"
    segments={[
      { label: "Present On-Time", value: presentDays, color: "#16A34A" },
      { label: "Late Check-In", value: lateDays, color: "#F59E0B" },
      { label: "Authorized Leave", value: leaveDays, color: "#4F46E5" },
      { label: "Absent", value: absentDays, color: "#EF4444" }
    ]}
  />
            </div>
          </CardContent>
        </Card>

        <Card className="lg:col-span-7 h-full flex flex-col">
          <CardHeader>
            <CardTitle>Recent Daily Check-In Log</CardTitle>
            <CardDescription>Classroom roll-call timestamps from school register</CardDescription>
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
                  {studentAttendance.length === 0 ? <tr>
                      <td colSpan={4} className="py-8 text-center text-[#6B7280] dark:text-[#9CA3AF]">
                        No attendance entries recorded yet.
                      </td>
                    </tr> : studentAttendance.map((entry) => <tr key={entry.id} className="hover:bg-[#F8F9FC] dark:hover:bg-[#221F35]">
                      <td className="py-2.5 px-3.5 font-mono font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">{entry.date}</td>
                      <td className="py-2.5 px-3.5 font-mono text-[#6B7280] dark:text-[#9CA3AF]">{entry.checkInTime || "\u2014"}</td>
                      <td className="py-2.5 px-3.5">
                        <span
    className={`inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold uppercase font-mono ${entry.status === "present" ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : entry.status === "late" ? "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300" : entry.status === "leave" ? "bg-indigo-50 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300" : "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300"}`}
  >
                          {entry.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3.5 text-[#6B7280] dark:text-[#9CA3AF]">
                        {entry.remarks || entry.lateReason || entry.absentReason || entry.leaveCategory || "Verified"}
                      </td>
                    </tr>)}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>;
};
const StudentResultsView = () => {
  const { activeSchool, student, studentMarks, showToast, canAccessModule } = useActiveStudent();
  const [layoutMode, setLayoutMode] = useState("english");
  const canExportResults = canAccessModule("results_reports", "export");
  const subjects = studentMarks.map((m) => {
    const total = Number(m.totalMarks) || 0;
    const obtained = m.isAbsent ? 0 : Number(m.obtainedMarks) || 0;
    const pct = total > 0 ? (obtained / total) * 100 : 0;
    return {
      subject: m.subjectName || "Subject",
      urduName: m.subjectName || "Subject",
      total,
      obtained,
      grade: m.isAbsent ? "AB" : m.grade || (pct >= 80 ? "A+" : pct >= 70 ? "A" : pct >= 60 ? "B" : pct >= 50 ? "C" : pct >= 40 ? "D" : "F")
    };
  });
  const totalMarks = subjects.reduce((a, b) => a + b.total, 0);
  const totalObtained = subjects.reduce((a, b) => a + b.obtained, 0);
  const percentage = totalMarks > 0 ? (totalObtained / totalMarks * 100).toFixed(1) : "0.0";
  return <div className="space-y-4">
      <SchoolBrandingHeader
    school={activeSchool}
    title="My Examination Results & Report Card"
    subtitle={student.id ? `${student.name} \xB7 Roll #${student.rollNo} \xB7 ${student.class} (${student.section})` : "Academic Results & Transcript"}
    action={canExportResults ? <div className="flex flex-wrap items-center gap-2">
            <Button
      size="sm"
      variant="outline"
      icon={<Download className="w-3.5 h-3.5" />}
      onClick={() => {
        window.print();
        showToast({
          type: "success",
          message: "Opened print / save-as-PDF transcript dialog.",
          description: `${student.name} \u2014 Summative Assessment (${percentage}%).`
        });
      }}
    >
              Save as PDF
            </Button>
            <Button size="sm" icon={<Printer className="w-3.5 h-3.5" />} onClick={() => window.print()}>
              Print Report Card
            </Button>
          </div> : void 0}
  />

      <Tabs
    activeTab={layoutMode}
    onChange={(id) => setLayoutMode(id)}
    tabs={[
      { id: "english", label: "English Transcript" },
      { id: "urdu", label: "\u0627\u0631\u062F\u0648 \u0631\u0632\u0644\u0679 \u06A9\u0627\u0631\u0688 (Urdu RTL)" },
      { id: "bilingual", label: "Bilingual (English + Urdu)" }
    ]}
  />

      <Card className="printable-card">
        <CardContent className="p-4 sm:p-6 text-xs space-y-4">
          <div className="text-center border-b-2 border-[#1E1B2E] dark:border-[#3D395C] pb-4 space-y-1">
            <SchoolLogo
              school={activeSchool}
              size="lg"
              className="mx-auto mb-2 border border-[#E2E8F0] shadow-xs"
            />
            <h2 className="text-lg font-extrabold uppercase tracking-wide text-[#1E1B2E] dark:text-[#F3F4F6]">
              {activeSchool.name} ({activeSchool.campusName})
            </h2>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              Affiliated with {activeSchool.board} · Institution Code: {activeSchool.code}
            </p>
            <h3
    className="text-sm font-bold pt-1"
    style={{ color: "var(--school-primary, #4F46E5)" }}
  >
              {layoutMode === "urdu" ? "\u067E\u06C1\u0644\u06CC \u0634\u0634\u0645\u0627\u06C1\u06CC \u0627\u0645\u062A\u062D\u0627\u0646\u06CC \u0646\u062A\u06CC\u062C\u06C1 \u06A9\u0627\u0631\u0688 (OFFICIAL STUDENT RESULT CARD)" : "OFFICIAL EXAMINATION REPORT CARD"}
            </h3>
          </div>

          <div
    className={`grid grid-cols-2 sm:grid-cols-4 gap-4 pb-4 border-b border-[#E5E7EB] dark:border-[#2D2A45] ${layoutMode === "urdu" ? "text-right" : "text-left"}`}
    dir={layoutMode === "urdu" ? "rtl" : "ltr"}
  >
            <div>
              <span className="text-[10px] uppercase font-semibold text-[#6B7280] dark:text-[#9CA3AF] block">
                {layoutMode === "urdu" ? "\u0637\u0627\u0644\u0628 \u0639\u0644\u0645 \u06A9\u0627 \u0646\u0627\u0645" : "Student Name"}
              </span>
              <span className="text-xs font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">{student.name}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-semibold text-[#6B7280] dark:text-[#9CA3AF] block">
                {layoutMode === "urdu" ? "\u0648\u0644\u062F\u06CC\u062A" : "Father's Name"}
              </span>
              <span className="text-xs font-medium text-[#1E1B2E] dark:text-[#F3F4F6]">{student.fatherName || "\u2014"}</span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-semibold text-[#6B7280] dark:text-[#9CA3AF] block">
                {layoutMode === "urdu" ? "\u0631\u0648\u0644 \u0646\u0645\u0628\u0631 / \u062C\u0645\u0627\u0639\u062A" : "Roll No / Class"}
              </span>
              <span className="text-xs font-mono font-bold text-[#4F46E5] dark:text-indigo-400">
                #{student.rollNo} · {student.class} ({student.section})
              </span>
            </div>
            <div>
              <span className="text-[10px] uppercase font-semibold text-[#6B7280] dark:text-[#9CA3AF] block">
                {layoutMode === "urdu" ? "\u062D\u0627\u0636\u0631\u06CC \u06A9\u0627 \u062A\u0646\u0627\u0633\u0628" : "Attendance Rate"}
              </span>
              <span className="text-xs font-mono font-bold text-emerald-600">
                {student.attendanceRate ?? 0}% Present
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border border-[#E5E7EB] dark:border-[#2D2A45]" dir={layoutMode === "urdu" ? "rtl" : "ltr"}>
              <thead className="bg-[#F8F9FC] dark:bg-[#221F35] border-b border-[#E5E7EB] dark:border-[#2D2A45] text-[#6B7280] dark:text-[#9CA3AF] font-semibold">
                <tr>
                  <th className="p-3 text-left">
                    {layoutMode === "urdu" ? "\u0645\u0636\u0645\u0648\u0646 (Subject)" : layoutMode === "bilingual" ? "Subject (\u0645\u0636\u0645\u0648\u0646)" : "Subject"}
                  </th>
                  <th className="p-3 text-right font-mono">Total Marks</th>
                  <th className="p-3 text-right font-mono">Obtained</th>
                  <th className="p-3 text-right font-mono">Percentage</th>
                  <th className="p-3 text-center">Grade</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E7EB] dark:divide-[#2D2A45]">
                {subjects.length === 0 ? <tr>
                    <td colSpan={5} className="p-6 text-center text-[#6B7280] dark:text-[#9CA3AF]">
                      No examination marks published yet.
                    </td>
                  </tr> : subjects.map((sub) => <tr key={sub.subject} className="hover:bg-[#F8F9FC] dark:hover:bg-[#221F35]">
                    <td className="p-3 font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">
                      {layoutMode === "urdu" ? sub.urduName : layoutMode === "bilingual" ? `${sub.subject} \xB7 ${sub.urduName}` : sub.subject}
                    </td>
                    <td className="p-3 text-right font-mono tabular-nums text-[#6B7280] dark:text-[#9CA3AF]">{sub.total}</td>
                    <td className="p-3 text-right font-mono tabular-nums font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">{sub.obtained}</td>
                    <td className="p-3 text-right font-mono tabular-nums font-semibold text-[#4F46E5] dark:text-indigo-400">
                      {sub.total > 0 ? (sub.obtained / sub.total * 100).toFixed(1) : "0.0"}%
                    </td>
                    <td className="p-3 text-center font-bold text-emerald-600">{sub.grade}</td>
                  </tr>)}
              </tbody>
              <tfoot className="bg-[#F8F9FC] dark:bg-[#221F35] font-bold border-t-2 border-[#1E1B2E] dark:border-[#3D395C]">
                <tr>
                  <td className="p-3 text-left">
                    {layoutMode === "urdu" ? "\u06A9\u0644 \u062D\u0627\u0635\u0644 \u06A9\u0631\u062F\u06C1 \u0646\u0645\u0628\u0631 (TOTAL)" : "TOTAL AGGREGATE"}
                  </td>
                  <td className="p-3 text-right font-mono tabular-nums">{totalMarks}</td>
                  <td className="p-3 text-right font-mono tabular-nums text-base text-[#4F46E5] dark:text-indigo-400">{totalObtained}</td>
                  <td className="p-3 text-right font-mono tabular-nums text-base text-emerald-600">{percentage}%</td>
                  <td className="p-3 text-center text-base text-emerald-600">{Number(percentage) >= 80 ? "A+" : Number(percentage) >= 70 ? "A" : Number(percentage) >= 60 ? "B" : Number(percentage) >= 50 ? "C" : Number(percentage) >= 40 ? "D" : subjects.length === 0 ? "—" : "F"}</td>
                </tr>
              </tfoot>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>;
};
const StudentProfileAndFeesView = () => {
  const { activeSchool, student, studentClass, incharge, studentFeeChallans, studentAttendance, showToast } = useActiveStudent();
  const { marksRecords } = useSchoolData();
  const [printingChallan, setPrintingChallan] = useState(null);
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  return <div className="space-y-4">
      <SchoolBrandingHeader
    school={activeSchool}
    title="My Student Profile, Fee Records & Class Information"
    subtitle={`${student.name} \xB7 Admission #${student.admissionNo} \xB7 Roll #${student.rollNo}`}
    action={<Button
      size="sm"
      icon={<Download className="w-3.5 h-3.5" />}
      onClick={() => setIsPdfModalOpen(true)}
    >
            Download Profile PDF
          </Button>}
  />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {
    /* Student Identity Card */
  }
        <Card className="lg:col-span-5 h-full flex flex-col">
          <CardHeader>
            <CardTitle>Digital Student ID & Particulars</CardTitle>
            <CardDescription>Verified institutional enrollment profile</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-xs flex-1">
            <div className="flex items-center gap-3 p-3 rounded-xl bg-[#F5F6FA] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45]">
              <div
    className="w-11 h-11 rounded-xl text-white font-bold text-base flex items-center justify-center shrink-0"
    style={{ backgroundColor: "var(--school-primary, #4F46E5)" }}
  >
                {student.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-bold text-[#1E1B2E] dark:text-[#F3F4F6] truncate">{student.name}</h3>
                <p className="text-[#6B7280] dark:text-[#9CA3AF] font-mono">
                  Roll #{student.rollNo} · {student.class} ({student.section})
                </p>
                <p className="text-[11px] text-emerald-600 font-semibold mt-0.5">
                  Status: {student.status} · Blood Group: {student.bloodGroup || "B+"}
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

        {
    /* Class Information, Incharge & WhatsApp Links */
  }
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
                  {studentClass?.roomNumber || "Academic Block B"}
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
                    {studentClass?.whatsappGroupLink || "Not configured"}
                  </p>
                  {studentClass?.whatsappGroupLink && <Button
    size="sm"
    variant="outline"
    icon={<MessageCircle className="w-3.5 h-3.5 text-emerald-600" />}
    onClick={async () => {
      await copyToClipboard(studentClass.whatsappGroupLink);
      showToast({
        type: "success",
        message: "Class WhatsApp group invite copied to clipboard.",
        description: studentClass.whatsappGroupLink
      });
    }}
  >
                    Copy Class Invite
                  </Button>}
                </div>

                <div className="p-2.5 rounded-lg border border-[#E5E7EB] dark:border-[#2D2A45] bg-white dark:bg-[#181627] space-y-1.5">
                  <p className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">Official School Community</p>
                  <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-mono truncate">
                    {activeSchool.whatsappGroupLink || "Not configured"}
                  </p>
                  {activeSchool.whatsappGroupLink && <Button
    size="sm"
    variant="outline"
    icon={<ExternalLink className="w-3.5 h-3.5" />}
    onClick={async () => {
      await copyToClipboard(activeSchool.whatsappGroupLink);
      showToast({
        type: "info",
        message: "School WhatsApp link copied to clipboard.",
        description: activeSchool.whatsappGroupLink
      });
    }}
  >
                    Copy School Invite
                  </Button>}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {
    /* Personal Fee Records */
  }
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
                {studentFeeChallans.map((fc) => <tr key={fc.id} className="hover:bg-[#F8F9FC] dark:hover:bg-[#221F35]">
                    <td className="p-3.5 font-mono font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">{fc.challanNumber}</td>
                    <td className="p-3.5 font-medium text-[#1E1B2E] dark:text-[#F3F4F6]">{fc.month || "March 2026"}</td>
                    <td className="p-3.5 text-right font-mono font-bold tabular-nums text-[#1E1B2E] dark:text-[#F3F4F6]">
                      Rs. {fc.amount.toLocaleString()}
                    </td>
                    <td className="p-3.5 font-mono text-[#6B7280] dark:text-[#9CA3AF]">{fc.dueDate}</td>
                    <td className="p-3.5">
                      <span
    className={`inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-semibold capitalize ${fc.status === "paid" ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" : fc.status === "overdue" ? "bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300" : "bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300"}`}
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
                  </tr>)}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {printingChallan && <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/70 backdrop-blur-xs sp-modal-backdrop">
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
        </div>}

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
    examResults={[]}
    marksRecords={marksRecords.filter((m) => m.studentId === student.id)}
  />
    </div>;
};
export {
  StudentAttendanceView,
  StudentDashboard,
  StudentProfileAndFeesView,
  StudentResultsView
};
