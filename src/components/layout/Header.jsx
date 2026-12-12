'use client';

import { useState, useMemo, useRef, useEffect } from "react";
import {
  Menu,
  ArrowLeft,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Bell,
  ChevronDown,
  User,
  Shield,
  LogOut,
  Building,
  Palette,
  CalendarDays,
  Sun,
  Moon,
  KeyRound
} from "lucide-react";
import { PWAInstallButton } from "../shared/PWAInstallButton";
import { SchoolLogo } from "../shared/SchoolLogo";
import { useSchoolData } from "../../context/SchoolDataContext";

const ROLE_BADGE_MAP = {
  "super-admin": {
    label: "Main Admin",
    badgeClass:
      "bg-indigo-50/95 dark:bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border-indigo-200/80 dark:border-indigo-500/30"
  },
  "school-admin": {
    label: "School Admin",
    badgeClass:
      "bg-violet-50/95 dark:bg-violet-500/15 text-violet-700 dark:text-violet-300 border-violet-200/80 dark:border-violet-500/30"
  },
  principal: {
    label: "Principal",
    badgeClass:
      "bg-sky-50/95 dark:bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-200/80 dark:border-sky-500/30"
  },
  teacher: {
    label: "Teacher",
    badgeClass:
      "bg-emerald-50/95 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-500/30"
  },
  parent: {
    label: "Parent",
    badgeClass:
      "bg-amber-50/95 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-200/80 dark:border-amber-500/30"
  }
};

const Header = ({
  currentRole,
  currentUser,
  currentNav,
  onOpenMobileMenu,
  isSidebarCollapsed = false,
  onToggleSidebar,
  canGoBack = false,
  onGoBack,
  colorMode,
  onToggleColorMode,
  onSearchClick,
  onNavigate,
  onLogout,
  onOpenChangePassword
}) => {
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const headerRef = useRef(null);

  useEffect(() => {
    const closeAll = () => {
      setIsNotificationsOpen(false);
      setIsProfileOpen(false);
    };
    const handlePointerDown = (e) => {
      if (headerRef.current && !headerRef.current.contains(e.target)) {
        closeAll();
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") closeAll();
    };
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("touchstart", handlePointerDown, { passive: true });
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("touchstart", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      setNow(new Date());
    }, 30000);
    return () => clearInterval(timer);
  }, []);

  const {
    authUser,
    activeSchool,
    platformSettings,
    students,
    attendanceRecords,
    examinations
  } = useSchoolData();

  const authenticatedRole = authUser?.role || currentUser?.role || currentRole;
  const roleBadge = ROLE_BADGE_MAP[authenticatedRole] || {
    label: String(authenticatedRole || "User")
      .split("-")
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" "),
    badgeClass:
      "bg-[#F8FAFF] dark:bg-[#221F35] text-[#1E293B] dark:text-[#E2E8F0] border-[#E2E8F0] dark:border-[#2D2A45]"
  };

  const configuredTimezone = useMemo(() => {
    const candidates =
      authenticatedRole === "super-admin"
        ? [platformSettings?.timezone, activeSchool?.timezone, "Asia/Karachi"]
        : [activeSchool?.timezone, platformSettings?.timezone, "Asia/Karachi"];
    for (const tz of candidates) {
      const val = String(tz || "").trim();
      if (!val) continue;
      try {
        new Intl.DateTimeFormat("en-US", { timeZone: val }).format(new Date());
        return val;
      } catch {
        // Fallback to next valid timezone
      }
    }
    return "UTC";
  }, [authenticatedRole, activeSchool?.timezone, platformSettings?.timezone]);

  const dateDisplay = useMemo(() => {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: configuredTimezone,
      weekday: "short",
      month: "short",
      day: "numeric",
      year: "numeric"
    }).formatToParts(now);
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    const weekday = map.weekday || "";
    const month = map.month || "";
    const day = map.day || "";
    const year = map.year || "";
    return {
      weekday,
      month,
      day,
      year,
      compact: `${weekday}, ${month} ${day}`,
      full: `${weekday}, ${month} ${day}, ${year}`
    };
  }, [now, configuredTimezone]);

  const presentToday = attendanceRecords.filter((r) => r.status === "present").length;
  const absentToday = attendanceRecords.filter((r) => r.status === "absent").length;
  const latestStudent = students.find((s) => s.schoolId === activeSchool.id) || students[0];
  const nextScheduledExam = examinations[0];

  const formatNavTitle = (id) => {
    if (id === "overview") return "Dashboard";
    return id.split("-").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
  };

  return <header
    ref={headerRef}
    className="sticky top-0 md:static z-30 shrink-0 relative flex h-14 sm:h-15 items-center justify-between border-b border-[#E2E8F0] dark:border-[#262C47] bg-white/90 dark:bg-[#141729]/90 backdrop-blur-md px-2.5 sm:px-5 gap-1.5 sm:gap-2 transition-colors duration-200"
  >
      <span
    aria-hidden="true"
    className="absolute inset-x-0 top-0 h-[2px] opacity-85"
    style={{
      background: "linear-gradient(90deg, var(--school-primary, #4F46E5), var(--school-accent, #7C3AED), #06B6D4)"
    }}
  />

      {/* Left: Mobile Drawer Toggle, Desktop Sidebar Toggle, Back Button & Page Title */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1">
        <button
    type="button"
    onClick={onOpenMobileMenu}
    className="md:hidden w-8 h-8 flex items-center justify-center text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-white hover:bg-[#EEF3FC] dark:hover:bg-[#1B2036] rounded-xl transition cursor-pointer shrink-0"
    aria-label="Open sidebar menu"
  >
          <Menu className="w-4.5 h-4.5" />
        </button>

        {onToggleSidebar && <button
    type="button"
    onClick={onToggleSidebar}
    className="hidden md:flex w-8 h-8 items-center justify-center text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-white hover:bg-[#EEF3FC] dark:hover:bg-[#1B2036] rounded-xl transition cursor-pointer shrink-0"
    aria-label={isSidebarCollapsed ? "Expand navigation" : "Collapse navigation"}
    title={isSidebarCollapsed ? "Expand navigation" : "Collapse navigation"}
  >
            {isSidebarCollapsed ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>}

        {canGoBack && onGoBack && <button
    type="button"
    onClick={onGoBack}
    aria-label="Go back to previous page"
    title="Back to previous view"
    className="w-8 h-8 flex items-center justify-center rounded-xl border border-[#E2E8F0] dark:border-[#262C47] bg-[#F7F9FE] dark:bg-[#1B2036] text-[#475569] dark:text-[#CBD5E1] hover:text-[#4F46E5] dark:hover:text-indigo-300 hover:border-indigo-300 dark:hover:border-indigo-500/40 transition cursor-pointer shrink-0"
  >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>}

        <div className="flex items-center gap-2 min-w-0">
          {authenticatedRole !== "super-admin" && activeSchool?.id ? (
            <SchoolLogo
              school={activeSchool}
              size="xs"
              className="border border-black/10 dark:border-white/15 shadow-2xs shrink-0"
            />
          ) : (
            <span
              className="hidden sm:inline-block w-2 h-2 rounded-full shrink-0 shadow-xs"
              style={{ backgroundColor: "var(--school-primary, #4F46E5)" }}
            />
          )}
          <h2 className="font-extrabold text-sm sm:text-[15px] text-[#14182E] dark:text-[#F1F5F9] tracking-tight truncate">
            {formatNavTitle(currentNav)}
          </h2>
          <span className="text-[#CBD5E1] dark:text-[#334155] hidden sm:inline" aria-hidden="true">
            /
          </span>
          <span
    className="hidden sm:inline text-xs font-bold truncate"
    style={{ color: "var(--school-primary, #4F46E5)" }}
  >
            {authenticatedRole === "super-admin"
              ? (platformSettings?.mainAdminBranding?.appName || "SchoolPro")
              : (activeSchool?.name || "School Portal")}
          </span>
          {authenticatedRole !== "super-admin" && activeSchool?.campusName && <>
              <span className="text-[#CBD5E1] dark:text-[#334155] hidden lg:inline" aria-hidden="true">
                ·
              </span>
              <span className="hidden lg:inline text-xs font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
                {activeSchool.campusName}
              </span>
            </>}
        </div>
      </div>

      {/* Center: Global Search Trigger */}
      <div className="hidden xl:flex items-center flex-1 min-w-0 max-w-xs mx-3">
        <button
    type="button"
    onClick={onSearchClick}
    className="group w-full min-w-0 flex items-center justify-between gap-2 h-8.5 px-3 text-xs text-[#6B7280] dark:text-[#9CA3AF] bg-[#F5F6FA] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl hover:bg-white dark:hover:bg-[#2A2742] hover:border-indigo-300 dark:hover:border-indigo-500/40 hover:text-[#1E1B2E] dark:hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--school-primary,#4F46E5)] transition duration-150 cursor-pointer overflow-hidden"
  >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <Search className="w-3.5 h-3.5 text-[#9CA3AF] group-hover:text-[var(--school-primary,#4F46E5)] transition-colors shrink-0 pointer-events-none" />
            <span className="truncate min-w-0 text-left text-[#6B7280] dark:text-[#9CA3AF]">
              Search students, exams, fees...
            </span>
          </div>
          <kbd className="hidden sm:inline-block shrink-0 px-1.5 py-0.5 text-[10px] font-mono text-[#6B7280] dark:text-[#9CA3AF] bg-white dark:bg-[#181627] border border-[#E5E7EB] dark:border-[#2D2A45] rounded">
            ⌘K
          </kbd>
        </button>
      </div>

      {/* Right Controls: Search (mobile/tablet), Date, Theme Toggle, Role Badge, PWA, Notifications, Profile */}
      <div className="flex items-center gap-1 sm:gap-1.5 md:gap-2 shrink-0">
        {/* Compact Search Trigger */}
        <button
    type="button"
    onClick={onSearchClick}
    aria-label="Open global search"
    className="xl:hidden w-7.5 h-7.5 sm:w-8 sm:h-8 flex items-center justify-center text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-white hover:bg-[#F5F6FA] dark:hover:bg-[#221F35] rounded-xl transition-colors duration-150 cursor-pointer shrink-0"
  >
          <Search className="w-4 h-4" />
        </button>

        {/* Modern Dynamic Date Display (Configured Timezone, Non-Clickable) */}
        <div
    data-testid="topbar-date-badge"
    title={`${dateDisplay.full} (${configuredTimezone})`}
    aria-label={`Current date: ${dateDisplay.full}`}
    className="flex items-center gap-1 sm:gap-1.5 h-8 px-1.5 sm:px-2.5 rounded-xl border border-[#E2E8F0] dark:border-[#29304D] bg-gradient-to-b from-[#F8FAFF] to-[#F1F5FD] dark:from-[#1D223B] dark:to-[#171B30] shadow-2xs text-[10.5px] sm:text-xs font-medium text-[#1E293B] dark:text-[#E2E8F0] whitespace-nowrap select-none shrink-0"
  >
          <span
    className="w-4 h-4 sm:w-5 sm:h-5 rounded-md flex items-center justify-center shrink-0 bg-indigo-500/10 dark:bg-indigo-400/15"
    style={{ color: "var(--school-primary, #4F46E5)" }}
  >
            <CalendarDays className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
          </span>
          <span className="tabular-nums leading-none tracking-tight">
            <span className="font-bold text-[var(--school-primary,#4F46E5)] dark:text-indigo-300">
              {dateDisplay.weekday},
            </span>{" "}
            <span className="font-semibold text-[#1E293B] dark:text-[#F1F5F9] sm:hidden">
              {dateDisplay.month} {dateDisplay.day}
            </span>
            <span className="hidden sm:inline font-semibold text-[#1E293B] dark:text-[#F1F5F9]">
              {dateDisplay.month} {dateDisplay.day}, {dateDisplay.year}
            </span>
          </span>
        </div>

        {/* Light / Dark Mode Toggle */}
        <button
    type="button"
    onClick={onToggleColorMode}
    aria-label={colorMode === "dark" ? "Switch to light mode" : "Switch to dark mode"}
    title={colorMode === "dark" ? "Switch to Light Mode" : "Switch to Dark Mode"}
    data-testid="theme-mode-toggle"
    className="w-7.5 h-7.5 sm:w-8 sm:h-8 flex items-center justify-center rounded-xl border border-[#E5E7EB] dark:border-[#2D2A45] bg-[#F8F9FC] dark:bg-[#221F35] text-[#4B5563] dark:text-amber-300 hover:bg-white dark:hover:bg-[#2A2742] hover:border-indigo-300 dark:hover:border-indigo-500/40 transition cursor-pointer shrink-0"
  >
          {colorMode === "dark" ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4 text-[#4F46E5]" />}
        </button>

        {/* Authenticated User Role Badge (Read-only, Non-Clickable) */}
        <div
    data-testid="topbar-role-badge"
    aria-label={`Authenticated role: ${roleBadge.label}`}
    title={`Role: ${roleBadge.label}`}
    className={`inline-flex items-center gap-1.5 h-8 px-2 sm:px-2.5 rounded-xl border text-[10.5px] sm:text-xs font-semibold tracking-tight whitespace-nowrap select-none shrink-0 shadow-2xs ${roleBadge.badgeClass}`}
  >
          <Shield className="hidden sm:inline-block w-3.5 h-3.5 shrink-0 opacity-90" />
          <span>{roleBadge.label}</span>
        </div>

        <PWAInstallButton />

        {/* Notifications Popover */}
        <div className="relative">
          <button
    type="button"
    onClick={() => {
      setIsNotificationsOpen(!isNotificationsOpen);
      setIsProfileOpen(false);
    }}
    aria-expanded={isNotificationsOpen}
    className="w-7.5 h-7.5 sm:w-8 sm:h-8 flex items-center justify-center text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-white hover:bg-[#F5F6FA] dark:hover:bg-[#221F35] rounded-xl relative transition cursor-pointer shrink-0"
    aria-label="View notifications"
  >
            <Bell className="w-4 h-4" />
            <span
    className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full ring-2 ring-white dark:ring-[#181627]"
    style={{ backgroundColor: "var(--school-primary, #4F46E5)" }}
  />
          </button>

          {isNotificationsOpen && <div className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-auto sm:mt-2 w-[calc(100vw-1.5rem)] max-w-80 sm:w-80 max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-xl border border-[#E5E7EB] dark:border-[#2D2A45] bg-white dark:bg-[#181627] shadow-xl p-3 z-50 sp-dropdown-enter">
              <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB] dark:border-[#2D2A45]">
                <span className="text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">
                  Notifications & Alerts
                </span>
                <button
    type="button"
    onClick={() => setIsNotificationsOpen(false)}
    className="text-[11px] font-medium cursor-pointer hover:underline"
    style={{ color: "var(--school-primary, #4F46E5)" }}
  >
                  Dismiss
                </button>
              </div>
              <div className="mt-2 space-y-2 text-xs">
                <div className="p-2.5 bg-[#F8F9FC] dark:bg-[#221F35] rounded-lg border border-[#E5E7EB] dark:border-[#2D2A45]">
                  <p className="font-medium text-[#1E1B2E] dark:text-[#F3F4F6]">
                    Attendance Register Synced
                  </p>
                  <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                    {presentToday} present and {absentToday} absent recorded in today&apos;s cohort
                    register.
                  </p>
                  <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] mt-1 block font-mono">
                    {dateDisplay.full}
                  </span>
                </div>
                {latestStudent && <div className="p-2.5 rounded-lg hover:bg-[#F8F9FC] dark:hover:bg-[#221F35] border border-transparent hover:border-[#E5E7EB] dark:hover:border-[#2D2A45]">
                    <p className="font-medium text-[#1E1B2E] dark:text-[#F3F4F6]">
                      Active Student Record
                    </p>
                    <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                      {latestStudent.name} ({latestStudent.class} · Roll #{latestStudent.rollNo})
                      active in registry.
                    </p>
                    <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] mt-1 block font-mono">
                      Admitted {latestStudent.admissionDate}
                    </span>
                  </div>}
                {nextScheduledExam && <div className="p-2.5 rounded-lg hover:bg-[#F8F9FC] dark:hover:bg-[#221F35] border border-transparent hover:border-[#E5E7EB] dark:hover:border-[#2D2A45]">
                    <p className="font-medium text-[#1E1B2E] dark:text-[#F3F4F6]">
                      Examination Schedule
                    </p>
                    <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                      {nextScheduledExam.name} · {nextScheduledExam.schedules.length} subject slots
                      configured.
                    </p>
                  </div>}
              </div>
            </div>}
        </div>

        {/* User Profile Dropdown */}
        <div className="relative">
          <button
    type="button"
    onClick={() => {
      setIsProfileOpen(!isProfileOpen);
      setIsNotificationsOpen(false);
    }}
    aria-expanded={isProfileOpen}
    aria-label="Open user profile menu"
    className="flex items-center gap-2 pl-0.5 sm:pl-1 h-8 cursor-pointer focus:outline-none"
  >
            <div
    className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ring-2 ring-white dark:ring-[#2D2A45] shadow-xs"
    style={{
      backgroundColor: "var(--school-primary, #4F46E5)",
      color: "var(--school-primary-fg, #FFFFFF)"
    }}
  >
              {currentUser.name.split(" ").map((n) => n[0]).slice(0, 2).join("")}
            </div>
            <div className="hidden xl:flex flex-col text-left">
              <span className="text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] leading-tight">
                {currentUser.name}
              </span>
              <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] leading-tight truncate max-w-[130px]">
                {currentUser.designation || roleBadge.label}
              </span>
            </div>
            <ChevronDown className="w-3 h-3 text-[#6B7280] dark:text-[#9CA3AF] hidden xl:block" />
          </button>

          {isProfileOpen && <div className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-auto sm:mt-2 w-[calc(100vw-1.5rem)] max-w-64 sm:w-60 max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-xl border border-[#E5E7EB] dark:border-[#2D2A45] bg-white dark:bg-[#181627] shadow-xl py-1 z-50 sp-dropdown-enter">
              <div className="px-4 py-2.5 border-b border-[#E5E7EB] dark:border-[#2D2A45]">
                <p className="text-xs font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">
                  {currentUser.name}
                </p>
                <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] truncate">
                  {currentUser.email}
                </p>
                <p
    className="text-[10px] font-semibold mt-1"
    style={{ color: "var(--school-primary, #4F46E5)" }}
  >
                  {authenticatedRole === "super-admin"
                    ? `${platformSettings?.mainAdminBranding?.appName || "SchoolPro"} · Cloud`
                    : activeSchool.name}
                </p>
                {authenticatedRole !== "super-admin" && activeSchool?.campusName && <p className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] font-mono">
                    {activeSchool.campusName}
                  </p>}
              </div>
              <div className="p-1 text-xs text-[#1E1B2E] dark:text-[#F3F4F6]">
                <button
    type="button"
    onClick={() => {
      setIsProfileOpen(false);
      if (onNavigate) onNavigate("settings");
    }}
    className="w-full flex items-center gap-2 px-3 py-1.5 rounded-md hover:bg-[#F5F6FA] dark:hover:bg-[#221F35] text-left cursor-pointer"
  >
                  <User className="w-3.5 h-3.5 text-[#6B7280] dark:text-[#9CA3AF]" />
                  <span>Profile Information</span>
                </button>
                {authenticatedRole === "school-admin" && <button
    type="button"
    onClick={() => {
      setIsProfileOpen(false);
      if (onNavigate) onNavigate("theme-settings");
    }}
    className="w-full flex items-center gap-2 px-3 py-1.5 rounded-md hover:bg-[#F5F6FA] dark:hover:bg-[#221F35] text-left cursor-pointer"
  >
                    <Palette className="w-3.5 h-3.5 text-[#6B7280] dark:text-[#9CA3AF]" />
                    <span>School Theme Settings</span>
                  </button>}
                <button
    type="button"
    onClick={() => {
      setIsProfileOpen(false);
      if (onNavigate) onNavigate("settings");
    }}
    className="w-full flex items-center gap-2 px-3 py-1.5 rounded-md hover:bg-[#F5F6FA] dark:hover:bg-[#221F35] text-left cursor-pointer"
  >
                  <Building className="w-3.5 h-3.5 text-[#6B7280] dark:text-[#9CA3AF]" />
                  <span>Institution Details</span>
                </button>
                {onOpenChangePassword && <button
    type="button"
    onClick={() => {
      setIsProfileOpen(false);
      onOpenChangePassword();
    }}
    className="w-full flex items-center gap-2 px-3 py-1.5 rounded-md hover:bg-[#F5F6FA] dark:hover:bg-[#221F35] text-left cursor-pointer"
  >
                    <KeyRound className="w-3.5 h-3.5 text-[#6B7280] dark:text-[#9CA3AF]" />
                    <span>Change Password</span>
                  </button>}
                <div className="my-1 border-t border-[#E5E7EB] dark:border-[#2D2A45]" />
                <button
    type="button"
    onClick={() => {
      setIsProfileOpen(false);
      if (onLogout) onLogout();
    }}
    className="w-full flex items-center gap-2 px-3 py-1.5 rounded-md hover:bg-rose-50 dark:hover:bg-rose-500/15 text-[#E11D48] dark:text-rose-400 text-left cursor-pointer"
  >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out Session</span>
                </button>
              </div>
            </div>}
        </div>
      </div>
    </header>;
};
export {
  Header
};
