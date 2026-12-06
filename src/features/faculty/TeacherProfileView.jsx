'use client';

import { useState, useMemo, useRef } from "react";
import {
  ArrowLeft,
  Award,
  BookOpen,
  Briefcase,
  Building2,
  Calendar,
  CalendarCheck2,
  Camera,
  CheckCircle2,
  Download,
  Edit,
  FileText,
  GraduationCap,
  IdCard,
  Layers,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Plus,
  Power,
  Printer,
  ShieldCheck,
  Trash2,
  UserCheck
} from "lucide-react";
import { Button } from "../../components/ui/Button";
import { useSchoolData } from "../../context/SchoolDataContext";
import { processAndCompressPhoto } from "../../lib/imageCompressor";
import { cn } from "../../lib/utils";

const getInitials = (name = "") => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "TR";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const formatDateLabel = (value) => {
  if (!value) return "Not specified";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

const computeTenure = (joiningDate) => {
  if (!joiningDate) return "Faculty Member";
  const start = new Date(joiningDate);
  if (Number.isNaN(start.getTime())) return "Faculty Member";
  const months = Math.max(
    0,
    (new Date().getFullYear() - start.getFullYear()) * 12 + (new Date().getMonth() - start.getMonth())
  );
  if (months < 1) return "Joined this month";
  if (months < 12) return `${months} mo tenure`;
  const yrs = Math.floor(months / 12);
  const rem = months % 12;
  return rem > 0 ? `${yrs} yr ${rem} mo tenure` : `${yrs} yr tenure`;
};

const toWhatsAppHref = (phone) => {
  const digits = String(phone || "").replace(/\D/g, "");
  if (!digits) return "";
  const normalized = digits.startsWith("0") ? `92${digits.slice(1)}` : digits;
  return `https://wa.me/${normalized}`;
};

const STAFF_CARD_TONES = {
  teal: {
    bg: "bg-gradient-to-br from-teal-50 via-emerald-50/60 to-white dark:from-teal-950/55 dark:via-emerald-950/30 dark:to-[#161a30]",
    border: "border-teal-200/80 dark:border-teal-500/30",
    icon: "from-teal-500 to-emerald-600 shadow-teal-500/25",
    label: "text-teal-700/90 dark:text-teal-300",
    value: "text-teal-950 dark:text-teal-100"
  },
  indigo: {
    bg: "bg-gradient-to-br from-indigo-50 via-slate-50 to-white dark:from-indigo-950/55 dark:via-slate-900/40 dark:to-[#161a30]",
    border: "border-indigo-200/80 dark:border-indigo-500/30",
    icon: "from-indigo-500 to-blue-600 shadow-indigo-500/25",
    label: "text-indigo-700/90 dark:text-indigo-300",
    value: "text-indigo-950 dark:text-indigo-100"
  },
  emerald: {
    bg: "bg-gradient-to-br from-emerald-50 via-green-50/60 to-white dark:from-emerald-950/55 dark:via-green-950/30 dark:to-[#161a30]",
    border: "border-emerald-200/80 dark:border-emerald-500/30",
    icon: "from-emerald-500 to-green-600 shadow-emerald-500/25",
    label: "text-emerald-700/90 dark:text-emerald-300",
    value: "text-emerald-950 dark:text-emerald-100"
  },
  violet: {
    bg: "bg-gradient-to-br from-violet-50 via-purple-50/60 to-white dark:from-violet-950/55 dark:via-purple-950/30 dark:to-[#161a30]",
    border: "border-violet-200/80 dark:border-violet-500/30",
    icon: "from-violet-500 to-purple-600 shadow-violet-500/25",
    label: "text-violet-700/90 dark:text-violet-300",
    value: "text-violet-950 dark:text-violet-100"
  },
  amber: {
    bg: "bg-gradient-to-br from-amber-50 via-orange-50/60 to-white dark:from-amber-950/55 dark:via-orange-950/30 dark:to-[#161a30]",
    border: "border-amber-200/80 dark:border-amber-500/30",
    icon: "from-amber-500 to-orange-500 shadow-amber-500/25",
    label: "text-amber-700/90 dark:text-amber-300",
    value: "text-amber-950 dark:text-amber-100"
  },
  cyan: {
    bg: "bg-gradient-to-br from-cyan-50 via-sky-50/60 to-white dark:from-cyan-950/55 dark:via-sky-950/30 dark:to-[#161a30]",
    border: "border-cyan-200/80 dark:border-cyan-500/30",
    icon: "from-cyan-500 to-sky-600 shadow-cyan-500/25",
    label: "text-cyan-700/90 dark:text-cyan-300",
    value: "text-cyan-950 dark:text-cyan-100"
  },
  sky: {
    bg: "bg-gradient-to-br from-sky-50 via-blue-50/60 to-white dark:from-sky-950/55 dark:via-blue-950/30 dark:to-[#161a30]",
    border: "border-sky-200/80 dark:border-sky-500/30",
    icon: "from-sky-500 to-blue-600 shadow-sky-500/25",
    label: "text-sky-700/90 dark:text-sky-300",
    value: "text-sky-950 dark:text-sky-100"
  },
  rose: {
    bg: "bg-gradient-to-br from-rose-50 via-pink-50/60 to-white dark:from-rose-950/55 dark:via-pink-950/30 dark:to-[#161a30]",
    border: "border-rose-200/80 dark:border-rose-500/30",
    icon: "from-rose-500 to-pink-600 shadow-rose-500/25",
    label: "text-rose-700/90 dark:text-rose-300",
    value: "text-rose-950 dark:text-rose-100"
  }
};

function StaffHighlightCard({ icon, label, value, sub, tone = "teal", mono = false, action = null }) {
  const s = STAFF_CARD_TONES[tone] || STAFF_CARD_TONES.teal;
  return (
    <div
      className={cn(
        "relative overflow-hidden rounded-2xl border p-3.5 sm:p-4 transition-[transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:shadow-md print:shadow-none print:hover:translate-y-0",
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

function ProfileRow({ label, value, mono = false }) {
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

const TeacherProfileView = ({
  teacher,
  school,
  roleLabel,
  designationLabel,
  campusLabel,
  assignments = [],
  inchargeOfClasses = [],
  linkedClasses = [],
  linkedExamSchedules = [],
  linkedPapers = [],
  linkedAttendance = [],
  canManageFaculty = false,
  onBack,
  onEdit,
  onToggleStatus,
  onOpenAssignModal,
  onRemoveAssignment
}) => {
  const { updateTeacher, showToast } = useSchoolData();
  const [activeTab, setActiveTab] = useState("overview");
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const fileInputRef = useRef(null);

  const resolvedSchool = school || {
    name: "SchoolPro",
    campusName: "Main Campus",
    board: "",
    logoUrl: "/logo/schoolpro-logo.svg"
  };

  const mergedSubjects = useMemo(() => {
    const set = new Set(teacher.subjects || []);
    assignments.filter((a) => a.status === "active").forEach((a) => set.add(a.subjectName));
    return Array.from(set).filter(Boolean);
  }, [teacher.subjects, assignments]);

  const mergedClasses = useMemo(() => {
    const set = new Set(teacher.assignedClasses || []);
    assignments
      .filter((a) => a.status === "active")
      .forEach((a) => set.add(`${a.className}-${String(a.section || "").replace("Section ", "")}`));
    inchargeOfClasses.forEach((c) => set.add(`${c.name}-${String(c.section || "").replace("Section ", "")}`));
    return Array.from(set).filter(Boolean);
  }, [teacher.assignedClasses, assignments, inchargeOfClasses]);

  const totalWeeklyPeriods = useMemo(
    () => assignments.reduce((sum, a) => sum + (Number(a.weeklyPeriods) || 0), 0),
    [assignments]
  );

  const attendanceSummary = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    let leave = 0;
    linkedAttendance.forEach((r) => {
      if (r.status === "present") present += 1;
      else if (r.status === "absent") absent += 1;
      else if (r.status === "late") late += 1;
      else if (r.status === "leave") leave += 1;
    });
    const total = linkedAttendance.length;
    const rate = total > 0 ? Math.round(((present + late) / total) * 100) : null;
    return { total, present, absent, late, leave, rate };
  }, [linkedAttendance]);

  const isActive = (teacher.status || "active").toLowerCase() === "active";
  const statusDisplay = isActive ? "Active" : teacher.status === "on_leave" ? "On Leave" : "Inactive";
  const waHref = toWhatsAppHref(teacher.phone);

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
        description: compressed.error || "Please select a valid JPG or PNG image."
      });
      return;
    }
    const res = updateTeacher(teacher.id, { photoUrl: compressed.dataUrl });
    if (res?.success !== false) {
      showToast({
        type: "success",
        message: "Teacher photograph updated",
        description: `Compressed to ${compressed.sizeKb} KB and saved to staff profile.`
      });
    }
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDownloadSummary = () => {
    window.print();
  };

  const tabs = [
    { id: "overview", label: "Overview", icon: <Briefcase className="w-3.5 h-3.5" /> },
    { id: "assignments", label: `Subjects & Classes (${assignments.length})`, icon: <Layers className="w-3.5 h-3.5" /> },
    { id: "attendance", label: `Attendance (${attendanceSummary.total})`, icon: <CalendarCheck2 className="w-3.5 h-3.5" /> },
    { id: "exams", label: `Exams & Papers (${linkedExamSchedules.length + linkedPapers.length})`, icon: <FileText className="w-3.5 h-3.5" /> }
  ];

  return (
    <div className="space-y-5 sp-page-enter">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white/85 dark:bg-[#141729]/90 border border-teal-100 dark:border-[#262C47] shadow-xs no-print">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-teal-700 dark:hover:text-teal-300 transition cursor-pointer whitespace-nowrap"
        >
          <span className="w-7 h-7 rounded-lg bg-teal-50 dark:bg-teal-950/60 text-teal-600 dark:text-teal-300 flex items-center justify-center">
            <ArrowLeft className="w-4 h-4" />
          </span>
          <span>Back to Faculty Directory</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            icon={<Printer className="w-3.5 h-3.5" />}
            onClick={() => window.print()}
          >
            Print Profile
          </Button>
          <Button
            size="sm"
            variant="primary"
            icon={<Download className="w-3.5 h-3.5" />}
            onClick={handleDownloadSummary}
          >
            Download PDF
          </Button>
          {canManageFaculty && onOpenAssignModal && (
            <Button
              size="sm"
              variant="outline"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={() => onOpenAssignModal(teacher)}
            >
              Assign Class
            </Button>
          )}
          {canManageFaculty && onEdit && (
            <Button
              size="sm"
              variant="secondary"
              icon={<Edit className="w-3.5 h-3.5" />}
              onClick={() => onEdit(teacher)}
            >
              Edit Profile
            </Button>
          )}
          {canManageFaculty && onToggleStatus && (
            <Button
              size="sm"
              variant="outline"
              icon={<Power className="w-3.5 h-3.5" />}
              onClick={() => onToggleStatus(teacher)}
            >
              {isActive ? "Deactivate" : "Activate"}
            </Button>
          )}
        </div>
      </div>

      {/* PREMIUM EXECUTIVE STAFF PORTFOLIO SHELL */}
      <div
        className="certificate-shell relative rounded-3xl p-[3px] bg-gradient-to-br from-emerald-400 via-teal-500 to-indigo-500 dark:from-emerald-500/70 dark:via-teal-500/80 dark:to-indigo-500/70 shadow-xl shadow-teal-950/10 dark:shadow-black/40 printable-card"
        style={{ WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" }}
      >
        <div className="relative overflow-hidden rounded-[21px] bg-gradient-to-b from-[#F9FCFB] via-[#F2F8F7] to-[#EDF4F8] dark:from-[#101826] dark:via-[#121A2C] dark:to-[#0F1524] border border-white/80 dark:border-teal-500/20">
          {/* Decorative Corner Accents */}
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute top-2.5 left-2.5 w-10 h-10 text-emerald-200/70 z-20"
            viewBox="0 0 40 40"
            fill="none"
          >
            <path d="M2 38V8C2 4.686 4.686 2 8 2H38" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          <svg
            aria-hidden="true"
            className="pointer-events-none absolute top-2.5 right-2.5 w-10 h-10 text-emerald-200/70 z-20 rotate-90"
            viewBox="0 0 40 40"
            fill="none"
          >
            <path d="M2 38V8C2 4.686 4.686 2 8 2H38" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
          </svg>

          {/* DISTINCT STAFF GRADIENT HEADER (Deep Emerald-Slate → Teal → Sapphire) */}
          <div
            className="relative overflow-hidden px-5 sm:px-8 pt-6 pb-8 text-white bg-gradient-to-br from-[#0B2535] via-[#0F5257] to-[#1D4ED8]"
            style={{ WebkitPrintColorAdjust: "exact", printColorAdjust: "exact" }}
          >
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-20"
              style={{
                backgroundImage:
                  "radial-gradient(circle at 18% 18%, rgba(52,211,153,0.48) 0, transparent 42%), radial-gradient(circle at 86% 20%, rgba(96,165,250,0.48) 0, transparent 42%), radial-gradient(rgba(255,255,255,0.28) 1px, transparent 1px)",
                backgroundSize: "100% 100%, 100% 100%, 24px 24px"
              }}
            />

            {/* Top Institutional Letterhead Row */}
            <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pb-5 mb-6 border-b border-white/20">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-white/15 backdrop-blur-md border border-emerald-200/50 p-1.5 flex items-center justify-center shrink-0 shadow-lg">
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
                  <p className="text-[11px] text-emerald-100/90 truncate">
                    {[campusLabel, resolvedSchool.board].filter(Boolean).join(" · ")}
                  </p>
                </div>
              </div>

              <div className="px-3 py-1.5 rounded-xl bg-emerald-400/20 border border-emerald-200/50 backdrop-blur-sm text-right">
                <p className="text-[10px] font-bold uppercase tracking-widest text-emerald-100 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-300" />
                  Official Faculty Credential
                </p>
                <p className="text-[11px] font-mono text-white/95 tabular-nums">
                  ID: {teacher.employeeId || teacher.id || "—"}
                </p>
              </div>
            </div>

            {/* Hero Portrait + Name + Designation + Badges */}
            <div className="relative z-10 flex flex-col md:flex-row items-center md:items-end justify-between gap-6">
              <div className="flex flex-col sm:flex-row items-center gap-5 sm:gap-6 text-center sm:text-left min-w-0">
                <div className="relative shrink-0">
                  <div className="p-1.5 rounded-full bg-gradient-to-tr from-emerald-300 via-white to-sky-300 shadow-2xl shadow-black/30">
                    <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-full overflow-hidden bg-gradient-to-br from-slate-900 via-teal-800 to-blue-800 border-2 border-white/90 flex items-center justify-center">
                      {teacher.photoUrl ? (
                        <img
                          src={teacher.photoUrl}
                          alt={teacher.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white font-['Playfair_Display',serif]">
                          {getInitials(teacher.name)}
                        </span>
                      )}
                    </div>
                  </div>
                  {canManageFaculty && (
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
                        title="Upload teacher photograph"
                        className="no-print absolute bottom-1 right-1 w-9 h-9 rounded-full bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-2 border-white shadow-lg flex items-center justify-center transition hover:scale-105 cursor-pointer disabled:opacity-60"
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

                <div className="min-w-0 space-y-2.5">
                  <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-emerald-200">
                    {designationLabel || "Faculty Member"}
                  </p>
                  <h1 className="text-2xl sm:text-4xl font-bold tracking-tight text-white font-['Playfair_Display',serif] leading-tight text-balance">
                    {teacher.name}
                  </h1>
                  <p className="text-xs sm:text-sm text-teal-100/90 font-medium">
                    {[teacher.qualification, teacher.department ? `${teacher.department} Department` : ""].filter(Boolean).join(" · ") || "Academic Staff"}
                  </p>

                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-white/18 border border-white/35 text-white backdrop-blur-sm">
                      <Briefcase className="w-3.5 h-3.5 text-emerald-300" />
                      {roleLabel || "Teacher"}
                    </span>
                    {teacher.department && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-sky-400/25 border border-sky-200/45 text-white backdrop-blur-sm">
                        <Building2 className="w-3.5 h-3.5 text-sky-200" />
                        {teacher.department}
                      </span>
                    )}
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border backdrop-blur-sm",
                        isActive
                          ? "bg-emerald-400/25 border-emerald-200/60 text-emerald-50"
                          : "bg-amber-400/25 border-amber-200/60 text-amber-50"
                      )}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      {statusDisplay}
                    </span>
                    {inchargeOfClasses.length > 0 && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-400/30 border border-amber-200/60 text-amber-50 backdrop-blur-sm">
                        <Award className="w-3.5 h-3.5 text-amber-200" />
                        Incharge ({inchargeOfClasses.length})
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Right Quick Workload Metrics */}
              <div className="grid grid-cols-3 gap-2.5 w-full md:w-auto shrink-0">
                <div className="px-3.5 py-2.5 rounded-2xl bg-white/12 border border-white/25 backdrop-blur-md text-center">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-teal-100/80">Subjects</p>
                  <p className="text-lg font-extrabold font-mono tabular-nums text-white mt-0.5">
                    {mergedSubjects.length}
                  </p>
                </div>
                <div className="px-3.5 py-2.5 rounded-2xl bg-white/12 border border-white/25 backdrop-blur-md text-center">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-teal-100/80">Classes</p>
                  <p className="text-lg font-extrabold font-mono tabular-nums text-emerald-200 mt-0.5">
                    {Math.max(mergedClasses.length, linkedClasses.length)}
                  </p>
                </div>
                <div className="px-3.5 py-2.5 rounded-2xl bg-white/12 border border-white/25 backdrop-blur-md text-center">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-teal-100/80">Periods/Wk</p>
                  <p className="text-lg font-extrabold font-mono tabular-nums text-sky-200 mt-0.5">
                    {totalWeeklyPeriods}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 8 COLORFUL HIGHLIGHT INFORMATION CARDS */}
          <div className="p-4 sm:p-6 lg:p-8 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <StaffHighlightCard
                tone="teal"
                icon={<IdCard />}
                label="Teacher / Employee ID"
                value={teacher.employeeId || teacher.id || "—"}
                sub={campusLabel || "Main Campus"}
                mono
              />
              <StaffHighlightCard
                tone="indigo"
                icon={<Briefcase />}
                label="Designation"
                value={designationLabel || "Teacher"}
                sub={`Role: ${roleLabel || "Teacher"}`}
              />
              <StaffHighlightCard
                tone="emerald"
                icon={<Building2 />}
                label="Department"
                value={teacher.department || "General"}
                sub={`${mergedSubjects.length} subject(s) assigned`}
              />
              <StaffHighlightCard
                tone="violet"
                icon={<GraduationCap />}
                label="Qualification"
                value={teacher.qualification || "Not specified"}
                sub={teacher.experience ? `Experience: ${teacher.experience}` : teacher.specialization || "Academic Faculty"}
              />
              <StaffHighlightCard
                tone="amber"
                icon={<Calendar />}
                label="Joining Date"
                value={formatDateLabel(teacher.joiningDate)}
                sub={computeTenure(teacher.joiningDate)}
                mono
              />
              <StaffHighlightCard
                tone="cyan"
                icon={<Phone />}
                label="Contact Number"
                value={teacher.phone || "Not provided"}
                mono
                action={
                  teacher.phone ? (
                    <div className="flex items-center gap-2 mt-1.5 no-print">
                      <a
                        href={`tel:${teacher.phone}`}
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
              <StaffHighlightCard
                tone="sky"
                icon={<Mail />}
                label="Email Address"
                value={teacher.email || "Not provided"}
                action={
                  teacher.email ? (
                    <a
                      href={`mailto:${teacher.email}`}
                      className="no-print inline-flex items-center gap-1 text-[10.5px] font-bold text-sky-700 dark:text-sky-300 hover:underline mt-1.5"
                    >
                      <Mail className="w-3 h-3" /> Send Email
                    </a>
                  ) : null
                }
              />
              <StaffHighlightCard
                tone={isActive ? "emerald" : "rose"}
                icon={<UserCheck />}
                label="Employment Status"
                value={statusDisplay}
                sub={`${linkedPapers.length} paper(s) · ${linkedExamSchedules.length} exam(s)`}
              />
            </div>

            {/* Interactive Tabs */}
            <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-teal-50/90 dark:bg-[#172133] border border-teal-100 dark:border-[#24324B] overflow-x-auto no-print">
              {tabs.map((tab) => {
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap shrink-0 cursor-pointer",
                      selected
                        ? "bg-gradient-to-r from-teal-600 to-emerald-600 text-white shadow-sm shadow-teal-500/25"
                        : "text-slate-600 dark:text-slate-300 hover:bg-white/75 dark:hover:bg-[#1F2C43] hover:text-teal-700 dark:hover:text-white"
                    )}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* TAB 1: OVERVIEW (Always printed) */}
            <div className={cn("grid grid-cols-1 lg:grid-cols-2 gap-5", activeTab !== "overview" && "hidden print:grid")}>
              {/* Professional Profile */}
              <div className="rounded-2xl bg-white/90 dark:bg-[#151D2F] border border-teal-100 dark:border-[#24324B] overflow-hidden shadow-xs">
                <div className="px-5 py-3.5 bg-gradient-to-r from-teal-50 via-emerald-50/60 to-transparent dark:from-teal-950/60 dark:via-emerald-950/30 dark:to-transparent border-b border-teal-100 dark:border-[#24324B] flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-teal-500 to-emerald-600 text-white flex items-center justify-center">
                    <Briefcase className="w-3.5 h-3.5" />
                  </span>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">Professional Credentials</h2>
                </div>
                <div className="px-5 py-3">
                  <ProfileRow label="Full Name" value={teacher.name} />
                  <ProfileRow label="Employee ID" value={teacher.employeeId || teacher.id} mono />
                  <ProfileRow label="Designation" value={designationLabel} />
                  <ProfileRow label="Department" value={teacher.department} />
                  <ProfileRow label="Qualification" value={teacher.qualification} />
                  <ProfileRow label="Specialization" value={teacher.specialization} />
                  <ProfileRow label="Experience" value={teacher.experience || computeTenure(teacher.joiningDate)} />
                  <ProfileRow label="Joining Date" value={formatDateLabel(teacher.joiningDate)} mono />
                </div>
              </div>

              {/* Subjects, Classes & Contact */}
              <div className="rounded-2xl bg-white/90 dark:bg-[#151D2F] border border-indigo-100 dark:border-[#24324B] overflow-hidden shadow-xs">
                <div className="px-5 py-3.5 bg-gradient-to-r from-indigo-50 via-sky-50/60 to-transparent dark:from-indigo-950/60 dark:via-sky-950/30 dark:to-transparent border-b border-indigo-100 dark:border-[#24324B] flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-lg bg-gradient-to-br from-indigo-500 to-blue-600 text-white flex items-center justify-center">
                    <BookOpen className="w-3.5 h-3.5" />
                  </span>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">Assigned Subjects &amp; Classes</h2>
                </div>
                <div className="p-5 space-y-4">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                      Assigned Subjects
                    </p>
                    {mergedSubjects.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">No subjects assigned yet.</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {mergedSubjects.map((sub) => (
                          <span
                            key={sub}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-teal-50 dark:bg-teal-950/50 text-teal-800 dark:text-teal-200 border border-teal-200/70 dark:border-teal-500/30"
                          >
                            {sub}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                      Assigned Classes &amp; Sections
                    </p>
                    {mergedClasses.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400">No classes assigned yet.</p>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {mergedClasses.map((cls) => (
                          <span
                            key={cls}
                            className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-800 dark:text-indigo-200 border border-indigo-200/70 dark:border-indigo-500/30"
                          >
                            {cls}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-200/70 dark:border-slate-700/50">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                      Attendance Summary (Linked Records)
                    </p>
                    <div className="grid grid-cols-4 gap-2 text-center">
                      <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200/60 dark:border-emerald-500/30">
                        <p className="text-base font-extrabold font-mono tabular-nums text-emerald-700 dark:text-emerald-300">{attendanceSummary.present}</p>
                        <p className="text-[10px] font-bold text-emerald-700/80 dark:text-emerald-300/80">Present</p>
                      </div>
                      <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200/60 dark:border-rose-500/30">
                        <p className="text-base font-extrabold font-mono tabular-nums text-rose-700 dark:text-rose-300">{attendanceSummary.absent}</p>
                        <p className="text-[10px] font-bold text-rose-700/80 dark:text-rose-300/80">Absent</p>
                      </div>
                      <div className="p-2 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/60 dark:border-amber-500/30">
                        <p className="text-base font-extrabold font-mono tabular-nums text-amber-700 dark:text-amber-300">{attendanceSummary.late}</p>
                        <p className="text-[10px] font-bold text-amber-700/80 dark:text-amber-300/80">Late</p>
                      </div>
                      <div className="p-2 rounded-xl bg-sky-50 dark:bg-sky-950/40 border border-sky-200/60 dark:border-sky-500/30">
                        <p className="text-base font-extrabold font-mono tabular-nums text-sky-700 dark:text-sky-300">{attendanceSummary.leave}</p>
                        <p className="text-[10px] font-bold text-sky-700/80 dark:text-sky-300/80">Leave</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* TAB 2: TEACHING ASSIGNMENTS */}
            {activeTab === "assignments" && (
              <div className="rounded-2xl bg-white/90 dark:bg-[#151D2F] border border-teal-100 dark:border-[#24324B] overflow-hidden no-print">
                <div className="px-5 py-3.5 border-b border-slate-200/70 dark:border-[#24324B] bg-teal-50/50 dark:bg-teal-950/20 flex items-center justify-between gap-2">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <Layers className="w-4 h-4 text-teal-600" />
                    Active Teaching Schedule &amp; Class Allocations
                  </h2>
                  {canManageFaculty && onOpenAssignModal && (
                    <Button size="sm" variant="outline" icon={<Plus className="w-3.5 h-3.5" />} onClick={() => onOpenAssignModal(teacher)}>
                      Add Assignment
                    </Button>
                  )}
                </div>
                {assignments.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                    No active teaching assignments yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs sp-data-table">
                      <thead>
                        <tr>
                          <th className="text-left px-5 py-2.5 font-semibold">Class &amp; Section</th>
                          <th className="text-left px-5 py-2.5 font-semibold">Subject</th>
                          <th className="text-right px-5 py-2.5 font-semibold">Periods / Week</th>
                          {canManageFaculty && onRemoveAssignment && (
                            <th className="text-right px-5 py-2.5 font-semibold">Action</th>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {assignments.map((asg) => (
                          <tr key={asg.id}>
                            <td className="px-5 py-2.5 font-semibold">{asg.className} · {asg.section}</td>
                            <td className="px-5 py-2.5">{asg.subjectName}</td>
                            <td className="px-5 py-2.5 text-right font-mono tabular-nums font-bold">{asg.weeklyPeriods || 0}</td>
                            {canManageFaculty && onRemoveAssignment && (
                              <td className="px-5 py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => onRemoveAssignment(asg.id)}
                                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 hover:underline cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" /> Remove
                                </button>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: ATTENDANCE */}
            {activeTab === "attendance" && (
              <div className="rounded-2xl bg-white/90 dark:bg-[#151D2F] border border-emerald-100 dark:border-[#24324B] overflow-hidden no-print">
                <div className="px-5 py-3.5 border-b border-slate-200/70 dark:border-[#24324B] bg-emerald-50/50 dark:bg-emerald-950/20">
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    <CalendarCheck2 className="w-4 h-4 text-emerald-600" />
                    Linked Class &amp; Attendance Activity
                  </h2>
                </div>
                {linkedAttendance.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                    No attendance records available yet.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs sp-data-table">
                      <thead>
                        <tr>
                          <th className="text-left px-5 py-2.5 font-semibold">Date</th>
                          <th className="text-left px-5 py-2.5 font-semibold">Class</th>
                          <th className="text-left px-5 py-2.5 font-semibold">Student</th>
                          <th className="text-left px-5 py-2.5 font-semibold">Status</th>
                          <th className="text-left px-5 py-2.5 font-semibold">Recorded By</th>
                        </tr>
                      </thead>
                      <tbody>
                        {linkedAttendance.slice(0, 50).map((rec, idx) => (
                          <tr key={rec.id || idx}>
                            <td className="px-5 py-2.5 font-mono tabular-nums">{rec.date}</td>
                            <td className="px-5 py-2.5">{rec.class} · {rec.section}</td>
                            <td className="px-5 py-2.5 font-medium">{rec.studentName || "—"}</td>
                            <td className="px-5 py-2.5 capitalize font-bold">{rec.status}</td>
                            <td className="px-5 py-2.5 text-slate-500 dark:text-slate-400">{rec.recordedBy || "System"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: EXAMS & PAPERS */}
            {activeTab === "exams" && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 no-print">
                <div className="rounded-2xl bg-white/90 dark:bg-[#151D2F] border border-indigo-100 dark:border-[#24324B] p-5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-indigo-600" />
                    Examination Schedules ({linkedExamSchedules.length})
                  </h3>
                  {linkedExamSchedules.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">No examinations assigned yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {linkedExamSchedules.map((ex, i) => (
                        <div key={i} className="p-3 rounded-xl bg-indigo-50/60 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-500/20 text-xs flex justify-between gap-2">
                          <div>
                            <p className="font-bold text-slate-900 dark:text-white">{ex.subjectName} ({ex.className})</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">{ex.examName}</p>
                          </div>
                          <span className="font-mono tabular-nums text-[11px] text-indigo-700 dark:text-indigo-300 shrink-0">{ex.date || "TBD"}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="rounded-2xl bg-white/90 dark:bg-[#151D2F] border border-violet-100 dark:border-[#24324B] p-5">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-3 flex items-center gap-2">
                    <FileText className="w-4 h-4 text-violet-600" />
                    Generated Papers ({linkedPapers.length})
                  </h3>
                  {linkedPapers.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">No examination papers authored yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {linkedPapers.map((p, i) => (
                        <div key={p.id || i} className="p-3 rounded-xl bg-violet-50/60 dark:bg-violet-950/30 border border-violet-100 dark:border-violet-500/20 text-xs flex justify-between gap-2">
                          <div>
                            <p className="font-bold text-slate-900 dark:text-white">{p.title || p.subjectName}</p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">{p.className} · {p.totalMarks || 0} Marks</p>
                          </div>
                          <span className="text-[11px] font-bold text-violet-700 dark:text-violet-300 shrink-0">{p.status || "Draft"}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Official Credential Footer & Signature Block */}
            <div className="pt-6 mt-4 border-t border-dashed border-teal-200 dark:border-teal-500/30 flex flex-col sm:flex-row items-center justify-between gap-6">
              <div className="text-[11px] text-slate-500 dark:text-slate-400 space-y-0.5 text-center sm:text-left">
                <p className="font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center sm:justify-start gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-teal-500" />
                  {resolvedSchool.name} {resolvedSchool.address ? `· ${resolvedSchool.address}` : ""}
                </p>
                <p className="font-mono tabular-nums">
                  Generated: {formatDateLabel(new Date().toISOString())} · Staff ID: {teacher.employeeId || teacher.id || "—"}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-8 text-center text-[10.5px] text-slate-600 dark:text-slate-400 pt-4 sm:pt-0">
                <div>
                  <div className="w-28 border-b border-slate-400 dark:border-slate-500 mx-auto mb-1" />
                  <span className="font-semibold">HR / Administrator</span>
                </div>
                <div>
                  <div className="w-28 border-b border-slate-400 dark:border-slate-500 mx-auto mb-1" />
                  <span className="font-semibold">Principal / Director</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export { TeacherProfileView };
