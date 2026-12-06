'use client';

import { useState, useMemo, useRef } from "react";
import {
  ArrowLeft,
  Award,
  BookOpen,
  Calendar,
  CalendarCheck2,
  Camera,
  CheckCircle2,
  CreditCard,
  Download,
  Edit,
  FileCheck,
  GraduationCap,
  Hash,
  Home,
  IdCard,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Printer,
  ShieldCheck,
  Star,
  User,
  UserCheck,
  Users
} from "lucide-react";
import { Button } from "../../components/ui/Button";
import { useSchoolData } from "../../context/SchoolDataContext";
import { processAndCompressPhoto } from "../../lib/imageCompressor";
import { StudentProfilePdfModal } from "./StudentProfilePdfModal";
import { cn } from "../../lib/utils";

const getInitials = (name = "") => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "ST";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const formatDateLabel = (value) => {
  if (!value) return "Not specified";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

const toWhatsAppHref = (phone) => {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  const normalized = digits.startsWith("0") ? `92${digits.slice(1)}` : digits;
  return `https://wa.me/${normalized}`;
};

const INFO_CARD_TONES = {
  indigo: {
    bg: "bg-gradient-to-br from-indigo-50 via-indigo-50/70 to-white dark:from-indigo-950/55 dark:via-indigo-950/30 dark:to-[#161a30]",
    border: "border-indigo-200/80 dark:border-indigo-500/30",
    icon: "from-indigo-500 to-blue-600 shadow-indigo-500/25",
    label: "text-indigo-700/80 dark:text-indigo-300/90",
    value: "text-indigo-950 dark:text-indigo-100"
  },
  sky: {
    bg: "bg-gradient-to-br from-sky-50 via-blue-50/60 to-white dark:from-sky-950/55 dark:via-blue-950/30 dark:to-[#161a30]",
    border: "border-sky-200/80 dark:border-sky-500/30",
    icon: "from-sky-500 to-blue-600 shadow-sky-500/25",
    label: "text-sky-700/80 dark:text-sky-300/90",
    value: "text-sky-950 dark:text-sky-100"
  },
  violet: {
    bg: "bg-gradient-to-br from-violet-50 via-purple-50/60 to-white dark:from-violet-950/55 dark:via-purple-950/30 dark:to-[#161a30]",
    border: "border-violet-200/80 dark:border-violet-500/30",
    icon: "from-violet-500 to-purple-600 shadow-violet-500/25",
    label: "text-violet-700/80 dark:text-violet-300/90",
    value: "text-violet-950 dark:text-violet-100"
  },
  emerald: {
    bg: "bg-gradient-to-br from-emerald-50 via-teal-50/60 to-white dark:from-emerald-950/55 dark:via-teal-950/30 dark:to-[#161a30]",
    border: "border-emerald-200/80 dark:border-emerald-500/30",
    icon: "from-emerald-500 to-teal-600 shadow-emerald-500/25",
    label: "text-emerald-700/80 dark:text-emerald-300/90",
    value: "text-emerald-950 dark:text-emerald-100"
  },
  amber: {
    bg: "bg-gradient-to-br from-amber-50 via-orange-50/60 to-white dark:from-amber-950/55 dark:via-orange-950/30 dark:to-[#161a30]",
    border: "border-amber-200/80 dark:border-amber-500/30",
    icon: "from-amber-500 to-orange-500 shadow-amber-500/25",
    label: "text-amber-700/90 dark:text-amber-300/90",
    value: "text-amber-950 dark:text-amber-100"
  },
  rose: {
    bg: "bg-gradient-to-br from-rose-50 via-pink-50/60 to-white dark:from-rose-950/55 dark:via-pink-950/30 dark:to-[#161a30]",
    border: "border-rose-200/80 dark:border-rose-500/30",
    icon: "from-rose-500 to-pink-600 shadow-rose-500/25",
    label: "text-rose-700/80 dark:text-rose-300/90",
    value: "text-rose-950 dark:text-rose-100"
  },
  cyan: {
    bg: "bg-gradient-to-br from-cyan-50 via-teal-50/50 to-white dark:from-cyan-950/55 dark:via-teal-950/30 dark:to-[#161a30]",
    border: "border-cyan-200/80 dark:border-cyan-500/30",
    icon: "from-cyan-500 to-sky-600 shadow-cyan-500/25",
    label: "text-cyan-700/80 dark:text-cyan-300/90",
    value: "text-cyan-950 dark:text-cyan-100"
  }
};

function HighlightInfoCard({ icon, label, value, sub, tone = "indigo", mono = false, action = null }) {
  const s = INFO_CARD_TONES[tone] || INFO_CARD_TONES.indigo;
  return (
    <div
      className={cn(
        "group relative overflow-hidden rounded-2xl border p-3.5 sm:p-4 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md print:shadow-none print:hover:translate-y-0",
        s.bg,
        s.border
      )}
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "w-9 h-9 rounded-xl bg-gradient-to-br text-white flex items-center justify-center shrink-0 shadow-sm [&>svg]:w-4 [&>svg]:h-4",
            s.icon
          )}
        >
          {icon}
        </div>
        <div className="min-w-0 flex-1">
          <p className={cn("text-[10.5px] font-bold uppercase tracking-wider truncate", s.label)}>
            {label}
          </p>
          <p
            className={cn(
              "text-sm sm:text-[15px] font-extrabold mt-0.5 truncate leading-snug",
              mono && "font-mono tabular-nums",
              s.value
            )}
            title={typeof value === "string" ? value : undefined}
          >
            {value || "—"}
          </p>
          {sub && (
            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5 truncate">
              {sub}
            </p>
          )}
          {action}
        </div>
      </div>
    </div>
  );
}

function DetailRow({ label, value, mono = false }) {
  return (
    <div className="flex items-start justify-between gap-4 py-2.5 border-b border-slate-200/70 dark:border-slate-700/50 last:border-b-0 text-xs">
      <span className="text-slate-500 dark:text-slate-400 font-medium shrink-0">{label}</span>
      <span
        className={cn(
          "text-slate-900 dark:text-slate-100 font-semibold text-right break-words",
          mono && "font-mono tabular-nums"
        )}
      >
        {value || "Not provided"}
      </span>
    </div>
  );
}

const StudentProfileView = ({
  student,
  school,
  currentRole = "school-admin",
  onBack,
  onEdit
}) => {
  const {
    getClassInchargeForStudent,
    getClassForStudent,
    getAssignmentsForClass,
    activeSchool,
    attendanceRecords,
    feeChallans,
    marksRecords,
    updateStudent,
    showToast
  } = useSchoolData();

  const resolvedSchool = school || activeSchool || {
    name: "SchoolPro",
    campusName: "Main Campus",
    board: "",
    logoUrl: "/logo/schoolpro-logo.svg",
    academicSession: `${new Date().getFullYear()}–${new Date().getFullYear() + 1}`
  };

  const incharge = getClassInchargeForStudent(student);
  const studentClass = getClassForStudent(student);
  const canEditStudent = currentRole === "school-admin" || currentRole === "principal";
  const fileInputRef = useRef(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [selectedMonth, setSelectedMonth] = useState("All");

  const resolvedCampus =
    student.campus ||
    (student.gender === "Female"
      ? "Girls Campus"
      : student.gender === "Male"
        ? "Boys Campus"
        : resolvedSchool.campusName || "Main Campus");

  const admissionNumber = student.admissionNo || student.admissionNumber || student.rollNo || student.id || "—";
  const guardianName = student.fatherName || student.guardianName || "Not provided";
  const academicSession = student.academicSession || resolvedSchool.academicSession || `${new Date().getFullYear()}–${new Date().getFullYear() + 1}`;
  const statusLabel = student.status || "Active";
  const isActiveStatus = statusLabel.toLowerCase() === "active";

  const liveMarks = useMemo(
    () =>
      (marksRecords || []).filter(
        (m) => m.schoolId === student.schoolId && (m.studentId === student.id || m.rollNo === student.rollNo)
      ),
    [marksRecords, student.id, student.schoolId, student.rollNo]
  );

  const studentAttendance = useMemo(
    () =>
      (attendanceRecords || []).filter(
        (a) =>
          a.schoolId === student.schoolId &&
          (a.studentId === student.id ||
            (a.rollNo && student.rollNo && a.rollNo === student.rollNo && (a.class || "").toLowerCase() === (student.class || "").toLowerCase()))
      ),
    [attendanceRecords, student.id, student.schoolId, student.rollNo, student.class]
  );

  const attendanceMonths = useMemo(() => {
    const months = new Set();
    studentAttendance.forEach((a) => {
      if (a.date && a.date.length >= 7) months.add(a.date.slice(0, 7));
    });
    return Array.from(months).sort().reverse();
  }, [studentAttendance]);

  const filteredAttendance = useMemo(() => {
    if (selectedMonth === "All") return studentAttendance;
    return studentAttendance.filter((a) => a.date?.startsWith(selectedMonth));
  }, [studentAttendance, selectedMonth]);

  const attendanceCounts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    let leave = 0;
    studentAttendance.forEach((a) => {
      if (a.status === "present") present += 1;
      else if (a.status === "absent") absent += 1;
      else if (a.status === "late") late += 1;
      else if (a.status === "leave") leave += 1;
    });
    const total = studentAttendance.length;
    const rate = total > 0 ? Math.round(((present + late) / total) * 100) : null;
    return { total, present, absent, late, leave, rate };
  }, [studentAttendance]);

  const studentChallans = useMemo(
    () =>
      (feeChallans || []).filter(
        (f) =>
          f.studentId === student.id ||
          (f.rollNo && student.rollNo && f.rollNo === student.rollNo && (f.studentName || "").toLowerCase() === (student.name || "").toLowerCase())
      ),
    [feeChallans, student.id, student.rollNo, student.name]
  );

  const feeSummary = useMemo(() => {
    const paid = studentChallans.filter((c) => c.status === "paid").reduce((s, c) => s + (Number(c.amount) || 0), 0);
    const pending = studentChallans.filter((c) => c.status !== "paid").reduce((s, c) => s + (Number(c.amount) || 0), 0);
    return { paid, pending, total: paid + pending };
  }, [studentChallans]);

  const subjectsWithTeachers = useMemo(() => {
    const assignments = studentClass ? getAssignmentsForClass(studentClass.id) : [];
    if (assignments.length > 0) {
      return assignments.map((a) => ({
        subject: a.subjectName,
        teacher: a.teacherName || "Assigned Faculty",
        periods: a.weeklyPeriods || null
      }));
    }
    if (studentClass?.subjects && studentClass.subjects.length > 0) {
      return studentClass.subjects.map((sub) => ({
        subject: sub,
        teacher: studentClass.classInchargeName || "Class Faculty",
        periods: null
      }));
    }
    return [];
  }, [studentClass, getAssignmentsForClass]);

  const examSummary = useMemo(() => {
    if (liveMarks.length === 0) return null;
    const tot = liveMarks.reduce((acc, m) => acc + (Number(m.totalMarks) || 0), 0);
    const obt = liveMarks.reduce((acc, m) => acc + (m.isAbsent ? 0 : Number(m.obtainedMarks) || 0), 0);
    const pct = tot > 0 ? Math.round((obt / tot) * 1000) / 10 : 0;
    const grade = pct >= 85 ? "A+" : pct >= 75 ? "A" : pct >= 65 ? "B" : pct >= 55 ? "C" : pct >= 40 ? "D" : "F";
    return { total: tot, obtained: obt, percentage: pct, grade, count: liveMarks.length };
  }, [liveMarks]);

  const achievements = useMemo(() => {
    const items = [];
    if (attendanceCounts.rate !== null && attendanceCounts.rate >= 90) {
      items.push({ label: `${attendanceCounts.rate}% Attendance Honor`, tone: "emerald" });
    }
    if (examSummary && examSummary.percentage >= 80) {
      items.push({ label: `Academic Distinction (${examSummary.grade})`, tone: "amber" });
    }
    if (student.scholarship || student.meritStatus) {
      items.push({ label: student.scholarship || student.meritStatus, tone: "violet" });
    }
    if (Array.isArray(student.achievements)) {
      student.achievements.filter(Boolean).forEach((ach) => items.push({ label: String(ach), tone: "sky" }));
    }
    return items;
  }, [attendanceCounts.rate, examSummary, student]);

  const handlePhotoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingPhoto(true);
    const compressed = await processAndCompressPhoto(file);
    setIsUploadingPhoto(false);
    if (!compressed.success || !compressed.dataUrl) {
      showToast({
        type: "error",
        message: "Photo upload failed",
        description: compressed.error || "Please pick a valid JPG or PNG image."
      });
      return;
    }
    const res = updateStudent(student.id, { photoUrl: compressed.dataUrl });
    if (res?.success !== false) {
      showToast({
        type: "success",
        message: "Student photo updated",
        description: `Compressed to ${compressed.sizeKb} KB and saved to profile.`
      });
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const tabs = [
    { id: "overview", label: "Overview", icon: <User className="w-3.5 h-3.5" /> },
    { id: "academics", label: `Subjects (${subjectsWithTeachers.length})`, icon: <BookOpen className="w-3.5 h-3.5" /> },
    { id: "attendance", label: `Attendance (${attendanceCounts.total})`, icon: <CalendarCheck2 className="w-3.5 h-3.5" /> },
    { id: "exams", label: `Results (${liveMarks.length})`, icon: <Award className="w-3.5 h-3.5" /> },
    { id: "fees", label: `Fees (${studentChallans.length})`, icon: <CreditCard className="w-3.5 h-3.5" /> }
  ];

  const primaryPhone = student.guardianPhone || student.contact || student.phone || "";
  const waHref = toWhatsAppHref(primaryPhone);

  return (
    <div className="space-y-5 sp-page-enter">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white/85 dark:bg-[#141729]/90 border border-indigo-100 dark:border-[#262C47] shadow-xs no-print">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-indigo-700 dark:hover:text-indigo-300 transition cursor-pointer whitespace-nowrap"
        >
          <span className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-300 flex items-center justify-center">
            <ArrowLeft className="w-4 h-4" />
          </span>
          <span>Back to Students Directory</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            icon={<Printer className="w-3.5 h-3.5" />}
            onClick={() => window.print()}
          >
            Print Certificate
          </Button>
          <Button
            size="sm"
            variant="primary"
            icon={<Download className="w-3.5 h-3.5" />}
            onClick={() => setIsPdfModalOpen(true)}
          >
            Download PDF
          </Button>
          {canEditStudent && (
            <Button
              size="sm"
              variant="secondary"
              icon={<Edit className="w-3.5 h-3.5" />}
              onClick={() => onEdit(student)}
            >
              Edit Profile
            </Button>
          )}
        </div>
      </div>

      {/* PREMIUM CERTIFICATE-STYLE PORTFOLIO SHELL */}
      <div
        className="certificate-shell relative rounded-3xl p-[3px] bg-gradient-to-br from-amber-300 via-indigo-400 to-teal-400 dark:from-amber-500/70 dark:via-indigo-500/80 dark:to-teal-500/70 shadow-xl shadow-indigo-950/10 dark:shadow-black/40 printable-card"
        style={{ WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" }}
      >
        <div className="relative overflow-hidden rounded-[21px] bg-gradient-to-b from-[#FAFBFD] via-[#F4F7FE] to-[#EEF3FC] dark:from-[#121629] dark:via-[#14182E] dark:to-[#101425] border border-white/80 dark:border-indigo-500/20">
          {/* Decorative Certificate Corner Ornaments */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute top-2.5 left-2.5 w-10 h-10 text-amber-200/70 z-20"
            viewBox="0 0 40 40"
            fill="none"
          >
            <path d="M2 38V8C2 4.686 4.686 2 8 2H38" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M8 26V12C8 9.79 9.79 8 12 8H26" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
          </svg>
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute top-2.5 right-2.5 w-10 h-10 text-amber-200/70 z-20 rotate-90"
            viewBox="0 0 40 40"
            fill="none"
          >
            <path d="M2 38V8C2 4.686 4.686 2 8 2H38" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
            <path d="M8 26V12C8 9.79 9.79 8 12 8H26" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" opacity="0.7" />
          </svg>

          {/* COLORFUL GRADIENT CERTIFICATE HEADER */}
          <div
            className="relative overflow-hidden px-5 sm:px-8 pt-6 pb-8 text-white bg-gradient-to-br from-[#1A2151] via-[#3730A3] to-[#0D9488]"
            style={{ WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" }}
          >
            {/* Subtle geometric rosette / dot pattern overlay */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 20% 20%, rgba(251,191,36,0.45) 0, transparent 42%), radial-gradient(circle at 85% 15%, rgba(56,189,248,0.45) 0, transparent 40%), radial-gradient(rgba(255,255,255,0.28) 1px, transparent 1px)",
                backgroundSize: "100% 100%, 100% 100%, 22px 22px"
              }}
            />

            {/* Top Institutional Letterhead Row */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pb-5 mb-6 border-b border-white/20">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-md border border-amber-200/50 p-1.5 flex items-center justify-center shrink-0 shadow-lg">
                  <img
                    src={resolvedSchool.logoUrl || "/logo/schoolpro-logo.svg"}
                    alt={resolvedSchool.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-sm sm:text-base font-extrabold tracking-tight text-white truncate">
                    {resolvedSchool.name}
                  </p>
                  <p className="text-[11px] text-indigo-100/90 truncate">
                    {[resolvedCampus, resolvedSchool.board].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 text-right">
                <div className="px-3 py-1.5 rounded-xl bg-amber-400/20 border border-amber-200/50 backdrop-blur-sm">
                  <p className="text-[10px] font-bold uppercase tracking-widest text-amber-100 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-amber-300" />
                    Official Student Portfolio
                  </p>
                  <p className="text-[11px] font-mono text-white/95 tabular-nums">
                    Session {academicSession}
                  </p>
                </div>
              </div>
            </div>

            {/* Hero Portrait + Name + Badges Row */}
            <div className="relative z-10 flex flex-col md:flex-row items-center md:items-end justify-between gap-6">
              <div className="flex flex-col sm:flex-row items-center gap-5 sm:gap-6 text-center sm:text-left min-w-0">
                {/* Circular Framed Student Portrait */}
                <div className="relative shrink-0">
                  <div className="p-1.5 rounded-full bg-gradient-to-tr from-amber-300 via-white to-cyan-200 shadow-2xl shadow-black/30">
                    <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full overflow-hidden bg-gradient-to-br from-indigo-900 via-indigo-700 to-teal-700 border-2 border-white/90 flex items-center justify-center">
                      {student.photoUrl ? (
                        <img
                          src={student.photoUrl}
                          alt={student.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white font-['Playfair_Display',serif]">
                          {getInitials(student.name)}
                        </span>
                      )}
                    </div>
                  </div>
                  {canEditStudent && (
                    <>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        onChange={handlePhotoUpload}
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploadingPhoto}
                        title="Upload student photograph"
                        className="no-print absolute bottom-1 right-1 w-9 h-9 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 border-2 border-white shadow-lg flex items-center justify-center transition hover:scale-105 cursor-pointer disabled:opacity-60"
                      >
                        {isUploadingPhoto ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Camera className="w-4 h-4" />
                        )}
                      </button>
                    </>
                  )}
                </div>

                {/* Student Name & Badges */}
                <div className="min-w-0 space-y-2.5">
                  <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-amber-200">
                    Certificate of Enrollment &amp; Academic Record
                  </p>
                  <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-white font-['Playfair_Display',serif] leading-tight text-balance">
                    {student.name}
                  </h1>
                  <p className="text-xs sm:text-sm text-indigo-100/90 font-medium">
                    S/O · D/O <span className="text-white font-bold">{guardianName}</span>
                    {student.gender ? ` · ${student.gender}` : ""}
                    {student.bloodGroup ? ` · Blood Group ${student.bloodGroup}` : ""}
                  </p>

                  {/* Attractive Requested Badges (Class, Section, Active Status, Achievements) */}
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                    {student.class && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-white/18 border border-white/35 text-white backdrop-blur-sm">
                        <GraduationCap className="w-3.5 h-3.5 text-amber-300" />
                        {student.class}
                      </span>
                    )}
                    {student.section && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-sky-400/25 border border-sky-200/45 text-white backdrop-blur-sm">
                        {student.section.startsWith("Section") ? student.section : `Section ${student.section}`}
                      </span>
                    )}
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border backdrop-blur-sm",
                        isActiveStatus
                          ? "bg-emerald-400/25 border-emerald-200/60 text-emerald-50"
                          : "bg-amber-400/25 border-amber-200/60 text-amber-50"
                      )}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {statusLabel}
                    </span>
                    {achievements.map((ach, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-400/30 border border-amber-200/70 text-amber-50 backdrop-blur-sm"
                      >
                        <Star className="w-3.5 h-3.5 text-amber-200 fill-amber-200" />
                        {ach.label}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              {/* Right Quick Metric Strip */}
              <div className="grid grid-cols-3 gap-2.5 w-full md:w-auto shrink-0">
                <div className="px-3.5 py-2.5 rounded-2xl bg-white/12 border border-white/25 backdrop-blur-md text-center">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-100/80">Attendance</p>
                  <p className="text-lg font-extrabold font-mono tabular-nums text-white mt-0.5">
                    {attendanceCounts.rate !== null ? `${attendanceCounts.rate}%` : "—"}
                  </p>
                </div>
                <div className="px-3.5 py-2.5 rounded-2xl bg-white/12 border border-white/25 backdrop-blur-md text-center">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-100/80">Exam Avg</p>
                  <p className="text-lg font-extrabold font-mono tabular-nums text-amber-200 mt-0.5">
                    {examSummary ? `${examSummary.percentage}%` : "—"}
                  </p>
                </div>
                <div className="px-3.5 py-2.5 rounded-2xl bg-white/12 border border-white/25 backdrop-blur-md text-center">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-100/80">Subjects</p>
                  <p className="text-lg font-extrabold font-mono tabular-nums text-cyan-200 mt-0.5">
                    {subjectsWithTeachers.length}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 8 COLORFUL HIGHLIGHT INFORMATION CARDS */}
          <div className="p-4 sm:p-6 lg:p-8 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <HighlightInfoCard
                tone="indigo"
                icon={<IdCard />}
                label="Student ID / Admission No"
                value={admissionNumber}
                sub={student.bFormNo ? `B-Form: ${student.bFormNo}` : "Official Registry ID"}
                mono
              />
              <HighlightInfoCard
                tone="sky"
                icon={<GraduationCap />}
                label="Class & Section"
                value={[student.class, student.section].filter(Boolean).join(" — ") || "Unassigned"}
                sub={incharge ? `Incharge: ${incharge.name}` : resolvedCampus}
              />
              <HighlightInfoCard
                tone="violet"
                icon={<Hash />}
                label="Roll Number"
                value={student.rollNo || "Not assigned"}
                sub={student.group || student.stream || "Standard Track"}
                mono
              />
              <HighlightInfoCard
                tone="emerald"
                icon={<Users />}
                label="Father / Guardian Name"
                value={guardianName}
                sub={student.guardianRelation || student.fatherOccupation || "Primary Guardian"}
              />
              <HighlightInfoCard
                tone="amber"
                icon={<Calendar />}
                label="Academic Session"
                value={academicSession}
                sub={resolvedSchool.board || "Institutional Curriculum"}
                mono
              />
              <HighlightInfoCard
                tone="rose"
                icon={<FileCheck />}
                label="Date of Admission"
                value={formatDateLabel(student.admissionDate)}
                sub={student.previousSchool ? `From: ${student.previousSchool}` : "Verified Enrollment"}
                mono
              />
              <HighlightInfoCard
                tone="cyan"
                icon={<Phone />}
                label="Contact Information"
                value={primaryPhone || "Not provided"}
                sub={student.email || student.guardianEmail || "No email added"}
                mono
                action={
                  primaryPhone ? (
                    <div className="flex items-center gap-2 mt-1.5 no-print">
                      <a
                        href={`tel:${primaryPhone}`}
                        className="inline-flex items-center gap-1 text-[10.5px] font-bold text-cyan-700 dark:text-cyan-300 hover:underline"
                      >
                        <Phone className="w-3 h-3" /> Call
                      </a>
                      {waHref && (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[10.5px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline"
                        >
                          <MessageCircle className="w-3 h-3" /> WhatsApp
                        </a>
                      )}
                    </div>
                  ) : null
                }
              />
              <HighlightInfoCard
                tone={isActiveStatus ? "emerald" : "amber"}
                icon={<UserCheck />}
                label="Student Status"
                value={statusLabel}
                sub={feeSummary.pending > 0 ? `Fee Due: Rs. ${feeSummary.pending.toLocaleString()}` : "Records in Good Standing"}
              />
            </div>

            {/* Interactive Section Tabs (Hidden in Print) */}
            <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-indigo-50/90 dark:bg-[#1A1F38] border border-indigo-100 dark:border-[#2A3154] overflow-x-auto no-print">
              {tabs.map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer",
                      isActive
                        ? "bg-gradient-to-r from-indigo-600 to-blue-600 text-white shadow-sm shadow-indigo-500/25"
                        : "text-slate-600 dark:text-slate-300 hover:bg-white/70 dark:hover:bg-[#232A48] hover:text-indigo-700 dark:hover:text-white"
                    )}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* TAB 1: OVERVIEW (Always printed too) */}
            <div className={cn("grid grid-cols-1 lg:grid-cols-2 gap-5", activeTab !== "overview" && "hidden print:grid")}>
              {/* Personal & Identity Section */}
              <div className="rounded-2xl bg-white/90 dark:bg-[#171B30] border border-indigo-100 dark:border-[#262C47] overflow-hidden shadow-xs">
                <div className="px-5 py-3.5 bg-gradient-to-r from-indigo-50 via-blue-50/60 to-transparent dark:from-indigo-950/60 dark:via-blue-950/30 dark:to-transparent border-b border-indigo-100 dark:border-[#262C47] flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-blue-600 text-white flex items-center justify-center">
                    <User className="w-3.5 h-3.5" />
                  </span>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">Personal &amp; Identity Details</h2>
                </div>
                <div className="px-5 py-3">
                  <DetailRow label="Full Name" value={student.name} />
                  <DetailRow label="Date of Birth" value={formatDateLabel(student.dob || student.dateOfBirth)} mono />
                  <DetailRow label="Gender" value={student.gender} />
                  <DetailRow label="B-Form / CNIC" value={student.bFormNo || student.cnic} mono />
                  <DetailRow label="Blood Group" value={student.bloodGroup} />
                  <DetailRow label="Religion / Nationality" value={[student.religion, student.nationality].filter(Boolean).join(" · ")} />
                  <DetailRow label="Medical / Allergy Notes" value={student.medicalNotes || "None recorded"} />
                </div>
              </div>

              {/* Guardian & Contact Section */}
              <div className="rounded-2xl bg-white/90 dark:bg-[#171B30] border border-emerald-100 dark:border-[#262C47] overflow-hidden shadow-xs">
                <div className="px-5 py-3.5 bg-gradient-to-r from-emerald-50 via-teal-50/60 to-transparent dark:from-emerald-950/60 dark:via-teal-950/30 dark:to-transparent border-b border-emerald-100 dark:border-[#262C47] flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center">
                    <Home className="w-3.5 h-3.5" />
                  </span>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">Guardian &amp; Residential Information</h2>
                </div>
                <div className="px-5 py-3">
                  <DetailRow label="Father / Guardian" value={guardianName} />
                  <DetailRow label="Guardian CNIC" value={student.guardianCnic || student.fatherCnic} mono />
                  <DetailRow label="Occupation" value={student.fatherOccupation || student.guardianOccupation} />
                  <DetailRow label="Primary Phone" value={primaryPhone} mono />
                  <DetailRow label="Secondary / Emergency" value={student.emergencyContact || student.secondaryPhone} mono />
                  <DetailRow label="Email Address" value={student.email || student.guardianEmail} />
                  <DetailRow label="Residential Address" value={student.address} />
                </div>
              </div>

              {/* Academic Profile Summary */}
              <div className="rounded-2xl bg-white/90 dark:bg-[#171B30] border border-violet-100 dark:border-[#262C47] overflow-hidden shadow-xs">
                <div className="px-5 py-3.5 bg-gradient-to-r from-violet-50 via-purple-50/60 to-transparent dark:from-violet-950/60 dark:via-purple-950/30 dark:to-transparent border-b border-violet-100 dark:border-[#262C47] flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-purple-600 text-white flex items-center justify-center">
                    <GraduationCap className="w-3.5 h-3.5" />
                  </span>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">Academic Summary</h2>
                </div>
                <div className="px-5 py-3">
                  <DetailRow label="Campus" value={resolvedCampus} />
                  <DetailRow label="Class & Section" value={[student.class, student.section].filter(Boolean).join(" — ")} />
                  <DetailRow label="Class Incharge" value={incharge?.name || studentClass?.classInchargeName || "Not assigned"} />
                  <DetailRow label="Academic Group" value={student.group || student.stream || "General"} />
                  <DetailRow label="Previous School" value={student.previousSchool} />
                  <DetailRow
                    label="Latest Exam Performance"
                    value={examSummary ? `${examSummary.obtained}/${examSummary.total} (${examSummary.percentage}% · Grade ${examSummary.grade})` : "No exam results published yet"}
                    mono={Boolean(examSummary)}
                  />
                </div>
              </div>

              {/* Attendance & Fee Snapshot */}
              <div className="rounded-2xl bg-white/90 dark:bg-[#171B30] border border-amber-100 dark:border-[#262C47] overflow-hidden shadow-xs">
                <div className="px-5 py-3.5 bg-gradient-to-r from-amber-50 via-orange-50/60 to-transparent dark:from-amber-950/60 dark:via-orange-950/30 dark:to-transparent border-b border-amber-100 dark:border-[#262C47] flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-amber-500 to-orange-500 text-white flex items-center justify-center">
                    <CalendarCheck2 className="w-3.5 h-3.5" />
                  </span>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">Attendance &amp; Fee Standing</h2>
                </div>
                <div className="p-5 space-y-4">
                  <div className="grid grid-cols-4 gap-2.5 text-center">
                    <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/70 dark:border-emerald-500/30">
                      <p className="text-lg font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">{attendanceCounts.present}</p>
                      <p className="text-[10px] font-bold uppercase text-emerald-700/80 dark:text-emerald-300/80">Present</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200/70 dark:border-rose-500/30">
                      <p className="text-lg font-extrabold font-mono tabular-nums text-rose-700 dark:text-rose-300">{attendanceCounts.absent}</p>
                      <p className="text-[10px] font-bold uppercase text-rose-700/80 dark:text-rose-300/80">Absent</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-500/30">
                      <p className="text-lg font-extrabold font-mono tabular-nums text-amber-700 dark:text-amber-300">{attendanceCounts.late}</p>
                      <p className="text-[10px] font-bold uppercase text-amber-700/80 dark:text-amber-300/80">Late</p>
                    </div>
                    <div className="p-2.5 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200/70 dark:border-sky-500/30">
                      <p className="text-lg font-extrabold font-mono tabular-nums text-sky-700 dark:text-sky-300">{attendanceCounts.leave}</p>
                      <p className="text-[10px] font-bold uppercase text-sky-700/80 dark:text-sky-300/80">Leave</p>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="text-slate-500 dark:text-slate-400 font-medium">Attendance Rate</span>
                      <span className="font-mono tabular-nums font-bold text-slate-900 dark:text-white">
                        {attendanceCounts.rate !== null ? `${attendanceCounts.rate}% (${attendanceCounts.total} days)` : "No attendance recorded"}
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 transition-all duration-300"
                        style={{ width: `${attendanceCounts.rate ?? 0}%` }}
                      />
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-200/70 dark:border-slate-700/50 flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400">
                      Total Paid: <strong className="font-mono tabular-nums text-emerald-700 dark:text-emerald-300">Rs. {feeSummary.paid.toLocaleString()}</strong>
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                      Pending: <strong className="font-mono tabular-nums text-rose-700 dark:text-rose-300">Rs. {feeSummary.pending.toLocaleString()}</strong>
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* TAB 2: ACADEMIC SUBJECTS */}
            {activeTab === "academics" && (
              <div className="rounded-2xl bg-white/90 dark:bg-[#171B30] border border-indigo-100 dark:border-[#262C47] p-5 no-print">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  Enrolled Subjects &amp; Assigned Faculty
                </h2>
                {subjectsWithTeachers.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                    No subjects have been assigned to this student&apos;s class yet.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {subjectsWithTeachers.map((item, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-xl bg-gradient-to-br from-indigo-50/70 to-white dark:from-indigo-950/40 dark:to-[#1B2036] border border-indigo-100 dark:border-indigo-500/25 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{item.subject}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">{item.teacher}</p>
                        </div>
                        {item.periods && (
                          <span className="text-[10.5px] font-mono tabular-nums font-bold px-2 py-1 rounded-lg bg-indigo-100/80 dark:bg-indigo-500/20 text-indigo-700 dark:text-indigo-300 shrink-0">
                            {item.periods}p/wk
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: ATTENDANCE */}
            {activeTab === "attendance" && (
              <div className="rounded-2xl bg-white/90 dark:bg-[#171B30] border border-emerald-100 dark:border-[#262C47] overflow-hidden no-print">
                <div className="px-5 py-3.5 border-b border-slate-200/70 dark:border-[#262C47] flex flex-wrap items-center justify-between gap-3 bg-emerald-50/50 dark:bg-emerald-950/20">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <CalendarCheck2 className="w-4 h-4 text-emerald-600" />
                    Attendance Log
                  </h2>
                  {attendanceMonths.length > 0 && (
                    <select
                      value={selectedMonth}
                      onChange={(e) => setSelectedMonth(e.target.value)}
                      className="text-xs font-semibold px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#2A3154] bg-white dark:bg-[#141729] text-slate-800 dark:text-slate-100"
                    >
                      <option value="All">All Months</option>
                      {attendanceMonths.map((m) => (
                        <option key={m} value={m}>{m}</option>
                      ))}
                    </select>
                  )}
                </div>
                {filteredAttendance.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                    No attendance records available for this student yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs sp-data-table">
                      <thead>
                        <tr>
                          <th className="text-left px-5 py-2.5 font-semibold">Date</th>
                          <th className="text-left px-5 py-2.5 font-semibold">Class</th>
                          <th className="text-left px-5 py-2.5 font-semibold">Status</th>
                          <th className="text-left px-5 py-2.5 font-semibold">Remarks</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredAttendance.map((rec, idx) => (
                          <tr key={rec.id || idx}>
                            <td className="px-5 py-2.5 font-mono tabular-nums">{rec.date}</td>
                            <td className="px-5 py-2.5">{rec.class || student.class}</td>
                            <td className="px-5 py-2.5 font-bold capitalize">
                              <span
                                className={cn(
                                  "px-2 py-0.5 rounded-md text-[11px]",
                                  rec.status === "present"
                                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                                    : rec.status === "absent"
                                      ? "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                                      : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                )}
                              >
                                {rec.status}
                              </span>
                            </td>
                            <td className="px-5 py-2.5 text-slate-500 dark:text-slate-400">{rec.remarks || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: EXAM RESULTS */}
            {activeTab === "exams" && (
              <div className="rounded-2xl bg-white/90 dark:bg-[#171B30] border border-violet-100 dark:border-[#262C47] overflow-hidden no-print">
                <div className="px-5 py-3.5 border-b border-slate-200/70 dark:border-[#262C47] bg-violet-50/50 dark:bg-violet-950/20">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Award className="w-4 h-4 text-violet-600" />
                    Published Examination Marks
                  </h2>
                </div>
                {liveMarks.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                    No examination results published for this student yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs sp-data-table">
                      <thead>
                        <tr>
                          <th className="text-left px-5 py-2.5 font-semibold">Subject</th>
                          <th className="text-right px-5 py-2.5 font-semibold">Total</th>
                          <th className="text-right px-5 py-2.5 font-semibold">Obtained</th>
                          <th className="text-right px-5 py-2.5 font-semibold">%</th>
                          <th className="text-center px-5 py-2.5 font-semibold">Grade</th>
                          <th className="text-left px-5 py-2.5 font-semibold">Remarks</th>
                        </tr>
                      </thead>
                      <tbody>
                        {liveMarks.map((m, idx) => (
                          <tr key={m.id || idx}>
                            <td className="px-5 py-2.5 font-semibold">{m.subjectName}</td>
                            <td className="px-5 py-2.5 text-right font-mono tabular-nums">{m.totalMarks}</td>
                            <td className="px-5 py-2.5 text-right font-mono tabular-nums">{m.isAbsent ? "AB" : m.obtainedMarks}</td>
                            <td className="px-5 py-2.5 text-right font-mono tabular-nums">{m.percentage ?? "—"}%</td>
                            <td className="px-5 py-2.5 text-center font-bold text-indigo-700 dark:text-indigo-300">{m.grade || "—"}</td>
                            <td className="px-5 py-2.5 text-slate-500 dark:text-slate-400">{m.remarks || "—"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB 5: FEES & LEDGER */}
            {activeTab === "fees" && (
              <div className="rounded-2xl bg-white/90 dark:bg-[#171B30] border border-amber-100 dark:border-[#262C47] overflow-hidden no-print">
                <div className="px-5 py-3.5 border-b border-slate-200/70 dark:border-[#262C47] bg-amber-50/50 dark:bg-amber-950/20 flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-amber-600" />
                    Fee Challans &amp; Payment History
                  </h2>
                  <div className="text-xs font-mono tabular-nums text-slate-600 dark:text-slate-300">
                    Paid: <strong className="text-emerald-700 dark:text-emerald-300">Rs. {feeSummary.paid.toLocaleString()}</strong> · Due:{" "}
                    <strong className="text-rose-700 dark:text-rose-300">Rs. {feeSummary.pending.toLocaleString()}</strong>
                  </div>
                </div>
                {studentChallans.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                    No payment records found for this student.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs sp-data-table">
                      <thead>
                        <tr>
                          <th className="text-left px-5 py-2.5 font-semibold">Challan #</th>
                          <th className="text-left px-5 py-2.5 font-semibold">Month / Title</th>
                          <th className="text-right px-5 py-2.5 font-semibold">Amount</th>
                          <th className="text-left px-5 py-2.5 font-semibold">Due Date</th>
                          <th className="text-left px-5 py-2.5 font-semibold">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {studentChallans.map((c, idx) => (
                          <tr key={c.id || idx}>
                            <td className="px-5 py-2.5 font-mono tabular-nums">{c.challanNo || c.id}</td>
                            <td className="px-5 py-2.5">{c.month || c.title || "Monthly Fee"}</td>
                            <td className="px-5 py-2.5 text-right font-mono tabular-nums font-bold">
                              Rs. {(Number(c.amount) || 0).toLocaleString()}
                            </td>
                            <td className="px-5 py-2.5 font-mono tabular-nums">{c.dueDate || "—"}</td>
                            <td className="px-5 py-2.5 capitalize font-bold">
                              <span
                                className={cn(
                                  "px-2 py-0.5 rounded-md text-[11px]",
                                  c.status === "paid"
                                    ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300"
                                    : c.status === "overdue"
                                      ? "bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300"
                                      : "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300"
                                )}
                              >
                                {c.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Official Certificate Footer & Signature Strip */}
            <div className="pt-6 mt-4 border-t border-dashed border-indigo-200 dark:border-indigo-500/30 flex flex-col sm:flex-row items-center justify-between gap-6">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5 text-center sm:text-left">
                <p className="font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center sm:justify-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-indigo-500" />
                  {resolvedSchool.name} {resolvedSchool.address ? `· ${resolvedSchool.address}` : ""}
                </p>
                <p className="font-mono tabular-nums">
                  Issued: {formatDateLabel(new Date().toISOString())} · Registry ID: {admissionNumber}
                </p>
              </div>
              <div className="grid grid-cols-3 gap-6 sm:gap-8 text-center text-[10.5px] text-slate-600 dark:text-slate-400 pt-4 sm:pt-0">
                <div>
                  <div className="w-24 sm:w-28 border-b border-slate-400 dark:border-slate-500 mx-auto mb-1" />
                  <span className="font-semibold">Class Incharge</span>
                </div>
                <div>
                  <div className="w-24 sm:w-28 border-b border-slate-400 dark:border-slate-500 mx-auto mb-1" />
                  <span className="font-semibold">Registrar</span>
                </div>
                <div>
                  <div className="w-24 sm:w-28 border-b border-slate-400 dark:border-slate-500 mx-auto mb-1" />
                  <span className="font-semibold">Principal</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Download Certificate PDF Modal */}
      {isPdfModalOpen && (
        <StudentProfilePdfModal
          isOpen={isPdfModalOpen}
          onClose={() => setIsPdfModalOpen(false)}
          student={student}
          school={resolvedSchool}
        />
      )}
    </div>
  );
};

export { StudentProfileView };
