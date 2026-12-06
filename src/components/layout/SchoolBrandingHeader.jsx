'use client';

import { Award, Calendar } from "lucide-react";
import { cn } from "../../lib/utils";
const BRAND_BAR_MAP = {
  blue: "from-blue-500 via-sky-500 to-indigo-500",
  purple: "from-purple-500 via-violet-500 to-fuchsia-500",
  green: "from-emerald-500 via-green-500 to-teal-500",
  orange: "from-amber-500 via-orange-500 to-rose-500",
  cyan: "from-cyan-500 via-sky-500 to-blue-500",
  pink: "from-pink-500 via-rose-500 to-fuchsia-500",
  violet: "from-violet-500 via-purple-500 to-indigo-500",
  indigo: "from-indigo-500 via-blue-500 to-purple-500"
};
const SchoolBrandingHeader = ({
  school,
  currentUser,
  title,
  subtitle,
  action,
  accentTone = "primary"
}) => {
  const BRAND_SURFACE_MAP = {
    blue: "from-blue-50/95 via-indigo-50/50 to-white dark:from-blue-950/50 dark:via-[#161B31] dark:to-[#13172B] border-blue-200/80 dark:border-blue-500/30",
    purple: "from-purple-50/95 via-fuchsia-50/45 to-white dark:from-purple-950/50 dark:via-[#161B31] dark:to-[#13172B] border-purple-200/80 dark:border-purple-500/30",
    green: "from-emerald-50/95 via-teal-50/50 to-white dark:from-emerald-950/50 dark:via-[#161B31] dark:to-[#13172B] border-emerald-200/80 dark:border-emerald-500/30",
    orange: "from-amber-50/95 via-orange-50/45 to-white dark:from-amber-950/45 dark:via-[#161B31] dark:to-[#13172B] border-amber-200/80 dark:border-amber-500/30",
    cyan: "from-cyan-50/95 via-sky-50/50 to-white dark:from-cyan-950/50 dark:via-[#161B31] dark:to-[#13172B] border-cyan-200/80 dark:border-cyan-500/30",
    pink: "from-pink-50/95 via-rose-50/45 to-white dark:from-pink-950/45 dark:via-[#161B31] dark:to-[#13172B] border-pink-200/80 dark:border-pink-500/30",
    violet: "from-violet-50/95 via-purple-50/45 to-white dark:from-violet-950/50 dark:via-[#161B31] dark:to-[#13172B] border-violet-200/80 dark:border-violet-500/30",
    indigo: "from-indigo-50/95 via-blue-50/50 to-white dark:from-indigo-950/50 dark:via-[#161B31] dark:to-[#13172B] border-indigo-200/80 dark:border-indigo-500/30"
  };
  const schoolName = school?.name || currentUser?.schoolName || "SchoolPro";
  const campusName = school?.campusName || currentUser?.campusName || "Main Campus";
  const boardName = school?.board || "";
  const logoUrl = school?.logoUrl || currentUser?.schoolLogo || "/logo/schoolpro-logo.svg";
  const accentBar = accentTone !== "primary" ? BRAND_BAR_MAP[accentTone] : null;
  const surfaceClass = accentTone !== "primary" && BRAND_SURFACE_MAP[accentTone]
    ? BRAND_SURFACE_MAP[accentTone]
    : "from-indigo-50/90 via-[#F5F8FF] to-teal-50/50 dark:from-[#191F3A] dark:via-[#14182E] dark:to-[#121D2D] border-[#CFDCF2] dark:border-[#293052]";
  return <div className={cn("relative overflow-hidden bg-gradient-to-r border rounded-2xl px-4 py-3.5 sm:px-5 saas-card-shadow transition-colors", surfaceClass)}>
      <span
    aria-hidden="true"
    className={cn(
      "absolute inset-x-0 top-0 h-[3.5px]",
      accentBar ? `bg-gradient-to-r ${accentBar}` : ""
    )}
    style={!accentBar ? {
      background: "linear-gradient(90deg, var(--school-primary, #4F46E5), var(--school-accent, #7C3AED))"
    } : void 0}
  />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {
    /* Left: Institution Branding & Module Context */
  }
        <div className="flex items-center gap-3 min-w-0">
          <div
    className="w-10 h-10 rounded-xl p-1.5 flex items-center justify-center shrink-0 border border-black/10 dark:border-white/15 shadow-sm"
    style={{
      background: "linear-gradient(135deg, var(--school-secondary, #141A3B), var(--school-primary, #4F46E5))"
    }}
  >
            <img
    src={logoUrl}
    alt={schoolName}
    className="w-full h-full object-contain"
    onError={(e) => {
      e.target.style.display = "none";
    }}
  />
          </div>

          <div className="min-w-0">
            <h1 className="font-extrabold text-base sm:text-lg text-[#14182E] dark:text-[#F1F5F9] tracking-tight truncate leading-snug">
              {title}
            </h1>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
              <span className="font-semibold text-[#14182E] dark:text-[#E2E8F0] truncate">
                {schoolName}
              </span>
              <span className="text-[#CBD5E1] dark:text-[#334155]" aria-hidden="true">
                ·
              </span>
              <span
    className="font-semibold truncate"
    style={{ color: "var(--school-primary, #4F46E5)" }}
  >
                {campusName}
              </span>
              <span className="text-[#CBD5E1] dark:text-[#334155] hidden sm:inline" aria-hidden="true">
                ·
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 font-medium">
                <Award
    className="w-3 h-3"
    style={{ color: "var(--school-accent, #7C3AED)" }}
  />
                {boardName}
              </span>
              <span className="text-[#CBD5E1] dark:text-[#334155] hidden md:inline" aria-hidden="true">
                ·
              </span>
              <span className="hidden md:inline-flex items-center gap-1 font-mono text-[11px]">
                <Calendar className="w-3 h-3 text-[#64748B] dark:text-[#94A3B8]" />
                Session {school?.academicSession || "2026\u20132027"}
              </span>
            </div>
            {subtitle && <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5 truncate">
                {subtitle}
              </p>}
          </div>
        </div>

        {
    /* Right: Action Controls */
  }
        {action && <div className="flex flex-wrap items-center gap-2 shrink-0 self-start md:self-auto border-t md:border-t-0 pt-2.5 md:pt-0 border-[#EFF3FA] dark:border-[#1D223A] w-full md:w-auto justify-start md:justify-end">
            {action}
          </div>}
      </div>
    </div>;
};
export {
  SchoolBrandingHeader
};
