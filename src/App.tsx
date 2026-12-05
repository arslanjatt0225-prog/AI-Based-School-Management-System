/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { AlertTriangle, Eye, Lock, LogOut, ShieldAlert, X } from 'lucide-react';
import { Sidebar } from './components/layout/Sidebar';
import { Header } from './components/layout/Header';
import { GlobalSearchModal } from './components/shared/GlobalSearchModal';
import { TenantLoginScreen } from './components/shared/TenantLoginScreen';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { useThemeMode } from './hooks/useThemeMode';
import {
  DEFAULT_SCHOOL_THEME,
  getSchoolTheme,
  getThemeCssVariables,
} from './lib/theme';

// Dashboards
import { SuperAdminDashboard } from './features/dashboard/SuperAdminDashboard';
import { SchoolAdminDashboard } from './features/dashboard/SchoolAdminDashboard';
import {
  TeacherDashboard,
  AccountantDashboard,
  ReceptionistDashboard,
} from './features/dashboard/RoleDashboards';
import {
  StudentDashboard,
  StudentAttendanceView,
  StudentResultsView,
  StudentProfileAndFeesView,
} from './features/student-portal/StudentPortalViews';

// AI Examination Modules (C1 - C6)
import { TextbookIngestionView } from './features/textbooks/TextbookIngestionView';
import { QuestionGenerationView } from './features/questions/QuestionGenerationView';
import { PaperBlueprintBuilder } from './features/papers/PaperBlueprintBuilder';
import { DuplicateDetectionView } from './features/papers/DuplicateDetectionView';
import { ItemAnalysisView } from './features/analytics/ItemAnalysisView';
import { TenantSecurityMessagingView } from './features/security/TenantSecurityMessagingView';

// Core Product Features UI
import { StudentsModuleView } from './features/students/StudentsModuleView';
import { FacultyModuleView } from './features/faculty/FacultyModuleView';
import { ClassesModuleView } from './features/classes/ClassesModuleView';
import { AttendanceView } from './features/attendance/AttendanceView';
import { FeeManagementView } from './features/fees/FeeManagementView';
import { ReportCardsView } from './features/reports/ReportCardsView';
import { AcademicOperationsView } from './features/academic/AcademicOperationsView';
import { SchoolSettingsView } from './features/settings/SchoolSettingsView';
import { ExaminationModuleView } from './features/examinations/ExaminationModuleView';

import { mockUsers } from './services/mockData';
import { useSchoolData } from './context/SchoolDataContext';
import { RoleType } from './types';

export default function App() {
  const [currentRole, setCurrentRole] = useState<RoleType>('school-admin');
  const [currentNav, setCurrentNav] = useState<string>('overview');
  const [navHistory, setNavHistory] = useState<string[]>([]);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState<boolean>(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(false);
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);
  const [isSignedOut, setIsSignedOut] = useState<boolean>(false);
  const mainScrollRef = useRef<HTMLDivElement>(null);

  const { colorMode, isDark, toggleColorMode } = useThemeMode();

  useEffect(() => {
    mainScrollRef.current?.scrollTo({ top: 0 });
  }, [currentNav, currentRole]);

  const {
    activeSchool,
    schools,
    setActiveSchoolId,
    previewThemeSchoolId,
    setPreviewThemeSchoolId,
    syncSessionContext,
    getSchoolPortalAccess,
    showToast,
  } = useSchoolData();
  const isOnline = useOnlineStatus();
  const baseUser = mockUsers[currentRole] || mockUsers['school-admin'];
  const currentUser = {
    ...baseUser,
    schoolId: activeSchool.id,
    schoolName: activeSchool.name,
    schoolLogo: activeSchool.logoUrl,
    campusName: activeSchool.campusName,
  };

  useEffect(() => {
    syncSessionContext(currentRole, currentUser.id, currentUser.name, activeSchool.id);
  }, [currentRole, currentUser.id, currentUser.name, activeSchool.id, syncSessionContext]);

  const portalAccess = useMemo(
    () => (currentRole === 'super-admin' ? null : getSchoolPortalAccess(activeSchool.id)),
    [currentRole, activeSchool.id, getSchoolPortalAccess]
  );

  // Multi-Tenant Theme Resolution (Isolated per School; Super Admin uses Indigo default or read-only preview)
  const previewedSchool =
    currentRole === 'super-admin' && previewThemeSchoolId
      ? schools.find((s) => s.id === previewThemeSchoolId)
      : undefined;

  const activeTheme = useMemo(() => {
    if (currentRole === 'super-admin') {
      return previewedSchool ? getSchoolTheme(previewedSchool) : DEFAULT_SCHOOL_THEME;
    }
    return getSchoolTheme(activeSchool);
  }, [currentRole, activeSchool, previewedSchool]);

  const themeCssVars = useMemo(
    () => getThemeCssVariables(activeTheme, isDark),
    [activeTheme, isDark]
  );

  // Apply CSS variables to :root so modals, portals, buttons & tooltips all inherit active theme
  useEffect(() => {
    const root = document.documentElement;
    Object.entries(themeCssVars).forEach(([key, value]) => {
      root.style.setProperty(key, value);
    });
  }, [themeCssVars]);

  const navigateTo = useCallback((nextNav: string) => {
    setCurrentNav((prev) => {
      if (prev !== nextNav) {
        setNavHistory((hist) => [...hist.slice(-19), prev]);
      }
      return nextNav;
    });
  }, []);

  const handleGoBack = useCallback(() => {
    setNavHistory((hist) => {
      if (hist.length === 0) return hist;
      const previous = hist[hist.length - 1];
      setCurrentNav(previous);
      return hist.slice(0, -1);
    });
  }, []);

  const handleRoleChange = (newRole: RoleType) => {
    setCurrentRole(newRole);
    setNavHistory([]);
    if (newRole !== 'super-admin' && previewThemeSchoolId) {
      setPreviewThemeSchoolId(null);
    }
    if (newRole === 'student') {
      setCurrentNav('student-dashboard');
    } else {
      setCurrentNav('overview');
    }
  };

  const handleLogout = () => {
    setPreviewThemeSchoolId(null);
    setNavHistory([]);
    setIsSignedOut(true);
    showToast({
      type: 'info',
      message: 'Signed out of workspace session.',
      description: 'Select a school tenant and role to sign back in.',
    });
  };

  const handleSignIn = (schoolId: string, role: RoleType) => {
    setActiveSchoolId(schoolId);
    handleRoleChange(role);
    setIsSignedOut(false);
    const signedSchool = schools.find((s) => s.id === schoolId);
    showToast({
      type: 'success',
      message:
        role === 'super-admin'
          ? 'Signed in as Super Admin'
          : `Signed into ${signedSchool?.name || 'School'}`,
      description:
        role === 'super-admin'
          ? 'Platform governance console active.'
          : 'Loaded isolated tenant records and school theme palette.',
    });
  };

  const renderActiveView = () => {
    // Strict Student Portal Isolation (No access to admin/teacher/other-student controls)
    if (currentRole === 'student') {
      switch (currentNav) {
        case 'student-dashboard':
        case 'overview':
          return <StudentDashboard onNavigate={navigateTo} />;
        case 'online-exams':
          return <ExaminationModuleView currentRole="student" defaultTab="online-exams" />;
        case 'exam-schedule':
          return <ExaminationModuleView currentRole="student" defaultTab="schedule" />;
        case 'student-attendance':
        case 'attendance':
          return <StudentAttendanceView onNavigate={navigateTo} />;
        case 'student-results':
        case 'report-cards':
          return <StudentResultsView onNavigate={navigateTo} />;
        case 'settings':
          return <StudentProfileAndFeesView onNavigate={navigateTo} />;
        default:
          return <StudentDashboard onNavigate={navigateTo} />;
      }
    }

    switch (currentNav) {
      case 'overview':
        if (currentRole === 'super-admin') {
          return <SuperAdminDashboard onNavigate={navigateTo} activeSection="overview" />;
        }
        if (currentRole === 'teacher') {
          return <TeacherDashboard onNavigate={navigateTo} />;
        }
        if (currentRole === 'accountant') {
          return <AccountantDashboard onNavigate={navigateTo} />;
        }
        if (currentRole === 'receptionist') {
          return <ReceptionistDashboard onNavigate={navigateTo} />;
        }
        return <SchoolAdminDashboard onNavigate={navigateTo} schoolId={currentUser.schoolId} />;

      // Super Admin specific views
      case 'schools':
        return <SuperAdminDashboard onNavigate={navigateTo} activeSection="schools" />;
      case 'subscriptions':
        return <SuperAdminDashboard onNavigate={navigateTo} activeSection="subscriptions" />;
      case 'plans':
        return <SuperAdminDashboard onNavigate={navigateTo} activeSection="plans" />;
      case 'school-users':
        return <SuperAdminDashboard onNavigate={navigateTo} activeSection="users" />;
      case 'platform-analytics':
        return <SuperAdminDashboard onNavigate={navigateTo} activeSection="analytics" />;

      // AI Examination Modules (C1 through C6)
      case 'textbooks':
        return <TextbookIngestionView />;

      case 'question-generation':
        return <QuestionGenerationView />;

      case 'paper-blueprints':
      case 'paper-assembly':
        return <PaperBlueprintBuilder />;

      case 'duplicate-detection':
        return <DuplicateDetectionView />;

      case 'item-analysis':
      case 'academic-analytics':
        return <ItemAnalysisView />;

      case 'notifications':
        return <TenantSecurityMessagingView />;

      // Core Product Features — Dedicated Modules
      case 'admissions':
        return <StudentsModuleView key="admissions-view" currentRole={currentRole} viewVariant="admissions" />;

      case 'students':
      case 'excel-import':
      case 'student-search':
        return <StudentsModuleView key="students-view" currentRole={currentRole} viewVariant="directory" />;

      case 'faculty':
      case 'teachers':
        return <FacultyModuleView currentRole={currentRole} />;

      case 'classes':
        return <ClassesModuleView currentRole={currentRole} />;

      case 'curriculum':
        return (
          <AcademicOperationsView
            viewMode="curriculum"
            onNavigate={navigateTo}
            schoolId={currentUser.schoolId}
          />
        );

      // AI Examination Management Suite
      case 'examinations':
      case 'exams':
        return <ExaminationModuleView currentRole={currentRole} defaultTab="dashboard" />;
      case 'create-exam':
        return <ExaminationModuleView currentRole={currentRole} defaultTab="create-exam" />;
      case 'exam-schedule':
        return <ExaminationModuleView currentRole={currentRole} defaultTab="schedule" />;
      case 'paper-generator':
        return <ExaminationModuleView currentRole={currentRole} defaultTab="generator" />;
      case 'study-material':
        return <ExaminationModuleView currentRole={currentRole} defaultTab="study-material" />;
      case 'online-exams':
        return <ExaminationModuleView currentRole={currentRole} defaultTab="online-exams" />;
      case 'marks-entry':
      case 'exam-marks':
        return <ExaminationModuleView currentRole={currentRole} defaultTab="marks-entry" />;
      case 'question-bank':
        return currentRole === 'teacher' ? (
          <QuestionGenerationView />
        ) : (
          <ExaminationModuleView currentRole={currentRole} defaultTab="question-bank" />
        );
      case 'exam-settings':
        return <ExaminationModuleView currentRole={currentRole} defaultTab="settings" />;

      case 'attendance':
      case 'student-attendance':
        return <AttendanceView schoolId={currentUser.schoolId} />;

      case 'fees':
      case 'fee-challans':
        return <FeeManagementView schoolId={currentUser.schoolId} defaultTab="challans" />;
      case 'fee-defaulters':
        return <FeeManagementView schoolId={currentUser.schoolId} defaultTab="defaulters" />;

      case 'report-cards':
      case 'student-results':
        return <ReportCardsView schoolId={currentUser.schoolId} />;

      case 'audit-logs':
        return <TenantSecurityMessagingView />;

      case 'settings':
        return <SchoolSettingsView currentRole={currentRole} />;

      case 'theme-settings':
        return <SchoolSettingsView currentRole={currentRole} initialTab="branding" />;

      default:
        return <SchoolAdminDashboard onNavigate={navigateTo} schoolId={currentUser.schoolId} />;
    }
  };

  if (isSignedOut) {
    return (
      <TenantLoginScreen
        schools={schools}
        initialSchoolId={activeSchool.id}
        initialRole={currentRole}
        onSignIn={handleSignIn}
      />
    );
  }

  const effectiveSidebarSchool =
    currentRole === 'super-admin' ? previewedSchool : activeSchool;

  return (
    <div
      style={themeCssVars as React.CSSProperties}
      className="app-shell min-h-dvh md:h-dvh md:overflow-hidden flex bg-[#F3F6FC] dark:bg-[#0B0D19] text-[#14182E] dark:text-[#F1F5F9] transition-colors duration-200"
    >
      {/* Offline Connectivity Warning */}
      {!isOnline && (
        <div className="fixed top-0 inset-x-0 z-50 bg-[#D97706] text-white text-xs py-1 px-4 text-center font-medium shadow-sm">
          Offline Mode — Local cached data is active. Reconnect to sync live school records.
        </div>
      )}

      {/* Fixed Indigo-Gradient Sidebar (244px expanded / 64px collapsed) */}
      <Sidebar
        currentRole={currentRole}
        currentNav={currentNav}
        onSelectNav={navigateTo}
        isMobileOpen={isMobileMenuOpen}
        onCloseMobile={() => setIsMobileMenuOpen(false)}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapsed={() => setIsSidebarCollapsed((prev) => !prev)}
        schoolName={currentUser.schoolName}
        school={effectiveSidebarSchool}
        currentUser={currentUser}
        onLogout={handleLogout}
      />

      {/* Main Content Area with Fixed Header & Independently Scrollable Workspace */}
      <div className="app-canvas flex-1 flex flex-col min-w-0 w-full min-h-dvh md:min-h-0 md:h-dvh bg-[#F3F6FC]/60 dark:bg-[#0B0D19]/70 overflow-x-clip md:overflow-hidden">
        {/* Super Admin Read-Only Theme Preview Bar */}
        {currentRole === 'super-admin' && previewedSchool && (
          <div className="bg-[#1E1B4B] text-white px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-3 text-xs border-b border-white/10 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <Eye className="w-4 h-4 shrink-0 text-indigo-300" />
              <span className="truncate">
                Read-Only Theme Preview: <strong>{previewedSchool.name}</strong> (
                {previewedSchool.campusName}) — Saved school settings are protected
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPreviewThemeSchoolId(null)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/15 hover:bg-white/25 text-white font-semibold shrink-0 cursor-pointer transition"
            >
              <X className="w-3.5 h-3.5" />
              <span>Exit Preview</span>
            </button>
          </div>
        )}

        <Header
          currentRole={currentRole}
          onChangeRole={handleRoleChange}
          currentUser={currentUser}
          currentNav={currentNav}
          onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          isSidebarCollapsed={isSidebarCollapsed}
          onToggleSidebar={() => setIsSidebarCollapsed((prev) => !prev)}
          canGoBack={navHistory.length > 0}
          onGoBack={handleGoBack}
          colorMode={colorMode}
          onToggleColorMode={toggleColorMode}
          onSearchClick={() => setIsSearchOpen(true)}
          onNavigate={navigateTo}
          onLogout={handleLogout}
        />

        <div
          ref={mainScrollRef}
          className="print-scroll-reset flex-1 md:overflow-y-auto overflow-x-clip"
        >
          {/* Subscription Expiry / Grace / Read-Only Alert Banner */}
          {portalAccess && portalAccess.alertTone !== 'none' && portalAccess.accessMode !== 'blocked' && (
            <div
              role="status"
              className={`px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 border-b ${
                portalAccess.alertTone === 'danger'
                  ? 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-200'
                  : 'bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-900 dark:text-amber-200'
              }`}
            >
              <div className="flex items-start sm:items-center gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" />
                <div>
                  <span className="font-bold">{portalAccess.alertTitle}:</span>{' '}
                  <span>{portalAccess.alertMessage}</span>
                </div>
              </div>
              <span className="font-mono text-[11px] font-bold uppercase shrink-0">
                {portalAccess.accessMode.replace('_', ' ')} Mode
              </span>
            </div>
          )}

          <main className="p-3 sm:p-4 lg:p-5 pb-[max(1rem,env(safe-area-inset-bottom))] sm:pb-5 lg:pb-6 max-w-7xl w-full mx-auto">
            {portalAccess?.accessMode === 'blocked' ? (
              <div className="max-w-xl mx-auto my-8 bg-white dark:bg-[#141729] border border-rose-200 dark:border-rose-500/30 rounded-2xl p-6 text-center space-y-4 saas-card-shadow">
                <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
                  {activeSchool.status === 'suspended' ? (
                    <ShieldAlert className="w-6 h-6" />
                  ) : (
                    <Lock className="w-6 h-6" />
                  )}
                </div>
                <div className="space-y-1.5">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-rose-600">
                    {activeSchool.name} ({activeSchool.code})
                  </p>
                  <h2 className="text-lg font-extrabold text-[#14182E] dark:text-[#F1F5F9]">
                    {portalAccess.alertTitle}
                  </h2>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8] leading-relaxed">
                    {portalAccess.alertMessage}
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] text-[11px] text-[#475569] dark:text-[#CBD5E1]">
                  All institutional student records, fee ledgers, and academic histories remain safely intact and preserved.
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#14182E] dark:bg-white text-white dark:text-[#14182E] text-xs font-semibold cursor-pointer hover:opacity-90 transition"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sign Out / Switch School</span>
                  </button>
                </div>
              </div>
            ) : (
              <div key={`${currentRole}-${currentNav}`} className="sp-page-enter min-w-0">
                {renderActiveView()}
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Global Instant Search Modal */}
      <GlobalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        onNavigate={navigateTo}
      />
    </div>
  );
}
