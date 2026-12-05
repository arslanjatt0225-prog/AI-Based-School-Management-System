import React, { useState, useMemo, useRef, useEffect } from 'react';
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
  Check,
  LogOut,
  Building,
  Palette,
  Building2,
  CalendarDays,
  Sun,
  Moon,
} from 'lucide-react';
import { RoleType, UserProfile } from '../../types';
import { ColorMode } from '../../hooks/useThemeMode';
import { PWAInstallButton } from '../shared/PWAInstallButton';
import { cn } from '../../lib/utils';
import { useSchoolData } from '../../context/SchoolDataContext';

interface HeaderProps {
  currentRole: RoleType;
  onChangeRole: (role: RoleType) => void;
  currentUser: UserProfile;
  currentNav: string;
  onOpenMobileMenu: () => void;
  isSidebarCollapsed?: boolean;
  onToggleSidebar?: () => void;
  canGoBack?: boolean;
  onGoBack?: () => void;
  colorMode: ColorMode;
  onToggleColorMode: () => void;
  onSearchClick: () => void;
  onNavigate?: (navId: string) => void;
  onLogout?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentRole,
  onChangeRole,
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
}) => {
  const [isRoleDropdownOpen, setIsRoleDropdownOpen] = useState(false);
  const [isTenantDropdownOpen, setIsTenantDropdownOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const headerRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const closeAll = () => {
      setIsRoleDropdownOpen(false);
      setIsTenantDropdownOpen(false);
      setIsNotificationsOpen(false);
      setIsProfileOpen(false);
    };
    const handlePointerDown = (e: MouseEvent | TouchEvent) => {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        closeAll();
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeAll();
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('touchstart', handlePointerDown, { passive: true });
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('touchstart', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  const {
    activeSchool,
    schools,
    setActiveSchoolId,
    students,
    attendanceRecords,
    examinations,
    showToast,
  } = useSchoolData();

  const currentFormattedDate = useMemo(() => {
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date());
  }, []);

  const presentToday = attendanceRecords.filter((r) => r.status === 'present').length;
  const absentToday = attendanceRecords.filter((r) => r.status === 'absent').length;
  const latestStudent = students.find((s) => s.schoolId === activeSchool.id) || students[0];
  const nextScheduledExam = examinations[0];

  const rolesList: { role: RoleType; label: string; desc: string }[] = [
    { role: 'super-admin', label: 'Super Admin', desc: 'Platform tenant governance' },
    { role: 'school-admin', label: 'School Admin', desc: 'Complete school & exam operations' },
    { role: 'teacher', label: 'Teacher', desc: 'Classroom & AI exam generation' },
    { role: 'accountant', label: 'Accountant', desc: 'Fees, challans & collections' },
    { role: 'receptionist', label: 'Receptionist', desc: 'Admissions & student entry' },
    { role: 'student', label: 'Student', desc: 'Personal results & attendance' },
  ];

  const formatNavTitle = (id: string) => {
    if (id === 'overview') return 'Dashboard';
    return id
      .split('-')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  return (
    <header
      ref={headerRef}
      className="sticky top-0 md:static z-30 shrink-0 relative flex h-14 sm:h-15 items-center justify-between border-b border-[#E2E8F0] dark:border-[#262C47] bg-white/90 dark:bg-[#141729]/90 backdrop-blur-md px-2.5 sm:px-5 gap-1.5 sm:gap-2 transition-colors duration-200"
    >
      <span
        aria-hidden="true"
        className="absolute inset-x-0 top-0 h-[2px] opacity-85"
        style={{
          background:
            'linear-gradient(90deg, var(--school-primary, #4F46E5), var(--school-accent, #7C3AED), #06B6D4)',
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

        {onToggleSidebar && (
          <button
            type="button"
            onClick={onToggleSidebar}
            className="hidden md:flex w-8 h-8 items-center justify-center text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-white hover:bg-[#EEF3FC] dark:hover:bg-[#1B2036] rounded-xl transition cursor-pointer shrink-0"
            aria-label={isSidebarCollapsed ? 'Expand navigation' : 'Collapse navigation'}
            title={isSidebarCollapsed ? 'Expand navigation' : 'Collapse navigation'}
          >
            {isSidebarCollapsed ? (
              <PanelLeftOpen className="w-4 h-4" />
            ) : (
              <PanelLeftClose className="w-4 h-4" />
            )}
          </button>
        )}

        {canGoBack && onGoBack && (
          <button
            type="button"
            onClick={onGoBack}
            aria-label="Go back to previous page"
            title="Back to previous view"
            className="w-8 h-8 flex items-center justify-center rounded-xl border border-[#E2E8F0] dark:border-[#262C47] bg-[#F7F9FE] dark:bg-[#1B2036] text-[#475569] dark:text-[#CBD5E1] hover:text-[#4F46E5] dark:hover:text-indigo-300 hover:border-indigo-300 dark:hover:border-indigo-500/40 transition cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
          </button>
        )}

        <div className="flex items-center gap-2 min-w-0">
          <span
            className="hidden sm:inline-block w-2 h-2 rounded-full shrink-0 shadow-xs"
            style={{ backgroundColor: 'var(--school-primary, #4F46E5)' }}
          />
          <h2 className="font-extrabold text-sm sm:text-[15px] text-[#14182E] dark:text-[#F1F5F9] tracking-tight truncate">
            {formatNavTitle(currentNav)}
          </h2>
          <span className="text-[#CBD5E1] dark:text-[#334155] hidden sm:inline" aria-hidden="true">
            /
          </span>
          <span
            className="hidden sm:inline text-xs font-bold truncate"
            style={{ color: 'var(--school-primary, #4F46E5)' }}
          >
            Al Miftah Academy
          </span>
          {currentRole !== 'super-admin' && activeSchool && (
            <>
              <span className="text-[#CBD5E1] dark:text-[#334155] hidden lg:inline" aria-hidden="true">
                ·
              </span>
              <span className="hidden lg:inline text-xs font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
                {activeSchool.name} ({activeSchool.campusName})
              </span>
            </>
          )}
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

      {/* Right Controls */}
      <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
        {/* Live Formatted Current Date */}
        <div
          className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F5F6FA] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] text-[11px] text-[#4B5563] dark:text-[#D1D5DB] font-medium whitespace-nowrap"
          title="Current system date"
        >
          <CalendarDays
            className="w-3.5 h-3.5 shrink-0"
            style={{ color: 'var(--school-primary, #4F46E5)' }}
          />
          <span className="tabular-nums">{currentFormattedDate}</span>
        </div>

        {/* Compact Search Trigger */}
        <button
          type="button"
          onClick={onSearchClick}
          aria-label="Open global search"
          className="xl:hidden w-8 h-8 flex items-center justify-center text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-white hover:bg-[#F5F6FA] dark:hover:bg-[#221F35] rounded-lg transition-colors duration-150 cursor-pointer"
        >
          <Search className="w-4 h-4" />
        </button>

        {/* Light / Dark Mode Toggle */}
        <button
          type="button"
          onClick={onToggleColorMode}
          aria-label={colorMode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          title={colorMode === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          data-testid="theme-mode-toggle"
          className="w-8 h-8 flex items-center justify-center rounded-lg border border-[#E5E7EB] dark:border-[#2D2A45] bg-[#F8F9FC] dark:bg-[#221F35] text-[#4B5563] dark:text-amber-300 hover:bg-white dark:hover:bg-[#2A2742] hover:border-indigo-300 dark:hover:border-indigo-500/40 transition cursor-pointer shrink-0"
        >
          {colorMode === 'dark' ? (
            <Sun className="w-4 h-4" />
          ) : (
            <Moon className="w-4 h-4 text-[#4F46E5]" />
          )}
        </button>

        {/* School Tenant Switcher for Non-Super-Admin Sessions */}
        {currentRole !== 'super-admin' && (
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setIsTenantDropdownOpen(!isTenantDropdownOpen);
                setIsRoleDropdownOpen(false);
                setIsNotificationsOpen(false);
                setIsProfileOpen(false);
              }}
              aria-expanded={isTenantDropdownOpen}
              aria-label="Switch active school tenant"
              className="flex items-center gap-1.5 px-2 sm:px-2.5 h-8 rounded-lg border border-[#E5E7EB] dark:border-[#2D2A45] bg-[#F8F9FC] dark:bg-[#221F35] hover:bg-white dark:hover:bg-[#2A2742] text-xs font-medium text-[#1E1B2E] dark:text-[#F3F4F6] transition cursor-pointer whitespace-nowrap"
              title="Switch active school tenant session"
            >
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: 'var(--school-primary, #4F46E5)' }}
              />
              <span className="hidden lg:inline max-w-[125px] truncate font-semibold">
                {activeSchool.name}
              </span>
              <span className="lg:hidden font-semibold font-mono text-[11px]">
                {activeSchool.code.split('-')[0]}
              </span>
              <ChevronDown className="w-3 h-3 text-[#6B7280] dark:text-[#9CA3AF] hidden min-[360px]:inline-block" />
            </button>

            {isTenantDropdownOpen && (
              <div className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-auto sm:mt-2 w-[calc(100vw-1.5rem)] max-w-72 sm:w-72 max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-xl border border-[#E5E7EB] dark:border-[#2D2A45] bg-white dark:bg-[#181627] shadow-xl py-1 z-50 sp-dropdown-enter">
                <div className="px-3 py-2 border-b border-[#E5E7EB] dark:border-[#2D2A45]">
                  <p className="text-[11px] font-semibold text-[#6B7280] dark:text-[#9CA3AF]">
                    Active School Tenant Session
                  </p>
                </div>
                <div className="p-1.5 space-y-1">
                  {schools.filter((sch) => sch.status !== 'deleted').map((sch) => {
                    const isSelected = sch.id === activeSchool.id;
                    return (
                      <button
                        key={sch.id}
                        type="button"
                        onClick={() => {
                          setActiveSchoolId(sch.id);
                          setIsTenantDropdownOpen(false);
                          showToast({
                            type: 'info',
                            message: `Switched to ${sch.name}`,
                            description: `Loaded isolated data and theme palette for ${sch.campusName}.`,
                          });
                        }}
                        className={cn(
                          'w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-left text-xs transition cursor-pointer',
                          isSelected
                            ? 'bg-indigo-50 dark:bg-indigo-500/20 text-[#1E1B2E] dark:text-white font-semibold'
                            : 'text-[#1E1B2E] dark:text-[#D1D5DB] hover:bg-[#F5F6FA] dark:hover:bg-[#221F35]'
                        )}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Building2
                            className="w-4 h-4 shrink-0"
                            style={{ color: sch.primaryColor || '#4F46E5' }}
                          />
                          <div className="min-w-0">
                            <p className="font-semibold truncate">{sch.name}</p>
                            <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] truncate">
                              {sch.campusName}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/10"
                            style={{ backgroundColor: sch.primaryColor || '#4F46E5' }}
                          />
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/10"
                            style={{ backgroundColor: sch.secondaryColor || '#1E1B4B' }}
                          />
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/10"
                            style={{ backgroundColor: sch.accentColor || '#6366F1' }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Role Switcher Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setIsRoleDropdownOpen(!isRoleDropdownOpen);
              setIsTenantDropdownOpen(false);
              setIsNotificationsOpen(false);
              setIsProfileOpen(false);
            }}
            aria-expanded={isRoleDropdownOpen}
            aria-label="Switch role persona"
            className="flex items-center gap-1 sm:gap-1.5 px-2 sm:px-2.5 h-8 rounded-lg border border-[#E5E7EB] dark:border-[#2D2A45] bg-[#F8F9FC] dark:bg-[#221F35] hover:bg-white dark:hover:bg-[#2A2742] text-xs font-medium text-[#1E1B2E] dark:text-[#F3F4F6] transition cursor-pointer whitespace-nowrap"
            title="Switch role persona"
          >
            <Shield
              className="w-3.5 h-3.5 shrink-0"
              style={{ color: 'var(--school-primary, #4F46E5)' }}
            />
            <span className="font-semibold hidden sm:inline capitalize">
              {currentUser.role.replace('-', ' ')}
            </span>
            <span className="hidden min-[380px]:inline sm:hidden capitalize text-[11px]">
              {currentRole.split('-')[0]}
            </span>
            <ChevronDown className="w-3 h-3 text-[#6B7280] dark:text-[#9CA3AF]" />
          </button>

          {isRoleDropdownOpen && (
            <div className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-auto sm:mt-2 w-[calc(100vw-1.5rem)] max-w-64 sm:w-64 max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-xl border border-[#E5E7EB] dark:border-[#2D2A45] bg-white dark:bg-[#181627] shadow-xl py-1 z-50 sp-dropdown-enter">
              <div className="px-3 py-2 border-b border-[#E5E7EB] dark:border-[#2D2A45]">
                <p className="text-[11px] font-semibold text-[#6B7280] dark:text-[#9CA3AF]">
                  Switch Role Persona
                </p>
              </div>
              <div className="p-1 space-y-0.5">
                {rolesList.map((r) => (
                  <button
                    key={r.role}
                    type="button"
                    onClick={() => {
                      onChangeRole(r.role);
                      setIsRoleDropdownOpen(false);
                    }}
                    className={cn(
                      'w-full flex items-start gap-2.5 px-3 py-2 rounded-lg text-left text-xs transition cursor-pointer',
                      currentRole === r.role
                        ? 'bg-indigo-50 dark:bg-indigo-500/20 text-[#1E1B2E] dark:text-white font-semibold'
                        : 'text-[#1E1B2E] dark:text-[#D1D5DB] hover:bg-[#F5F6FA] dark:hover:bg-[#221F35]'
                    )}
                  >
                    <div className="mt-0.5">
                      {currentRole === r.role ? (
                        <Check
                          className="w-3.5 h-3.5"
                          style={{ color: 'var(--school-primary, #4F46E5)' }}
                        />
                      ) : (
                        <span className="w-3.5 h-3.5 block rounded-full border border-[#D1D5DB] dark:border-[#373452]" />
                      )}
                    </div>
                    <div>
                      <p className="font-medium">{r.label}</p>
                      <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-normal">
                        {r.desc}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <PWAInstallButton />

        {/* Notifications Popover */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setIsNotificationsOpen(!isNotificationsOpen);
              setIsRoleDropdownOpen(false);
              setIsTenantDropdownOpen(false);
              setIsProfileOpen(false);
            }}
            aria-expanded={isNotificationsOpen}
            className="w-8 h-8 flex items-center justify-center text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-white hover:bg-[#F5F6FA] dark:hover:bg-[#221F35] rounded-lg relative transition cursor-pointer"
            aria-label="View notifications"
          >
            <Bell className="w-4 h-4" />
            <span
              className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full ring-2 ring-white dark:ring-[#181627]"
              style={{ backgroundColor: 'var(--school-primary, #4F46E5)' }}
            />
          </button>

          {isNotificationsOpen && (
            <div className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-auto sm:mt-2 w-[calc(100vw-1.5rem)] max-w-80 sm:w-80 max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-xl border border-[#E5E7EB] dark:border-[#2D2A45] bg-white dark:bg-[#181627] shadow-xl p-3 z-50 sp-dropdown-enter">
              <div className="flex items-center justify-between pb-2 border-b border-[#E5E7EB] dark:border-[#2D2A45]">
                <span className="text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">
                  Notifications & Alerts
                </span>
                <button
                  type="button"
                  onClick={() => setIsNotificationsOpen(false)}
                  className="text-[11px] font-medium cursor-pointer hover:underline"
                  style={{ color: 'var(--school-primary, #4F46E5)' }}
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
                    {currentFormattedDate}
                  </span>
                </div>
                {latestStudent && (
                  <div className="p-2.5 rounded-lg hover:bg-[#F8F9FC] dark:hover:bg-[#221F35] border border-transparent hover:border-[#E5E7EB] dark:hover:border-[#2D2A45]">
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
                  </div>
                )}
                {nextScheduledExam && (
                  <div className="p-2.5 rounded-lg hover:bg-[#F8F9FC] dark:hover:bg-[#221F35] border border-transparent hover:border-[#E5E7EB] dark:hover:border-[#2D2A45]">
                    <p className="font-medium text-[#1E1B2E] dark:text-[#F3F4F6]">
                      Examination Schedule
                    </p>
                    <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                      {nextScheduledExam.name} · {nextScheduledExam.schedules.length} subject slots
                      configured.
                    </p>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setIsProfileOpen(!isProfileOpen);
              setIsRoleDropdownOpen(false);
              setIsTenantDropdownOpen(false);
              setIsNotificationsOpen(false);
            }}
            aria-expanded={isProfileOpen}
            aria-label="Open user profile menu"
            className="flex items-center gap-2 pl-0.5 sm:pl-1 h-8 cursor-pointer focus:outline-none"
          >
            <div
              className="w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold ring-2 ring-white dark:ring-[#2D2A45] shadow-xs"
              style={{
                backgroundColor: 'var(--school-primary, #4F46E5)',
                color: 'var(--school-primary-fg, #FFFFFF)',
              }}
            >
              {currentUser.name
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')}
            </div>
            <div className="hidden xl:flex flex-col text-left">
              <span className="text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] leading-tight">
                {currentUser.name}
              </span>
              <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] leading-tight truncate max-w-[130px]">
                {currentUser.designation || currentUser.role}
              </span>
            </div>
            <ChevronDown className="w-3 h-3 text-[#6B7280] dark:text-[#9CA3AF] hidden xl:block" />
          </button>

          {isProfileOpen && (
            <div className="fixed sm:absolute right-3 sm:right-0 top-14 sm:top-auto sm:mt-2 w-[calc(100vw-1.5rem)] max-w-64 sm:w-60 max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-xl border border-[#E5E7EB] dark:border-[#2D2A45] bg-white dark:bg-[#181627] shadow-xl py-1 z-50 sp-dropdown-enter">
              <div className="px-4 py-2.5 border-b border-[#E5E7EB] dark:border-[#2D2A45]">
                <p className="text-xs font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">
                  {currentUser.name}
                </p>
                <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] truncate">
                  {currentUser.email}
                </p>
                <p
                  className="text-[10px] font-semibold mt-1"
                  style={{ color: 'var(--school-primary, #4F46E5)' }}
                >
                  {currentRole === 'super-admin' ? 'Al Miftah Academy · Cloud' : activeSchool.name}
                </p>
                {currentRole !== 'super-admin' && activeSchool?.campusName && (
                  <p className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] font-mono">
                    {activeSchool.campusName}
                  </p>
                )}
              </div>
              <div className="p-1 text-xs text-[#1E1B2E] dark:text-[#F3F4F6]">
                <button
                  type="button"
                  onClick={() => {
                    setIsProfileOpen(false);
                    if (onNavigate) onNavigate('settings');
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 rounded-md hover:bg-[#F5F6FA] dark:hover:bg-[#221F35] text-left cursor-pointer"
                >
                  <User className="w-3.5 h-3.5 text-[#6B7280] dark:text-[#9CA3AF]" />
                  <span>Profile Information</span>
                </button>
                {currentRole === 'school-admin' && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsProfileOpen(false);
                      if (onNavigate) onNavigate('theme-settings');
                    }}
                    className="w-full flex items-center gap-2 px-3 py-1.5 rounded-md hover:bg-[#F5F6FA] dark:hover:bg-[#221F35] text-left cursor-pointer"
                  >
                    <Palette className="w-3.5 h-3.5 text-[#6B7280] dark:text-[#9CA3AF]" />
                    <span>School Theme Settings</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsProfileOpen(false);
                    if (onNavigate) onNavigate('settings');
                  }}
                  className="w-full flex items-center gap-2 px-3 py-1.5 rounded-md hover:bg-[#F5F6FA] dark:hover:bg-[#221F35] text-left cursor-pointer"
                >
                  <Building className="w-3.5 h-3.5 text-[#6B7280] dark:text-[#9CA3AF]" />
                  <span>Institution Details</span>
                </button>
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
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
