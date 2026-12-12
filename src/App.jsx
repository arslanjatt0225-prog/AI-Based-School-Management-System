'use client';

/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import { useState, useEffect, useMemo, useRef, useCallback } from "react";
import { AlertTriangle, Eye, KeyRound, X } from "lucide-react";
import { Sidebar } from "./components/layout/Sidebar";
import { Header } from "./components/layout/Header";
import { MobileBottomNav } from "./components/layout/MobileBottomNav";
import { GlobalSearchModal } from "./components/shared/GlobalSearchModal";
import { PWAManager } from "./components/shared/PWAManager";
import { AppSplashScreen } from "./components/shared/AppSplashScreen";
import { clearActiveSplashPointer } from "./lib/splashCache";
import { TenantLoginScreen } from "./components/shared/TenantLoginScreen";
import { MandatoryChangePasswordScreen } from "./components/shared/MandatoryChangePasswordScreen";
import { ExpiredSubscriptionScreen } from "./components/shared/ExpiredSubscriptionScreen";
import { ChangePasswordModal } from "./components/shared/ChangePasswordModal";
import { AccessDeniedView } from "./components/shared/AccessDeniedView";
import { SchoolUserAccountsPanel } from "./features/settings/SchoolUserAccountsPanel";
import { UserPermissionsView } from "./features/permissions/UserPermissionsView";
import { useOnlineStatus } from "./hooks/usePWAInstall";
import { useThemeMode } from "./hooks/useThemeMode";
import {
  DEFAULT_SCHOOL_THEME,
  getSchoolTheme,
  getThemeCssVariables
} from "./lib/theme";
import { SuperAdminDashboard } from "./features/dashboard/SuperAdminDashboard";
import { SchoolAdminDashboard } from "./features/dashboard/SchoolAdminDashboard";
import {
  TeacherDashboard,
  AccountantDashboard,
  ReceptionistDashboard
} from "./features/dashboard/RoleDashboards";
import {
  StudentDashboard,
  StudentAttendanceView,
  StudentResultsView,
  StudentProfileAndFeesView
} from "./features/student-portal/StudentPortalViews";
import { TextbookIngestionView } from "./features/textbooks/TextbookIngestionView";
import { QuestionGenerationView } from "./features/questions/QuestionGenerationView";
import { PaperBlueprintBuilder } from "./features/papers/PaperBlueprintBuilder";
import { DuplicateDetectionView } from "./features/papers/DuplicateDetectionView";
import { ItemAnalysisView } from "./features/analytics/ItemAnalysisView";
import { TenantSecurityMessagingView } from "./features/security/TenantSecurityMessagingView";
import { StudentsModuleView } from "./features/students/StudentsModuleView";
import { FacultyModuleView } from "./features/faculty/FacultyModuleView";
import { ClassesModuleView } from "./features/classes/ClassesModuleView";
import { AttendanceView } from "./features/attendance/AttendanceView";
import { FeeManagementView } from "./features/fees/FeeManagementView";
import { ReportCardsView } from "./features/reports/ReportCardsView";
import { AcademicOperationsView } from "./features/academic/AcademicOperationsView";
import { SchoolSettingsView } from "./features/settings/SchoolSettingsView";
import { ExaminationModuleView } from "./features/examinations/ExaminationModuleView";
import { FacultyAttendanceView } from "./features/hr/FacultyAttendanceView";
import { PayrollManagementView } from "./features/hr/PayrollManagementView";
import { ExpenseManagementView } from "./features/finance/ExpenseManagementView";
import { FinanceDashboardView } from "./features/finance/FinanceDashboardView";
import { mockUsers } from "./services/mockData";
import { useSchoolData } from "./context/SchoolDataContext";
function App() {
  const [currentRole, setCurrentRole] = useState("school-admin");
  const [currentNav, setCurrentNav] = useState("overview");
  const [navHistory, setNavHistory] = useState([]);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false);
  const mainScrollRef = useRef(null);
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
    logoutSession,
    getSchoolPortalAccess,
    getSchoolSubscription,
    refreshPlatformBootstrap,
    authUser,
    setAuthUser,
    authChecked,
    serverPortalAccess,
    getNavAccess,
    platformSettings,
    showToast
  } = useSchoolData();
  const isOnline = useOnlineStatus();
  useEffect(() => {
    if (authUser?.role) {
      setCurrentRole(authUser.role);
      if (authUser.role === "parent") {
        setCurrentNav((prev) => (prev === "overview" ? "student-dashboard" : prev));
      }
    }
    if (authUser?.schoolId && authUser.role !== "super-admin") {
      setActiveSchoolId(authUser.schoolId);
    }
  }, [authUser, setActiveSchoolId]);
  const ROLE_TITLES = {
    "super-admin": "Main Admin",
    "school-admin": "School Admin",
    principal: "Principal",
    teacher: "Teacher",
    parent: "Parent"
  };
  const effectiveRole = authUser?.role || currentRole || "school-admin";
  const currentUser = {
    id: authUser?.id || "",
    name: authUser?.fullName || authUser?.name || ROLE_TITLES[effectiveRole] || "User",
    email: authUser?.email || "",
    role: effectiveRole,
    designation: authUser?.designation || ROLE_TITLES[effectiveRole] || "",
    mustChangePassword: Boolean(authUser?.mustChangePassword),
    schoolId: activeSchool?.id || "",
    schoolName: activeSchool?.name || "SchoolPro",
    schoolLogo: activeSchool?.logoUrl || "/logo/schoolpro-logo.svg",
    campusName: activeSchool?.campusName || "Main Campus"
  };
  useEffect(() => {
    if (!authUser) return;
    syncSessionContext(effectiveRole, currentUser.id, currentUser.name, activeSchool?.id || "");
  }, [authUser, effectiveRole, currentUser.id, currentUser.name, activeSchool?.id, syncSessionContext]);
  const portalAccess = useMemo(() => {
    if (effectiveRole === "super-admin") return null;
    if (serverPortalAccess?.accessMode === "blocked") return serverPortalAccess;
    return getSchoolPortalAccess(activeSchool.id);
  }, [effectiveRole, activeSchool.id, serverPortalAccess, getSchoolPortalAccess]);
  const previewedSchool = currentRole === "super-admin" && previewThemeSchoolId ? schools.find((s) => s.id === previewThemeSchoolId) : void 0;
  const activeTheme = useMemo(() => {
    if (currentRole === "super-admin") {
      return previewedSchool ? getSchoolTheme(previewedSchool) : DEFAULT_SCHOOL_THEME;
    }
    return getSchoolTheme(activeSchool);
  }, [currentRole, activeSchool, previewedSchool]);
  const themeCssVars = useMemo(
    () => getThemeCssVariables(activeTheme, isDark),
    [activeTheme, isDark]
  );
  useEffect(() => {
    const root = document.documentElement;
    Object.entries(themeCssVars).forEach(([key, value]) => {
      root.style.setProperty(key, value);
    });
  }, [themeCssVars]);
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const navParam = params.get("nav");
    const allowedNavs = new Set([
      "overview",
      "students",
      "admissions",
      "faculty",
      "classes",
      "curriculum",
      "attendance",
      "faculty-attendance",
      "payroll",
      "expenses",
      "finance-dashboard",
      "fees",
      "examinations",
      "report-cards",
      "user-accounts",
      "user-permissions",
      "settings"
    ]);
    if (navParam && allowedNavs.has(navParam)) {
      setCurrentNav(navParam);
    }
    const schoolParam = params.get("schoolId");
    if (schoolParam && schools.some((s) => s.id === schoolParam && s.status !== "deleted")) {
      setActiveSchoolId(schoolParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const navigateTo = useCallback((nextNav) => {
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
  const handleRoleChange = (newRole) => {
    // Only allow Main Admin to preview other views; authenticated users remain in their assigned role
    if (authUser && authUser.role !== "super-admin" && newRole !== authUser.role) {
      return;
    }
    setCurrentRole(newRole);
    setNavHistory([]);
    if (newRole !== "super-admin" && previewThemeSchoolId) {
      setPreviewThemeSchoolId(null);
    }
    if (newRole === "parent") {
      setCurrentNav("student-dashboard");
    } else {
      setCurrentNav("overview");
    }
  };
  const handleLogout = () => {
    clearActiveSplashPointer();
    void logoutSession();
    setPreviewThemeSchoolId(null);
    setNavHistory([]);
    setCurrentNav("overview");
    showToast({
      type: "info",
      message: "Signed out of workspace session."
    });
  };
  const handleSignIn = (user) => {
    const role = user?.role || "school-admin";
    const schoolId = user?.schoolId || activeSchool.id;
    setActiveSchoolId(schoolId);
    setCurrentRole(role);
    setNavHistory([]);
    setCurrentNav(role === "parent" ? "student-dashboard" : "overview");
    const signedSchool = schools.find((s) => s.id === schoolId);
    const roleLabelMap = {
      "super-admin": "Main Admin",
      "school-admin": "School Admin",
      principal: "Principal",
      teacher: "Teacher",
      parent: "Parent"
    };
    showToast({
      type: "success",
      message: role === "super-admin" ? "Signed in as Main Admin" : `Signed in as ${roleLabelMap[role] || role}`,
      description: role === "super-admin" ? "Platform governance console active." : (signedSchool?.name || "School workspace loaded.")
    });
  };
  const renderActiveView = () => {
    if (currentNav !== "overview" && currentNav !== "student-dashboard") {
      const navAccess = getNavAccess(currentNav);
      if (!navAccess.allowed) {
        return (
          <AccessDeniedView
            reason={navAccess.reason}
            moduleKey={navAccess.moduleKey}
            onGoHome={() => navigateTo(effectiveRole === "parent" ? "student-dashboard" : "overview")}
          />
        );
      }
    }
    if (effectiveRole === "parent") {
      switch (currentNav) {
        case "student-dashboard":
        case "overview":
          return <StudentDashboard onNavigate={navigateTo} />;
        case "exam-schedule":
          return <ExaminationModuleView currentRole="student" defaultTab="schedule" />;
        case "student-attendance":
        case "attendance":
          return <StudentAttendanceView onNavigate={navigateTo} />;
        case "student-results":
        case "report-cards":
          return <StudentResultsView onNavigate={navigateTo} />;
        case "settings":
          return <StudentProfileAndFeesView onNavigate={navigateTo} />;
        default:
          return <StudentDashboard onNavigate={navigateTo} />;
      }
    }
    switch (currentNav) {
      case "overview":
        if (effectiveRole === "super-admin") {
          return <SuperAdminDashboard onNavigate={navigateTo} activeSection="overview" />;
        }
        if (effectiveRole === "teacher") {
          return <TeacherDashboard onNavigate={navigateTo} />;
        }
        return <SchoolAdminDashboard onNavigate={navigateTo} schoolId={currentUser.schoolId} />;
      // Main Admin specific views
      case "approvals":
        return effectiveRole === "super-admin" ? <SuperAdminDashboard onNavigate={navigateTo} activeSection="approvals" /> : <AccessDeniedView reason="PERMISSION_DENIED" onGoHome={() => navigateTo("overview")} />;
      case "schools":
        return effectiveRole === "super-admin" ? <SuperAdminDashboard onNavigate={navigateTo} activeSection="schools" /> : <AccessDeniedView reason="PERMISSION_DENIED" onGoHome={() => navigateTo("overview")} />;
      case "subscriptions":
        return effectiveRole === "super-admin" ? <SuperAdminDashboard onNavigate={navigateTo} activeSection="subscriptions" /> : <AccessDeniedView reason="PERMISSION_DENIED" onGoHome={() => navigateTo("overview")} />;
      case "plans":
        return effectiveRole === "super-admin" ? <SuperAdminDashboard onNavigate={navigateTo} activeSection="plans" /> : <AccessDeniedView reason="PERMISSION_DENIED" onGoHome={() => navigateTo("overview")} />;
      case "school-users":
        return effectiveRole === "super-admin" ? <SuperAdminDashboard onNavigate={navigateTo} activeSection="users" /> : <AccessDeniedView reason="PERMISSION_DENIED" onGoHome={() => navigateTo("overview")} />;
      case "platform-analytics":
        return effectiveRole === "super-admin" ? <SuperAdminDashboard onNavigate={navigateTo} activeSection="analytics" /> : <AccessDeniedView reason="PERMISSION_DENIED" onGoHome={() => navigateTo("overview")} />;
      case "user-accounts":
        return effectiveRole === "school-admin" || effectiveRole === "super-admin" ? <SchoolUserAccountsPanel school={activeSchool} showToast={showToast} onNavigate={navigateTo} /> : <AccessDeniedView reason="PERMISSION_DENIED" moduleKey="user_accounts" onGoHome={() => navigateTo("overview")} />;
      case "user-permissions":
        return effectiveRole === "school-admin" || effectiveRole === "super-admin" ? <UserPermissionsView onNavigate={navigateTo} /> : <AccessDeniedView reason="PERMISSION_DENIED" moduleKey="user_accounts" onGoHome={() => navigateTo("overview")} />;
      // AI Examination Modules (C1 through C6)
      case "textbooks":
        return <TextbookIngestionView />;
      case "question-generation":
        return <QuestionGenerationView />;
      case "paper-blueprints":
      case "paper-assembly":
        return <PaperBlueprintBuilder />;
      case "duplicate-detection":
        return <DuplicateDetectionView />;
      case "item-analysis":
      case "academic-analytics":
        return <ItemAnalysisView />;
      case "notifications":
        return <TenantSecurityMessagingView />;
      // Core Product Features — Dedicated Modules
      case "admissions":
        return <StudentsModuleView key="admissions-view" currentRole={currentRole} viewVariant="admissions" />;
      case "students":
      case "excel-import":
      case "student-search":
        return <StudentsModuleView key="students-view" currentRole={currentRole} viewVariant="directory" />;
      case "faculty":
      case "teachers":
        return <FacultyModuleView currentRole={currentRole} />;
      case "classes":
        return <ClassesModuleView currentRole={currentRole} />;
      case "curriculum":
        return <AcademicOperationsView
          viewMode="curriculum"
          onNavigate={navigateTo}
          schoolId={currentUser.schoolId}
        />;
      // AI Examination Management Suite
      case "examinations":
      case "exams":
        return <ExaminationModuleView currentRole={currentRole} defaultTab="dashboard" />;
      case "create-exam":
        return <ExaminationModuleView currentRole={currentRole} defaultTab="create-exam" />;
      case "exam-schedule":
        return <ExaminationModuleView currentRole={currentRole} defaultTab="schedule" />;
      case "paper-generator":
        return <ExaminationModuleView currentRole={currentRole} defaultTab="generator" />;
      case "study-material":
        return <ExaminationModuleView currentRole={currentRole} defaultTab="study-material" />;
      case "online-exams":
        return <ExaminationModuleView currentRole={currentRole} defaultTab="online-exams" />;
      case "marks-entry":
      case "exam-marks":
        return <ExaminationModuleView currentRole={currentRole} defaultTab="marks-entry" />;
      case "question-bank":
        return currentRole === "teacher" ? <QuestionGenerationView /> : <ExaminationModuleView currentRole={currentRole} defaultTab="question-bank" />;
      case "exam-settings":
        return <ExaminationModuleView currentRole={currentRole} defaultTab="settings" />;
      case "attendance":
      case "student-attendance":
        return <AttendanceView schoolId={currentUser.schoolId} />;
      case "faculty-attendance":
        return <FacultyAttendanceView currentRole={effectiveRole} />;
      case "payroll":
        return effectiveRole === "super-admin" || effectiveRole === "school-admin" || effectiveRole === "principal" || effectiveRole === "teacher"
          ? <PayrollManagementView currentRole={effectiveRole} />
          : <SchoolAdminDashboard onNavigate={navigateTo} schoolId={currentUser.schoolId} />;
      case "expenses":
        return effectiveRole === "super-admin" || effectiveRole === "school-admin" || effectiveRole === "principal"
          ? <ExpenseManagementView currentRole={effectiveRole} />
          : <TeacherDashboard onNavigate={navigateTo} />;
      case "finance-dashboard":
        return effectiveRole === "super-admin" || effectiveRole === "school-admin" || effectiveRole === "principal"
          ? <FinanceDashboardView currentRole={effectiveRole} />
          : <TeacherDashboard onNavigate={navigateTo} />;
      case "fees":
      case "fee-challans":
        return <FeeManagementView schoolId={currentUser.schoolId} defaultTab="challans" />;
      case "fee-defaulters":
        return <FeeManagementView schoolId={currentUser.schoolId} defaultTab="defaulters" />;
      case "report-cards":
      case "student-results":
        return <ReportCardsView schoolId={currentUser.schoolId} />;
      case "audit-logs":
        return <TenantSecurityMessagingView />;
      case "settings":
        return <SchoolSettingsView currentRole={currentRole} />;
      case "theme-settings":
        return <SchoolSettingsView currentRole={currentRole} initialTab="branding" />;
      default:
        return <SchoolAdminDashboard onNavigate={navigateTo} schoolId={currentUser.schoolId} />;
    }
  };
  if (!authChecked) {
    return <AppSplashScreen statusText="Verifying secure session..." />;
  }
  if (!authUser) {
    return <TenantLoginScreen onSignIn={handleSignIn} />;
  }
  if (authUser.mustChangePassword === true) {
    return (
      <MandatoryChangePasswordScreen
        user={currentUser}
        onSuccess={(updatedUser) => {
          setAuthUser(updatedUser);
          void refreshPlatformBootstrap(updatedUser?.role || effectiveRole, updatedUser?.schoolId || activeSchool?.id || "");
          showToast({
            type: "success",
            message: "Password updated securely",
            description: "Welcome to your portal. Your temporary password has been invalidated."
          });
        }}
        onLogout={handleLogout}
      />
    );
  }
  const effectiveSidebarSchool = currentRole === "super-admin" ? previewedSchool : activeSchool;
  return <div
    style={themeCssVars}
    className="app-shell min-h-dvh md:h-dvh md:overflow-hidden flex bg-[#F3F6FC] dark:bg-[#0B0D19] text-[#14182E] dark:text-[#F1F5F9] transition-colors duration-200"
  >
      {
    /* Offline Connectivity Warning */
  }
      {!isOnline && <div className="fixed top-0 inset-x-0 z-50 bg-[#D97706] text-white text-xs py-1 px-4 text-center font-medium shadow-sm">
          Offline Mode — Local cached data is active. Reconnect to sync live school records.
        </div>}

      {
    /* Fixed Indigo-Gradient Sidebar (244px expanded / 64px collapsed) */
  }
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

      {
    /* Main Content Area with Fixed Header & Independently Scrollable Workspace */
  }
      <div className="app-canvas flex-1 flex flex-col min-w-0 w-full min-h-dvh md:min-h-0 md:h-dvh bg-[#F3F6FC]/60 dark:bg-[#0B0D19]/70 overflow-x-clip md:overflow-hidden">
        {
    /* Super Admin Read-Only Theme Preview Bar */
  }
        {currentRole === "super-admin" && previewedSchool && <div className="bg-[#1E1B4B] text-white px-3 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-2 sm:gap-3 text-xs border-b border-white/10 shrink-0">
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
          </div>}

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
    onOpenChangePassword={() => setIsChangePasswordOpen(true)}
  />

        <div
    ref={mainScrollRef}
    className="print-scroll-reset flex-1 md:overflow-y-auto overflow-x-clip"
  >
          {currentUser.mustChangePassword && <div className="px-4 py-2 text-xs bg-indigo-50 dark:bg-indigo-500/15 border-b border-indigo-200 dark:border-indigo-500/30 text-indigo-900 dark:text-indigo-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <KeyRound className="w-3.5 h-3.5 shrink-0" />
                <span>You are signed in with a temporary password. Please update your password to secure your account.</span>
              </div>
              <button
    type="button"
    onClick={() => setIsChangePasswordOpen(true)}
    className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[11px] cursor-pointer"
  >
                Change Password Now
              </button>
            </div>}
          {
    /* Subscription Expiry / Grace / Read-Only Alert Banner */
  }
          {portalAccess && portalAccess.alertTone !== "none" && portalAccess.accessMode !== "blocked" && <div
    role="status"
    className={`px-4 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2 border-b ${portalAccess.alertTone === "danger" ? "bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/30 text-rose-800 dark:text-rose-200" : "bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-900 dark:text-amber-200"}`}
  >
              <div className="flex items-start sm:items-center gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0" />
                <div>
                  <span className="font-bold">{portalAccess.alertTitle}:</span>{" "}
                  <span>{portalAccess.alertMessage}</span>
                </div>
              </div>
              <span className="font-mono text-[11px] font-bold uppercase shrink-0">
                {portalAccess.accessMode.replace("_", " ")} Mode
              </span>
            </div>}

          <main className="p-3 sm:p-4 lg:p-5 pb-[calc(4.75rem+env(safe-area-inset-bottom))] md:pb-6 max-w-7xl w-full mx-auto">
            {portalAccess?.accessMode === "blocked" ? <ExpiredSubscriptionScreen
    school={activeSchool}
    subscription={getSchoolSubscription ? getSchoolSubscription(activeSchool.id) : null}
    portalAccess={portalAccess}
    onLogout={handleLogout}
    onOpenChangePassword={() => setIsChangePasswordOpen(true)}
    onRefresh={() => {
      void refreshPlatformBootstrap(effectiveRole, activeSchool.id);
    }}
  /> : <div key={`${effectiveRole}-${currentNav}`} className="sp-page-enter min-w-0">
                {renderActiveView()}
              </div>}
          </main>
        </div>
      </div>

      {
    /* Global Instant Search Modal */
  }
      {portalAccess?.accessMode !== "blocked" && <MobileBottomNav
    currentRole={effectiveRole}
    currentNav={currentNav}
    onSelectNav={navigateTo}
    onOpenMenu={() => setIsMobileMenuOpen(true)}
  />}
      <PWAManager
    activeSchool={effectiveSidebarSchool || activeSchool}
    currentRole={effectiveRole}
    mainAdminBranding={platformSettings?.mainAdminBranding}
    themeColor={activeTheme.secondaryColor || activeTheme.primaryColor}
    isDark={isDark}
  />
      {portalAccess?.accessMode !== "blocked" && <GlobalSearchModal
    isOpen={isSearchOpen}
    onClose={() => setIsSearchOpen(false)}
    onNavigate={navigateTo}
  />}
      <ChangePasswordModal
    isOpen={isChangePasswordOpen}
    onClose={() => setIsChangePasswordOpen(false)}
    currentUser={currentUser}
    onPasswordChanged={(updatedUser) => {
      if (updatedUser) setAuthUser(updatedUser);
      showToast({ type: "success", message: "Password changed securely." });
    }}
  />
    </div>;
}
export {
  App,
  App as default
};
