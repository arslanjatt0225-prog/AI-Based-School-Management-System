'use client';

import { useState } from "react";
import { SchoolLogo } from "../../components/shared/SchoolLogo";
import {
  Printer,
  CheckCircle2,
  Send
} from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { SchoolBrandingHeader } from "../../components/layout/SchoolBrandingHeader";
import { useSchoolData } from "../../context/SchoolDataContext";
const ReportCardsView = () => {
  const { activeSchool, students, marksRecords, canAccessModule } = useSchoolData();
  const canExportReport = canAccessModule("results_reports", "export");
  const schoolStudents = students.filter((s) => s.schoolId === activeSchool.id);
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const selectedStudent = schoolStudents.find((s) => s.id === selectedStudentId) || schoolStudents[0] || null;
  const setSelectedStudent = (st) => setSelectedStudentId(st?.id || "");
  const [layoutMode, setLayoutMode] = useState("english");
  const [notification, setNotification] = useState(null);
  const subjects = selectedStudent
    ? (marksRecords || [])
        .filter((m) => m.schoolId === activeSchool.id && (m.studentId === selectedStudent.id || m.rollNo === selectedStudent.rollNo))
        .map((m) => {
          const pct = m.totalMarks > 0 ? (m.isAbsent ? 0 : m.obtainedMarks) / m.totalMarks * 100 : 0;
          const gp = pct >= 85 ? 4 : pct >= 75 ? 3.7 : pct >= 65 ? 3.3 : pct >= 55 ? 2.7 : pct >= 40 ? 2 : 0;
          return {
            name: m.subjectName || "Subject",
            urduName: m.subjectName || "Subject",
            total: Number(m.totalMarks) || 0,
            obtained: m.isAbsent ? 0 : Number(m.obtainedMarks) || 0,
            gp,
            grade: m.isAbsent ? "AB" : m.grade || (pct >= 80 ? "A+" : pct >= 70 ? "A" : pct >= 60 ? "B" : pct >= 50 ? "C" : pct >= 40 ? "D" : "F")
          };
        })
    : [];
  const totalMarks = subjects.reduce((a, b) => a + b.total, 0);
  const totalObtained = subjects.reduce((a, b) => a + b.obtained, 0);
  const percentage = totalMarks > 0 ? (totalObtained / totalMarks * 100).toFixed(1) : "0.0";
  const handleSendWhatsAppReport = () => {
    if (!selectedStudent) return;
    setNotification(`Digital Report Card prepared for guardian (${selectedStudent.contact || "N/A"}).`);
    setTimeout(() => setNotification(null), 4e3);
  };
  if (!selectedStudent) {
    return <div className="space-y-4">
        <SchoolBrandingHeader
          school={activeSchool}
          accentTone="pink"
          title="Report Cards & Result Sheets"
          subtitle="Academic Assessment & Transcripts"
        />
        <Card className="p-10 text-center">
          <p className="text-sm font-bold text-[#14182E] dark:text-[#F1F5F9]">No students found</p>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1">
            Admit students and enter examination marks to generate printable report cards and transcripts.
          </p>
        </Card>
      </div>;
  }
  return <div className="space-y-4">
      {
    /* Dynamic School Branding Header */
  }
      <SchoolBrandingHeader
    school={activeSchool}
    accentTone="pink"
    title="Report Cards & Result Sheets"
    subtitle="Academic Assessment & Transcripts"
    action={canExportReport ? <div className="flex flex-wrap items-center gap-2">
            <Button
      size="sm"
      variant="outline"
      icon={<Send className="w-3.5 h-3.5 text-[#4F46E5] dark:text-[#818CF8]" />}
      onClick={handleSendWhatsAppReport}
    >
              Send WhatsApp PDF
            </Button>
            <Button
      size="sm"
      icon={<Printer className="w-3.5 h-3.5" />}
      onClick={() => window.print()}
    >
              Print Official Report
            </Button>
          </div> : void 0}
  />

      {notification && <div className="p-3 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 rounded-lg flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300">
          <span className="flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            {notification}
          </span>
        </div>}

      {
    /* Control Bar: Select Student & Layout Format Tabs */
  }
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 bg-white dark:bg-[#181627] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl saas-card-shadow">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-3 min-w-0">
          <label className="text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] whitespace-nowrap">Select Student:</label>
          <select
    value={selectedStudent.id}
    onChange={(e) => {
      const std = schoolStudents.find((s) => s.id === e.target.value);
      if (std) setSelectedStudent(std);
    }}
    className="w-full sm:w-auto min-w-0 h-9 px-3 text-xs border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl bg-[#F8F9FC] dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] font-medium focus:outline-none focus:border-[#4F46E5]"
  >
            {schoolStudents.map((s) => <option key={s.id} value={s.id}>
                {s.name} (Roll #{s.rollNo} · {s.class})
              </option>)}
          </select>
        </div>

        {
    /* Layout Mode Segmented Control */
  }
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F3F4F6] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl text-xs max-w-full">
          <button
    type="button"
    onClick={() => setLayoutMode("english")}
    className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${layoutMode === "english" ? "bg-white dark:bg-[#181627] text-[#1E1B2E] dark:text-[#F3F4F6] shadow-xs font-semibold" : "text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6]"}`}
  >
            English Layout
          </button>
          <button
    type="button"
    onClick={() => setLayoutMode("urdu")}
    className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${layoutMode === "urdu" ? "bg-white dark:bg-[#181627] text-[#1E1B2E] dark:text-[#F3F4F6] shadow-xs font-semibold" : "text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6]"}`}
  >
            اردو (Urdu RTL)
          </button>
          <button
    type="button"
    onClick={() => setLayoutMode("bilingual")}
    className={`px-3 py-1.5 rounded-lg font-medium transition cursor-pointer ${layoutMode === "bilingual" ? "bg-white dark:bg-[#181627] text-[#1E1B2E] dark:text-[#F3F4F6] shadow-xs font-semibold" : "text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6]"}`}
  >
            Bilingual (English + Urdu)
          </button>
        </div>
      </div>

      {
    /* Official Report Card Printable Document */
  }
      <div className="bg-white dark:bg-[#181627] border border-[#E5E7EB] dark:border-[#2D2A45] saas-card-shadow rounded-2xl p-4 sm:p-8 printable-card text-xs">
        {
    /* Document Header */
  }
        <div className="text-center border-b-2 border-[#1E1B2E] dark:border-[#3D395C] pb-4 space-y-1">
          <SchoolLogo
            school={activeSchool}
            size="lg"
            className="mx-auto mb-1 border border-[#E2E8F0] shadow-xs"
          />
          <h2 className="text-lg font-extrabold uppercase tracking-wide text-[#1E1B2E] dark:text-[#F3F4F6]">
            {activeSchool.name} ({activeSchool.campusName})
          </h2>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            Affiliated with {activeSchool.board} · Code: {activeSchool.code}
          </p>
          <h3 className="text-sm font-bold text-[#4F46E5] dark:text-[#818CF8] pt-1">
            {layoutMode === "urdu" ? "\u067E\u06C1\u0644\u06CC \u0634\u0634\u0645\u0627\u06C1\u06CC \u0627\u0645\u062A\u062D\u0627\u0646\u06CC \u0646\u062A\u06CC\u062C\u06C1 \u06A9\u0627\u0631\u0688 \u06F2\u06F0\u06F2\u06F6 (FIRST TERM REPORT CARD)" : "FIRST TERM SUMMATIVE ASSESSMENT REPORT CARD 2026"}
          </h3>
        </div>

        {
    /* Candidate Info Grid */
  }
        <div
    className={`grid grid-cols-2 sm:grid-cols-4 gap-4 py-4 border-b border-[#E5E7EB] dark:border-[#2D2A45] ${layoutMode === "urdu" ? "text-right" : "text-left"}`}
    dir={layoutMode === "urdu" ? "rtl" : "ltr"}
  >
          <div>
            <span className="text-[10px] uppercase font-semibold text-[#6B7280] dark:text-[#9CA3AF] block">
              {layoutMode === "urdu" ? "\u0637\u0627\u0644\u0628 \u0639\u0644\u0645 \u06A9\u0627 \u0646\u0627\u0645" : "Student Name"}
            </span>
            <span className="text-xs font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">{selectedStudent.name}</span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-semibold text-[#6B7280] dark:text-[#9CA3AF] block">
              {layoutMode === "urdu" ? "\u0648\u0644\u062F\u06CC\u062A" : "Father's Name"}
            </span>
            <span className="text-xs font-medium text-[#1E1B2E] dark:text-[#F3F4F6]">{selectedStudent.fatherName}</span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-semibold text-[#6B7280] dark:text-[#9CA3AF] block">
              {layoutMode === "urdu" ? "\u0631\u0648\u0644 \u0646\u0645\u0628\u0631 / \u062C\u0645\u0627\u0639\u062A" : "Roll No / Class"}
            </span>
            <span className="text-xs font-mono font-bold text-[#4F46E5] dark:text-[#818CF8]">
              #{selectedStudent.rollNo} · {selectedStudent.class} ({selectedStudent.section})
            </span>
          </div>
          <div>
            <span className="text-[10px] uppercase font-semibold text-[#6B7280] dark:text-[#9CA3AF] block">
              {layoutMode === "urdu" ? "\u062D\u0627\u0636\u0631\u06CC \u06A9\u0627 \u062A\u0646\u0627\u0633\u0628" : "Attendance Rate"}
            </span>
            <span className="text-xs font-mono tabular-nums font-bold text-[#059669] dark:text-emerald-400">
              {selectedStudent.attendanceRate}% Present
            </span>
          </div>
        </div>

        {
    /* Subjects & Marks Table */
  }
        <div className="py-4 overflow-x-auto">
          <table
    className="sp-data-table w-full text-xs border border-[#E5E7EB] dark:border-[#2D2A45]"
    dir={layoutMode === "urdu" ? "rtl" : "ltr"}
  >
            <thead>
              <tr>
                <th className="p-2.5 text-left">
                  {layoutMode === "urdu" ? "\u0645\u0636\u0645\u0648\u0646 (Subject)" : layoutMode === "bilingual" ? "Subject (\u0645\u0636\u0645\u0648\u0646)" : "Subject"}
                </th>
                <th className="p-2.5 text-right font-mono">Total Marks</th>
                <th className="p-2.5 text-right font-mono">Obtained</th>
                <th className="p-2.5 text-right font-mono">Percentage</th>
                <th className="p-2.5 text-center">Grade</th>
              </tr>
            </thead>
            <tbody>
              {subjects.map((sub, idx) => <tr key={idx}>
                  <td className="p-2.5 font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">
                    {layoutMode === "urdu" ? sub.urduName : layoutMode === "bilingual" ? `${sub.name} \xB7 ${sub.urduName}` : sub.name}
                  </td>
                  <td className="p-2.5 text-right font-mono tabular-nums text-[#6B7280] dark:text-[#9CA3AF]">{sub.total}</td>
                  <td className="p-2.5 text-right font-mono tabular-nums font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">{sub.obtained}</td>
                  <td className="p-2.5 text-right font-mono tabular-nums font-medium text-[#4F46E5] dark:text-[#818CF8]">
                    {(sub.obtained / sub.total * 100).toFixed(1)}%
                  </td>
                  <td className="p-2.5 text-center font-bold text-[#059669] dark:text-emerald-400">{sub.grade}</td>
                </tr>)}
            </tbody>
            <tfoot className="bg-[#F8F9FC] dark:bg-[#221F35] font-bold border-t-2 border-[#1E1B2E] dark:border-[#3D395C]">
              <tr>
                <td className="p-3 text-left text-[#1E1B2E] dark:text-[#F3F4F6]">
                  {layoutMode === "urdu" ? "\u06A9\u0644 \u062D\u0627\u0635\u0644 \u06A9\u0631\u062F\u06C1 \u0646\u0645\u0628\u0631 (TOTAL AGGREGATE)" : "TOTAL AGGREGATE"}
                </td>
                <td className="p-3 text-right font-mono tabular-nums text-[#1E1B2E] dark:text-[#F3F4F6]">{totalMarks}</td>
                <td className="p-3 text-right font-mono tabular-nums text-base text-[#4F46E5] dark:text-[#818CF8]">{totalObtained}</td>
                <td className="p-3 text-right font-mono tabular-nums text-base text-[#059669] dark:text-emerald-400">{percentage}%</td>
                <td className="p-3 text-center text-base text-[#059669] dark:text-emerald-400">A+</td>
              </tr>
            </tfoot>
          </table>
        </div>

        {
    /* Remarks & Signatures */
  }
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-[#E5E7EB] dark:border-[#2D2A45]">
          <div className="p-3 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg">
            <p className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
              {layoutMode === "urdu" ? "\u067E\u0631\u0646\u0633\u067E\u0644 / \u0646\u06AF\u0631\u0627\u0646 \u06A9\u06D2 \u062A\u0627\u062B\u0631\u0627\u062A" : "Academic Director Remarks:"}
            </p>
            <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] italic leading-relaxed">
              No remarks entered yet.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 px-2 sm:px-4 pt-6 text-[10px] text-[#6B7280] dark:text-[#9CA3AF]">
            <div className="text-center">
              <div className="w-28 mx-auto border-b border-[#9CA3AF] dark:border-[#4B466D] mb-1" />
              <span>Class Teacher</span>
            </div>
            <div className="text-center">
              <div className="w-28 mx-auto border-b border-[#9CA3AF] dark:border-[#4B466D] mb-1" />
              <span>Controller of Examinations</span>
            </div>
            <div className="text-center">
              <div className="w-28 mx-auto border-b border-[#9CA3AF] dark:border-[#4B466D] mb-1" />
              <span>Principal Seal</span>
            </div>
          </div>
        </div>
      </div>
    </div>;
};
export {
  ReportCardsView
};
