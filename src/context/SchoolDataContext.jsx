'use client';

import { createContext, useContext, useState, useEffect, useCallback, useRef } from "react";
import {
  mockSchools,
  mockStudents,
  mockTeachers,
  mockClasses,
  mockTeachingAssignments,
  mockAttendanceRecords,
  mockFeeChallans,
  mockExaminations,
  mockStudyMaterials,
  mockGeneratedPapers,
  mockOnlineExamAttempts,
  mockExamMarksRecords,
  mockExamSettings,
  mockAuditLogs,
  demoStudents,
  demoTeachers,
  demoClasses,
  demoAttendanceRecords
} from "../services/mockData";
import {
  defaultSubscriptionPlans,
  buildDefaultSubscriptions,
  buildInitialSubscriptionHistory,
  defaultPlatformSettings
} from "../services/saasSeedData";
import {
  computeEffectiveSubscriptionStatus,
  evaluateSchoolPortalAccess,
  getPlanLimitsForSchool
} from "../lib/subscriptionUtils";
import {
  apiRequest,
  setApiSessionContext,
  setAuthToken,
  clearAuthToken,
  setAdminConfigured,
  ensurePreviewSession
} from "../services/apiClient";
import {
  ALL_MODULE_KEYS,
  getModuleForNav,
  hasEffectivePermission
} from "../lib/permissions";
const SchoolDataContext = createContext(void 0);
const STORAGE_KEY = "schoolpro_erp_v3_storage";
const LEGACY_CLEAN_FLAG = "schoolpro_erp_v3_demo_purged";

function purgeLegacyDemoStorage() {
  try {
    if (typeof window === "undefined") return;
    if (localStorage.getItem(LEGACY_CLEAN_FLAG) === "1") return;
    const keysToRemove = [];
    for (let i = 0; i < localStorage.length; i += 1) {
      const k = localStorage.key(i);
      if (k && k.startsWith("schoolpro_erp_v2_storage")) {
        keysToRemove.push(k);
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
    localStorage.setItem(LEGACY_CLEAN_FLAG, "1");
  } catch {
  }
}

const SchoolDataProvider = ({ children }) => {
  useEffect(() => {
    purgeLegacyDemoStorage();
  }, []);
  const [schools, setSchools] = useState([]);
  const [activeSchoolId, setActiveSchoolId] = useState("");
  const [previewThemeSchoolId, setPreviewThemeSchoolId] = useState(null);
  const [sessionRole, setSessionRole] = useState("school-admin");
  const [saasSyncing, setSaasSyncing] = useState(false);
  const [authUser, setAuthUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [adminConfigured, setAdminConfiguredState] = useState(false);
  const [superAdminConfigured, setSuperAdminConfigured] = useState(false);
  const [serverPortalAccess, setServerPortalAccess] = useState(null);
  const [schoolEnabledModules, setSchoolEnabledModules] = useState(() => [...ALL_MODULE_KEYS]);
  const [schoolDisabledModules, setSchoolDisabledModules] = useState([]);
  const [effectivePermissions, setEffectivePermissions] = useState({});
  const [linkedStudentIds, setLinkedStudentIds] = useState([]);
  const [schoolEntitlements, setSchoolEntitlements] = useState({});
  const [selectedPermissionUserId, setSelectedPermissionUserId] = useState("");
  const [subscriptionPlans, setSubscriptionPlans] = useState(defaultSubscriptionPlans);
  const [subscriptions, setSubscriptions] = useState([]);
  const [subscriptionHistory, setSubscriptionHistory] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [platformSettings, setPlatformSettings] = useState(defaultPlatformSettings);
  const [students, setStudents] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [classes, setClasses] = useState([]);
  const [teachingAssignments, setTeachingAssignments] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [feeChallans, setFeeChallans] = useState([]);
  const [examinations, setExaminations] = useState([]);
  const [studyMaterials, setStudyMaterials] = useState([]);
  const [generatedPapers, setGeneratedPapers] = useState([]);
  const [onlineExamAttempts, setOnlineExamAttempts] = useState([]);
  const [marksRecords, setMarksRecords] = useState([]);
  const [examSettings, setExamSettings] = useState(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_examsettings`);
      return saved ? JSON.parse(saved) : mockExamSettings;
    } catch {
      return mockExamSettings;
    }
  });
  const [toasts, setToasts] = useState([]);
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_plans`, JSON.stringify(subscriptionPlans));
    } catch {
    }
  }, [subscriptionPlans]);
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_subscriptions`, JSON.stringify(subscriptions));
    } catch {
    }
  }, [subscriptions]);
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_sub_history`, JSON.stringify(subscriptionHistory));
    } catch {
    }
  }, [subscriptionHistory]);
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_audit_logs`, JSON.stringify(auditLogs));
    } catch {
    }
  }, [auditLogs]);
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_platform_settings`, JSON.stringify(platformSettings));
    } catch {
    }
  }, [platformSettings]);
  const sessionRoleRef = useRef(sessionRole);
  sessionRoleRef.current = sessionRole;
  const activeSchoolIdRef = useRef(activeSchoolId);
  activeSchoolIdRef.current = activeSchoolId;
  const adminConfiguredRef = useRef(adminConfigured);
  adminConfiguredRef.current = adminConfigured;
  const lastSyncedSessionKeyRef = useRef("");
  const applyPermissionPayload = useCallback((data) => {
    if (!data || typeof data !== "object") return;
    if (Array.isArray(data.schoolEnabledModules)) {
      setSchoolEnabledModules(data.schoolEnabledModules);
    }
    if (Array.isArray(data.schoolDisabledModules)) {
      setSchoolDisabledModules(data.schoolDisabledModules);
    }
    if (data.effectivePermissions && typeof data.effectivePermissions === "object") {
      setEffectivePermissions(data.effectivePermissions);
    }
    if (Array.isArray(data.linkedStudentIds)) {
      setLinkedStudentIds(data.linkedStudentIds);
    }
    if (data.schoolEntitlements && typeof data.schoolEntitlements === "object") {
      setSchoolEntitlements(data.schoolEntitlements);
    }
  }, []);
  const refreshPlatformBootstrap = useCallback(async (roleOverride, schoolIdOverride) => {
    setSaasSyncing(true);
    const effectiveRole = roleOverride || sessionRoleRef.current;
    const effectiveSchoolId = schoolIdOverride || activeSchoolIdRef.current;
    const res = await apiRequest(
      `/api/bootstrap?schoolId=${encodeURIComponent(effectiveRole === "super-admin" ? "" : effectiveSchoolId)}`,
      { method: "GET" },
      { role: effectiveRole, schoolId: effectiveSchoolId }
    );
    if (res.ok && res.data) {
      applyPermissionPayload(res.data);
      if (res.data.plans?.length) setSubscriptionPlans(res.data.plans);
      if (res.data.platformSettings) setPlatformSettings(res.data.platformSettings);
      if (Array.isArray(res.data.students)) setStudents(res.data.students);
      if (Array.isArray(res.data.teachers)) setTeachers(res.data.teachers);
      if (Array.isArray(res.data.classes)) setClasses(res.data.classes);
      if (Array.isArray(res.data.teachingAssignments)) setTeachingAssignments(res.data.teachingAssignments);
      if (Array.isArray(res.data.subjects)) setSubjects(res.data.subjects);
      if (Array.isArray(res.data.attendanceRecords)) setAttendanceRecords(res.data.attendanceRecords);
      if (Array.isArray(res.data.feeChallans)) setFeeChallans(res.data.feeChallans);
      if (Array.isArray(res.data.examinations)) setExaminations(res.data.examinations);
      if (Array.isArray(res.data.studyMaterials)) setStudyMaterials(res.data.studyMaterials);
      if (Array.isArray(res.data.generatedPapers)) setGeneratedPapers(res.data.generatedPapers);
      if (Array.isArray(res.data.onlineExamAttempts)) setOnlineExamAttempts(res.data.onlineExamAttempts);
      if (Array.isArray(res.data.marksRecords)) setMarksRecords(res.data.marksRecords);
      if (res.data.examSettings) setExamSettings(res.data.examSettings);
      if (effectiveRole === "super-admin") {
        if (res.data.schools?.length) setSchools(res.data.schools);
        if (res.data.subscriptions) setSubscriptions(res.data.subscriptions);
        if (res.data.subscriptionHistory) setSubscriptionHistory(res.data.subscriptionHistory);
        if (res.data.auditLogs) {
          const seen = /* @__PURE__ */ new Set();
          setAuditLogs(
            res.data.auditLogs.filter((l) => {
              if (seen.has(l.id)) return false;
              seen.add(l.id);
              return true;
            })
          );
        }
      } else {
        if (res.data.schools?.length) {
          const tenantSchool = res.data.schools[0];
          setSchools(
            (prev) => prev.some((s) => s.id === tenantSchool.id) ? prev.map((s) => s.id === tenantSchool.id ? { ...s, ...tenantSchool } : s) : [...prev, tenantSchool]
          );
        }
        if (res.data.subscriptions?.length) {
          const tenantSub = res.data.subscriptions[0];
          setSubscriptions(
            (prev) => prev.some((s) => s.schoolId === tenantSub.schoolId) ? prev.map((s) => s.schoolId === tenantSub.schoolId ? tenantSub : s) : [...prev, tenantSub]
          );
        }
        if (res.data.subscriptionHistory) {
          const incomingIds = new Set(res.data.subscriptionHistory.map((h) => h.id));
          setSubscriptionHistory((prev) => {
            const others = prev.filter((h) => h.schoolId !== effectiveSchoolId && !incomingIds.has(h.id));
            return [...res.data.subscriptionHistory, ...others];
          });
        }
        if (res.data.auditLogs) {
          const incomingIds = new Set(res.data.auditLogs.map((l) => l.id));
          setAuditLogs((prev) => {
            const others = prev.filter((l) => l.schoolId !== effectiveSchoolId && !incomingIds.has(l.id));
            return [...res.data.auditLogs, ...others];
          });
        }
      }
    }
    setSaasSyncing(false);
  }, [applyPermissionPayload]);
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const statusRes = await apiRequest("/api/auth/status", { method: "GET" });
        if (!active) return;
        if (statusRes.ok && statusRes.data) {
          const isConfigured = Boolean(statusRes.data.adminConfigured);
          setAdminConfigured(isConfigured);
          setAdminConfiguredState(isConfigured);
          setSuperAdminConfigured(Boolean(statusRes.data.superAdminConfigured));
          if (statusRes.data.authenticated && statusRes.data.user) {
            setAuthUser(statusRes.data.user);
            if (statusRes.data.user.role) setSessionRole(statusRes.data.user.role);
            if (statusRes.data.user.schoolId) setActiveSchoolId(statusRes.data.user.schoolId);
            await refreshPlatformBootstrap(statusRes.data.user.role, statusRes.data.user.schoolId);
          } else {
            setAuthUser(null);
          }
        }
      } finally {
        if (active) setAuthChecked(true);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshPlatformBootstrap]);
  const loginWithPassword = useCallback(async ({ email, password, schoolId, rememberMe = true }) => {
    const res = await apiRequest("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password, schoolId, rememberMe })
    });
    if (!res.ok || !res.data?.token) {
      return { success: false, code: res.data?.code, error: res.error || "Invalid email or password." };
    }
    setAuthToken(res.data.token, res.data.user);
    setAuthUser(res.data.user);
    setServerPortalAccess(res.data.portalAccess || null);
    applyPermissionPayload(res.data);
    if (res.data.user?.role) setSessionRole(res.data.user.role);
    if (res.data.user?.schoolId) setActiveSchoolId(res.data.user.schoolId);
    await refreshPlatformBootstrap(res.data.user.role, res.data.user.schoolId);
    return { success: true, user: res.data.user, portalAccess: res.data.portalAccess || null };
  }, [applyPermissionPayload, refreshPlatformBootstrap]);
  const claimAdminPassword = useCallback(async ({ email, fullName, password }) => {
    const res = await apiRequest("/api/auth/setup-admin", {
      method: "POST",
      body: JSON.stringify({ email, fullName, password })
    });
    if (!res.ok || !res.data?.token) {
      return { success: false, error: res.error || "Unable to set administrator password." };
    }
    setAdminConfigured(true);
    setAdminConfiguredState(true);
    setSuperAdminConfigured(true);
    setAuthToken(res.data.token, res.data.user);
    setAuthUser(res.data.user);
    setServerPortalAccess(null);
    await refreshPlatformBootstrap(res.data.user.role, res.data.user.schoolId);
    return { success: true, user: res.data.user };
  }, [refreshPlatformBootstrap]);
  const logoutSession = useCallback(async () => {
    await apiRequest("/api/auth/logout", { method: "POST" });
    clearAuthToken();
    setAuthUser(null);
    setServerPortalAccess(null);
    setSchoolEnabledModules([...ALL_MODULE_KEYS]);
    setSchoolDisabledModules([]);
    setEffectivePermissions({});
    setLinkedStudentIds([]);
    setSchoolEntitlements({});
    setSelectedPermissionUserId("");
    lastSyncedSessionKeyRef.current = "";
  }, []);
  const syncSessionContext = useCallback(
    (role, userId, userName, schoolId) => {
      if (!userId) return;
      const nextKey = `${role}::${userId}::${userName}::${schoolId}`;
      setApiSessionContext({ role, userId, userName, schoolId });
      if (lastSyncedSessionKeyRef.current === nextKey) {
        return;
      }
      lastSyncedSessionKeyRef.current = nextKey;
      setSessionRole(role);
    },
    []
  );
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_schools`, JSON.stringify(schools));
    } catch {
    }
  }, [schools]);
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_active_school_id`, activeSchoolId);
    } catch {
    }
  }, [activeSchoolId]);
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_students`, JSON.stringify(students));
    } catch {
    }
  }, [students]);
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_teachers`, JSON.stringify(teachers));
    } catch {
    }
  }, [teachers]);
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_classes`, JSON.stringify(classes));
    } catch {
    }
  }, [classes]);
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_assignments`, JSON.stringify(teachingAssignments));
    } catch {
    }
  }, [teachingAssignments]);
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_examinations`, JSON.stringify(examinations));
    } catch {
    }
  }, [examinations]);
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_studymaterials`, JSON.stringify(studyMaterials));
    } catch {
    }
  }, [studyMaterials]);
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_generatedpapers`, JSON.stringify(generatedPapers));
    } catch {
    }
  }, [generatedPapers]);
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_onlineattempts`, JSON.stringify(onlineExamAttempts));
    } catch {
    }
  }, [onlineExamAttempts]);
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_marksrecords`, JSON.stringify(marksRecords));
    } catch {
    }
  }, [marksRecords]);
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_examsettings`, JSON.stringify(examSettings));
    } catch {
    }
  }, [examSettings]);
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_attendance`, JSON.stringify(attendanceRecords));
    } catch {
    }
  }, [attendanceRecords]);
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_fees`, JSON.stringify(feeChallans));
    } catch {
    }
  }, [feeChallans]);
  const EMPTY_SCHOOL_FALLBACK = {
    id: "",
    code: "PLATFORM",
    name: platformSettings?.platformName || "SchoolPro",
    campusName: "Main Campus",
    board: "",
    district: "",
    contactEmail: "",
    contactPhone: "",
    address: "",
    principalName: "",
    status: "active",
    approvalStatus: "approved",
    primaryColor: "#4F46E5",
    secondaryColor: "#141A3B",
    accentColor: "#7C3AED",
    logoUrl: "/logo/schoolpro-logo.svg",
    academicSession: `${new Date().getFullYear()}–${new Date().getFullYear() + 1}`
  };
  const activeSchool = schools.find((s) => s.id === activeSchoolId) || schools.find((s) => s.status !== "deleted") || schools[0] || EMPTY_SCHOOL_FALLBACK;
  const getSchoolSubscription = (schoolId) => {
    const raw = subscriptions.find((s) => s.schoolId === schoolId);
    if (!raw) return void 0;
    const sch = schools.find((s) => s.id === schoolId);
    return {
      ...raw,
      status: computeEffectiveSubscriptionStatus(raw, sch?.status, platformSettings.expiryWarningDays)
    };
  };
  const getSchoolPlan = (schoolId) => {
    const sch = schools.find((s) => s.id === schoolId);
    if (!sch) return void 0;
    const sub = getSchoolSubscription(schoolId);
    return getPlanLimitsForSchool(sch, sub, subscriptionPlans);
  };
  const getSchoolPortalAccess = (schoolId) => {
    const targetId = schoolId || activeSchool.id;
    const sch = schools.find((s) => s.id === targetId) || activeSchool;
    const sub = getSchoolSubscription(sch.id);
    return evaluateSchoolPortalAccess(sch, sub, platformSettings.expiryWarningDays);
  };
  const enforceTenantWriteAccess = (schoolId, operation, counts) => {
    if (sessionRole === "super-admin") return { allowed: true };
    const sch = schools.find((s) => s.id === schoolId) || activeSchool;
    const sub = getSchoolSubscription(sch.id);
    const plan = getSchoolPlan(sch.id);
    const access = evaluateSchoolPortalAccess(sch, sub, platformSettings.expiryWarningDays);
    if (access.accessMode === "blocked") {
      return { allowed: false, error: access.alertMessage };
    }
    if (access.accessMode === "read_only") {
      return {
        allowed: false,
        error: "Subscription expired (Read-Only Policy): Adding or modifying records is restricted until renewal."
      };
    }
    if (operation === "create_student" && plan) {
      const current = counts?.currentStudentsCount ?? students.filter((s) => s.schoolId === schoolId).length;
      if (current >= plan.maxStudents) {
        return {
          allowed: false,
          error: `Plan student limit reached (${current}/${plan.maxStudents}) on ${plan.name}. Upgrade subscription to admit more students.`
        };
      }
    }
    if (operation === "create_teacher" && plan) {
      const current = counts?.currentTeachersCount ?? teachers.filter((t) => t.schoolId === schoolId).length;
      if (current >= plan.maxTeachers) {
        return {
          allowed: false,
          error: `Plan faculty limit reached (${current}/${plan.maxTeachers}) on ${plan.name}. Upgrade subscription to add more staff.`
        };
      }
    }
    return { allowed: true };
  };
  const showToast = (toast) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const newToast = { ...toast, id };
    setToasts((prev) => [...prev, newToast]);
    const duration = toast.duration || 4500;
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  };
  const removeToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };
  const getClassForStudent = (student) => {
    return classes.find(
      (c) => c.schoolId === student.schoolId && (c.name.toLowerCase() === student.class.toLowerCase() || c.gradeLevel.toLowerCase() === student.class.toLowerCase()) && (c.section.toLowerCase() === student.section.toLowerCase() || student.section.toLowerCase().includes(c.section.toLowerCase()))
    );
  };
  const getClassInchargeForStudent = (student) => {
    const cls = getClassForStudent(student);
    if (!cls || !cls.classInchargeId) {
      return {
        teacher: void 0,
        inchargeName: "Class Incharge not assigned",
        inchargePhone: "Not available"
      };
    }
    const teacher = teachers.find((t) => t.id === cls.classInchargeId);
    return {
      teacher,
      inchargeName: teacher?.name || cls.classInchargeName || "Class Incharge not assigned",
      inchargePhone: teacher?.phone || cls.classInchargePhone || "Not available"
    };
  };
  const getAssignmentsForClass = (classId) => {
    return teachingAssignments.filter((a) => a.classId === classId);
  };
  const getAssignmentsForTeacher = (teacherId) => {
    return teachingAssignments.filter((a) => a.teacherId === teacherId);
  };
  const getStudentsForClass = (className, section) => {
    return students.filter(
      (s) => s.schoolId === activeSchoolId && (s.class.toLowerCase() === className.toLowerCase() || s.class.toLowerCase().includes(className.toLowerCase())) && (s.section.toLowerCase() === section.toLowerCase() || s.section.toLowerCase().includes(section.toLowerCase()))
    );
  };
  const addStudent = (data) => {
    const schoolStudentCount = students.filter((s) => s.schoolId === data.schoolId).length;
    const guard = enforceTenantWriteAccess(data.schoolId, "create_student", {
      currentStudentsCount: schoolStudentCount
    });
    if (!guard.allowed) {
      showToast({ type: "error", message: "Action blocked by subscription policy", description: guard.error });
      return { success: false, error: guard.error };
    }
    if (!data.name?.trim()) {
      showToast({ type: "error", message: "Failed to save student: Student name is required." });
      return { success: false, error: "Student full name is required." };
    }
    if (!data.admissionNo?.trim()) {
      showToast({ type: "error", message: "Failed to save: Admission number is required." });
      return { success: false, error: "Admission number is required." };
    }
    const duplicate = students.some(
      (s) => s.schoolId === data.schoolId && s.admissionNo.toLowerCase() === data.admissionNo.toLowerCase()
    );
    if (duplicate) {
      showToast({
        type: "error",
        message: "Duplicate admission number",
        description: `Admission number "${data.admissionNo}" is already registered.`
      });
      return { success: false, error: `Duplicate admission number ${data.admissionNo}` };
    }
    const id = `std-${Date.now()}`;
    const newStudent = { ...data, id };
    void apiRequest("/api/students", {
      method: "POST",
      body: JSON.stringify(newStudent)
    }).then((res) => {
      if (!res.ok && res.status === 403) {
        setStudents((prev) => prev.filter((s) => s.id !== id));
        showToast({ type: "error", message: "Server Policy Enforcement", description: res.error });
      }
    });
    setStudents((prev) => [newStudent, ...prev]);
    setAttendanceRecords((prev) => {
      if (prev.some((r) => r.studentId === id)) return prev;
      const nowTime = (/* @__PURE__ */ new Date()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      const entry = {
        id: `att-${Date.now()}`,
        schoolId: newStudent.schoolId,
        studentId: newStudent.id,
        studentName: newStudent.name,
        rollNo: newStudent.rollNo,
        class: newStudent.class,
        section: newStudent.section,
        date: "2026-03-09",
        status: "present",
        markedAt: nowTime,
        checkInTime: nowTime,
        recordedBy: "Admission Auto-Sync",
        isDemo: newStudent.isDemo
      };
      return [entry, ...prev];
    });
    setSchools(
      (prev) => prev.map(
        (sch) => sch.id === data.schoolId ? { ...sch, studentsCount: sch.studentsCount + 1 } : sch
      )
    );
    setClasses(
      (prev) => prev.map((cls) => {
        if (cls.schoolId === data.schoolId && (cls.name === data.class || cls.gradeLevel === data.class) && cls.section === data.section) {
          return { ...cls, studentCount: cls.studentCount + 1 };
        }
        return cls;
      })
    );
    showToast({
      type: "success",
      message: "Student added successfully.",
      description: `${newStudent.name} (Roll #${newStudent.rollNo}) admitted to ${newStudent.class} - ${newStudent.section}.`
    });
    return { success: true };
  };
  const updateStudent = (id, updates) => {
    const existing = students.find((s) => s.id === id);
    if (!existing) {
      showToast({ type: "error", message: "Failed to update: Student record not found." });
      return { success: false, error: "Student not found." };
    }
    const guard = enforceTenantWriteAccess(existing.schoolId, "update_student");
    if (!guard.allowed) {
      showToast({ type: "error", message: "Update blocked by subscription policy", description: guard.error });
      return { success: false, error: guard.error };
    }
    if (updates.admissionNo && updates.admissionNo !== existing.admissionNo) {
      const dup = students.some(
        (s) => s.id !== id && s.schoolId === existing.schoolId && s.admissionNo.toLowerCase() === updates.admissionNo?.toLowerCase()
      );
      if (dup) {
        showToast({
          type: "error",
          message: "Failed to update: Duplicate admission number",
          description: `Admission number ${updates.admissionNo} already belongs to another student.`
        });
        return { success: false, error: "Duplicate admission number" };
      }
    }
    setStudents(
      (prev) => prev.map((s) => s.id === id ? { ...s, ...updates } : s)
    );
    void apiRequest(`/api/students/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(updates)
    });
    showToast({
      type: "success",
      message: "Student information updated successfully.",
      description: `Updated profile details for ${updates.name || existing.name}.`
    });
    return { success: true };
  };
  const deleteStudent = (id) => {
    const existing = students.find((s) => s.id === id);
    if (!existing) {
      showToast({ type: "error", message: "Failed to delete: Student record not found." });
      return { success: false, error: "Student not found." };
    }
    const guard = enforceTenantWriteAccess(existing.schoolId, "delete_student");
    if (!guard.allowed) {
      showToast({ type: "error", message: "Delete blocked by subscription policy", description: guard.error });
      return { success: false, error: guard.error };
    }
    setStudents((prev) => prev.filter((s) => s.id !== id));
    setAttendanceRecords((prev) => prev.filter((r) => r.studentId !== id));
    void apiRequest(`/api/students/${encodeURIComponent(id)}`, { method: "DELETE" });
    setSchools(
      (prev) => prev.map(
        (sch) => sch.id === existing.schoolId ? { ...sch, studentsCount: Math.max(0, sch.studentsCount - 1) } : sch
      )
    );
    setClasses(
      (prev) => prev.map((cls) => {
        if (cls.schoolId === existing.schoolId && (cls.name === existing.class || cls.gradeLevel === existing.class) && cls.section === existing.section) {
          return { ...cls, studentCount: Math.max(0, cls.studentCount - 1) };
        }
        return cls;
      })
    );
    showToast({
      type: "success",
      message: "Student deleted successfully.",
      description: `${existing.name} (Roll #${existing.rollNo}) has been removed from records.`
    });
    return { success: true };
  };
  const addTeacher = (data) => {
    const schoolTeacherCount = teachers.filter((t) => t.schoolId === data.schoolId).length;
    const guard = enforceTenantWriteAccess(data.schoolId, "create_teacher", {
      currentTeachersCount: schoolTeacherCount
    });
    if (!guard.allowed) {
      showToast({ type: "error", message: "Action blocked by subscription policy", description: guard.error });
      return { success: false, error: guard.error };
    }
    if (!data.name?.trim()) {
      showToast({ type: "error", message: "Failed to save: Teacher full name is required." });
      return { success: false, error: "Teacher full name is required." };
    }
    if (!data.email?.trim()) {
      showToast({ type: "error", message: "Failed to save: Official email is required." });
      return { success: false, error: "Email is required." };
    }
    const id = `tch-${Date.now()}`;
    const newTeacher = { ...data, id };
    void apiRequest("/api/teachers", {
      method: "POST",
      body: JSON.stringify(newTeacher)
    }).then((res) => {
      if (!res.ok && res.status === 403) {
        setTeachers((prev) => prev.filter((t) => t.id !== id));
        showToast({ type: "error", message: "Server Policy Enforcement", description: res.error });
      }
    });
    setTeachers((prev) => [newTeacher, ...prev]);
    setSchools(
      (prev) => prev.map(
        (sch) => sch.id === data.schoolId ? { ...sch, teachersCount: sch.teachersCount + 1 } : sch
      )
    );
    showToast({
      type: "success",
      message: "Teacher added successfully.",
      description: `${newTeacher.name} registered to faculty directory.`
    });
    return { success: true };
  };
  const updateTeacher = (id, updates) => {
    const existing = teachers.find((t) => t.id === id);
    if (!existing) {
      showToast({ type: "error", message: "Failed to update: Teacher not found." });
      return { success: false, error: "Teacher not found." };
    }
    setTeachers(
      (prev) => prev.map((t) => t.id === id ? { ...t, ...updates } : t)
    );
    void apiRequest(`/api/teachers/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(updates)
    });
    if (updates.name || updates.phone) {
      setClasses(
        (prev) => prev.map((cls) => {
          if (cls.classInchargeId === id) {
            return {
              ...cls,
              classInchargeName: updates.name || cls.classInchargeName,
              classInchargePhone: updates.phone || cls.classInchargePhone
            };
          }
          return cls;
        })
      );
      setTeachingAssignments(
        (prev) => prev.map((asg) => {
          if (asg.teacherId === id) {
            return {
              ...asg,
              teacherName: updates.name || asg.teacherName,
              teacherPhone: updates.phone || asg.teacherPhone
            };
          }
          return asg;
        })
      );
    }
    showToast({
      type: "success",
      message: "Teacher information updated successfully.",
      description: `Faculty record for ${updates.name || existing.name} updated.`
    });
    return { success: true };
  };
  const deleteTeacher = (id) => {
    const existing = teachers.find((t) => t.id === id);
    if (!existing) {
      showToast({ type: "error", message: "Failed to delete: Teacher not found." });
      return { success: false, error: "Teacher not found." };
    }
    setTeachers((prev) => prev.filter((t) => t.id !== id));
    void apiRequest(`/api/teachers/${encodeURIComponent(id)}`, { method: "DELETE" });
    setClasses(
      (prev) => prev.map((cls) => {
        if (cls.classInchargeId === id) {
          return {
            ...cls,
            classInchargeId: "",
            classInchargeName: "Class Incharge not assigned",
            classInchargePhone: "Not available"
          };
        }
        return cls;
      })
    );
    setTeachingAssignments((prev) => prev.filter((asg) => asg.teacherId !== id));
    setSchools(
      (prev) => prev.map(
        (sch) => sch.id === existing.schoolId ? { ...sch, teachersCount: Math.max(0, sch.teachersCount - 1) } : sch
      )
    );
    showToast({
      type: "success",
      message: "Teacher deleted successfully.",
      description: `${existing.name} removed from faculty rosters.`
    });
    return { success: true };
  };
  const addClass = (data) => {
    if (!data.name?.trim()) {
      showToast({ type: "error", message: "Failed to save: Class name is required." });
      return { success: false, error: "Class name is required." };
    }
    if (!data.section?.trim()) {
      showToast({ type: "error", message: "Failed to save: Section is required." });
      return { success: false, error: "Section is required." };
    }
    const dup = classes.some(
      (c) => c.schoolId === data.schoolId && c.name.toLowerCase() === data.name.toLowerCase() && c.section.toLowerCase() === data.section.toLowerCase()
    );
    if (dup) {
      showToast({
        type: "error",
        message: "Duplicate class and section",
        description: `${data.name} (${data.section}) already exists in this school.`
      });
      return { success: false, error: "Duplicate class & section" };
    }
    let inchargeName = data.classInchargeName || "Class Incharge not assigned";
    let inchargePhone = data.classInchargePhone || "Not available";
    if (data.classInchargeId) {
      const inchargeTeacher = teachers.find((t) => t.id === data.classInchargeId);
      if (inchargeTeacher) {
        inchargeName = inchargeTeacher.name;
        inchargePhone = inchargeTeacher.phone;
      }
    }
    const id = `cls-${Date.now()}`;
    const newClass = {
      ...data,
      id,
      classInchargeName: inchargeName,
      classInchargePhone: inchargePhone,
      studentCount: data.studentCount || 0
    };
    setClasses((prev) => [...prev, newClass]);
    void apiRequest("/api/classes", {
      method: "POST",
      body: JSON.stringify(newClass)
    });
    setSchools(
      (prev) => prev.map(
        (sch) => sch.id === data.schoolId ? { ...sch, classesCount: sch.classesCount + 1 } : sch
      )
    );
    showToast({
      type: "success",
      message: "Class created successfully.",
      description: `${newClass.name} - ${newClass.section} added with Incharge ${newClass.classInchargeName}.`
    });
    return { success: true };
  };
  const updateClass = (id, updates) => {
    const existing = classes.find((c) => c.id === id);
    if (!existing) {
      showToast({ type: "error", message: "Failed to update: Class not found." });
      return { success: false, error: "Class not found." };
    }
    let inchargeName = updates.classInchargeName ?? existing.classInchargeName;
    let inchargePhone = updates.classInchargePhone ?? existing.classInchargePhone;
    if (updates.classInchargeId && updates.classInchargeId !== existing.classInchargeId) {
      const inchargeTeacher = teachers.find((t) => t.id === updates.classInchargeId);
      if (inchargeTeacher) {
        inchargeName = inchargeTeacher.name;
        inchargePhone = inchargeTeacher.phone;
      }
    }
    setClasses(
      (prev) => prev.map(
        (c) => c.id === id ? {
          ...c,
          ...updates,
          classInchargeName: inchargeName,
          classInchargePhone: inchargePhone
        } : c
      )
    );
    void apiRequest(`/api/classes/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ ...updates, classInchargeName: inchargeName, classInchargePhone: inchargePhone })
    });
    showToast({
      type: "success",
      message: "Class updated successfully.",
      description: `Roster and assignments updated for ${updates.name || existing.name}.`
    });
    return { success: true };
  };
  const deleteClass = (id) => {
    const existing = classes.find((c) => c.id === id);
    if (!existing) {
      showToast({ type: "error", message: "Failed to delete: Class not found." });
      return { success: false, error: "Class not found." };
    }
    setClasses((prev) => prev.filter((c) => c.id !== id));
    setTeachingAssignments((prev) => prev.filter((asg) => asg.classId !== id));
    void apiRequest(`/api/classes/${encodeURIComponent(id)}`, { method: "DELETE" });
    setSchools(
      (prev) => prev.map(
        (sch) => sch.id === existing.schoolId ? { ...sch, classesCount: Math.max(0, sch.classesCount - 1) } : sch
      )
    );
    showToast({
      type: "success",
      message: "Class deleted successfully.",
      description: `${existing.name} (${existing.section}) and associated teaching assignments removed.`
    });
    return { success: true };
  };
  const addTeachingAssignment = (data) => {
    const dup = teachingAssignments.some(
      (a) => a.classId === data.classId && a.subjectName.toLowerCase() === data.subjectName.toLowerCase() && a.teacherId === data.teacherId
    );
    if (dup) {
      showToast({
        type: "warning",
        message: "Assignment already exists",
        description: `${data.teacherName} is already assigned to ${data.subjectName} in this class.`
      });
      return { success: false, error: "Assignment already exists" };
    }
    const id = `asg-${Date.now()}`;
    const newAsg = { ...data, id };
    setTeachingAssignments((prev) => [...prev, newAsg]);
    void apiRequest("/api/assignments", {
      method: "POST",
      body: JSON.stringify({ ...newAsg, schoolId: newAsg.schoolId || activeSchoolId, subject: newAsg.subjectName || newAsg.subject })
    });
    setTeachers(
      (prev) => prev.map((t) => {
        if (t.id === data.teacherId) {
          const classLabel = `${data.className}-${data.section}`;
          const current = t.assignedClasses || [];
          if (!current.includes(classLabel)) {
            return { ...t, assignedClasses: [...current, classLabel] };
          }
        }
        return t;
      })
    );
    showToast({
      type: "success",
      message: "Teaching assignment saved successfully.",
      description: `${data.teacherName} assigned to teach ${data.subjectName} (${data.className} ${data.section}).`
    });
    return { success: true };
  };
  const removeTeachingAssignment = (id) => {
    const existing = teachingAssignments.find((a) => a.id === id);
    if (!existing) {
      showToast({ type: "error", message: "Assignment not found." });
      return { success: false, error: "Assignment not found" };
    }
    setTeachingAssignments((prev) => prev.filter((a) => a.id !== id));
    void apiRequest(`/api/assignments/${encodeURIComponent(id)}`, { method: "DELETE" });
    showToast({
      type: "success",
      message: "Teaching assignment removed successfully.",
      description: `Removed ${existing.teacherName} from ${existing.subjectName} (${existing.className}).`
    });
    return { success: true };
  };
  const createSchoolSuperAdmin = async (payload) => {
    const res = await apiRequest("/api/super-admin/schools", {
      method: "POST",
      body: JSON.stringify(payload)
    });
    if (!res.ok || !res.data) {
      showToast({ type: "error", message: "Could not create school", description: res.error });
      return { success: false, error: res.error };
    }
    setSchools((prev) => [res.data.school, ...prev]);
    setSubscriptions((prev) => [res.data.subscription, ...prev.filter((s) => s.schoolId !== res.data.school.id)]);
    if (res.data.historyEntry) setSubscriptionHistory((prev) => [res.data.historyEntry, ...prev]);
    if (res.data.auditLog) setAuditLogs((prev) => [res.data.auditLog, ...prev]);
    showToast({
      type: "success",
      message: `School "${res.data.school.name}" created`,
      description: `Provisioned isolated tenant ${res.data.school.code} on ${res.data.subscription.planName}.`
    });
    return { success: true, school: res.data.school };
  };
  const updateSchoolSuperAdmin = async (schoolId, updates) => {
    const res = await apiRequest(
      `/api/super-admin/schools/${schoolId}`,
      {
        method: "PATCH",
        body: JSON.stringify(updates)
      }
    );
    if (!res.ok || !res.data) {
      showToast({ type: "error", message: "Failed to update school", description: res.error });
      return { success: false, error: res.error };
    }
    setSchools((prev) => prev.map((s) => s.id === schoolId ? res.data.school : s));
    if (res.data.auditLog) setAuditLogs((prev) => [res.data.auditLog, ...prev]);
    showToast({
      type: "success",
      message: "School details updated",
      description: `Saved changes for ${res.data.school.name}.`
    });
    return { success: true };
  };
  const updateSchoolStatusSuperAdmin = async (schoolId, status, reason) => {
    const res = await apiRequest(`/api/super-admin/schools/${schoolId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status, reason })
    });
    if (!res.ok || !res.data) {
      showToast({ type: "error", message: "Status update failed", description: res.error });
      return { success: false, error: res.error };
    }
    setSchools((prev) => prev.map((s) => s.id === schoolId ? res.data.school : s));
    setSubscriptions((prev) => prev.map((sub) => sub.schoolId === schoolId ? res.data.subscription : sub));
    if (res.data.historyEntry) setSubscriptionHistory((prev) => [res.data.historyEntry, ...prev]);
    if (res.data.auditLog) setAuditLogs((prev) => [res.data.auditLog, ...prev]);
    showToast({
      type: status === "suspended" ? "warning" : "success",
      message: `School ${status === "active" ? "activated" : status}`,
      description: `${res.data.school.name} status is now ${status}.`
    });
    return { success: true };
  };
  const deleteSchoolSuperAdmin = async (schoolId, mode, confirmCode) => {
    const res = await apiRequest(`/api/super-admin/schools/${schoolId}?mode=${mode}`, {
      method: "DELETE",
      body: JSON.stringify({ mode, confirmCode })
    });
    if (!res.ok || !res.data) {
      showToast({ type: "error", message: "Deletion failed", description: res.error });
      return { success: false, error: res.error };
    }
    if (mode === "permanent") {
      setSchools((prev) => prev.filter((s) => s.id !== schoolId));
      setSubscriptions((prev) => prev.filter((s) => s.schoolId !== schoolId));
      if (activeSchoolId === schoolId) {
        const nextSchool = schools.find((s) => s.id !== schoolId && s.status !== "deleted");
        if (nextSchool) setActiveSchoolId(nextSchool.id);
      }
      showToast({
        type: "warning",
        message: "School permanently deleted",
        description: "Institution removed permanently from platform."
      });
    } else if (res.data.school) {
      setSchools((prev) => prev.map((s) => s.id === schoolId ? res.data.school : s));
      showToast({
        type: "info",
        message: "School moved to Trash (Soft Deleted)",
        description: "All tenant records are safely preserved and can be restored anytime."
      });
    }
    if (res.data.auditLog) setAuditLogs((prev) => [res.data.auditLog, ...prev]);
    return { success: true };
  };
  const restoreSchoolSuperAdmin = async (schoolId) => {
    const res = await apiRequest(`/api/super-admin/schools/${schoolId}/restore`, {
      method: "POST"
    });
    if (!res.ok || !res.data) {
      showToast({ type: "error", message: "Restore failed", description: res.error });
      return { success: false, error: res.error };
    }
    setSchools((prev) => prev.map((s) => s.id === schoolId ? res.data.school : s));
    setSubscriptions(
      (prev) => prev.some((s) => s.schoolId === schoolId) ? prev.map((s) => s.schoolId === schoolId ? res.data.subscription : s) : [...prev, res.data.subscription]
    );
    if (res.data.auditLog) setAuditLogs((prev) => [res.data.auditLog, ...prev]);
    showToast({
      type: "success",
      message: "School restored successfully",
      description: `${res.data.school.name} is active again with all data intact.`
    });
    return { success: true };
  };
  const assignOrUpdateSubscription = async (schoolId, payload) => {
    const res = await apiRequest(`/api/super-admin/schools/${schoolId}/subscription`, {
      method: "POST",
      body: JSON.stringify(payload)
    });
    if (!res.ok || !res.data) {
      showToast({ type: "error", message: "Subscription update failed", description: res.error });
      return { success: false, error: res.error };
    }
    setSchools((prev) => prev.map((s) => s.id === schoolId ? res.data.school : s));
    setSubscriptions(
      (prev) => prev.some((s) => s.schoolId === schoolId) ? prev.map((s) => s.schoolId === schoolId ? res.data.subscription : s) : [...prev, res.data.subscription]
    );
    if (res.data.historyEntry) setSubscriptionHistory((prev) => [res.data.historyEntry, ...prev]);
    if (res.data.auditLog) setAuditLogs((prev) => [res.data.auditLog, ...prev]);
    showToast({
      type: "success",
      message: "Subscription updated",
      description: `${res.data.school.name} assigned to ${res.data.subscription.planName} (Expires ${res.data.subscription.expiryDate}).`
    });
    return { success: true };
  };
  const extendSchoolSubscription = async (schoolId, payload) => {
    const res = await apiRequest(`/api/super-admin/schools/${schoolId}/subscription/extend`, {
      method: "POST",
      body: JSON.stringify(payload)
    });
    if (!res.ok || !res.data) {
      showToast({ type: "error", message: "Extension failed", description: res.error });
      return { success: false, error: res.error };
    }
    setSchools((prev) => prev.map((s) => s.id === schoolId ? res.data.school : s));
    setSubscriptions((prev) => prev.map((s) => s.schoolId === schoolId ? res.data.subscription : s));
    if (res.data.historyEntry) setSubscriptionHistory((prev) => [res.data.historyEntry, ...prev]);
    if (res.data.auditLog) setAuditLogs((prev) => [res.data.auditLog, ...prev]);
    showToast({
      type: "success",
      message: "Subscription extended",
      description: `New expiry date for ${res.data.school.name}: ${res.data.subscription.expiryDate}.`
    });
    return { success: true };
  };
  const performSubscriptionAction = async (schoolId, payload) => {
    const res = await apiRequest(`/api/super-admin/schools/${schoolId}/subscription/action`, {
      method: "PATCH",
      body: JSON.stringify(payload)
    });
    if (!res.ok || !res.data) {
      showToast({ type: "error", message: "Action failed", description: res.error });
      return { success: false, error: res.error };
    }
    setSchools((prev) => prev.map((s) => s.id === schoolId ? res.data.school : s));
    setSubscriptions((prev) => prev.map((s) => s.schoolId === schoolId ? res.data.subscription : s));
    if (res.data.historyEntry) setSubscriptionHistory((prev) => [res.data.historyEntry, ...prev]);
    if (res.data.auditLog) setAuditLogs((prev) => [res.data.auditLog, ...prev]);
    showToast({
      type: "success",
      message: `Subscription ${payload.action.replace("_", " ")} completed`,
      description: `Updated subscription state for ${res.data.school.name}.`
    });
    return { success: true };
  };
  const createSubscriptionPlan = async (payload) => {
    const res = await apiRequest(
      "/api/super-admin/plans",
      {
        method: "POST",
        body: JSON.stringify(payload)
      }
    );
    if (!res.ok || !res.data) {
      showToast({ type: "error", message: "Failed to create plan", description: res.error });
      return { success: false, error: res.error };
    }
    setSubscriptionPlans((prev) => [...prev, res.data.plan]);
    if (res.data.auditLog) setAuditLogs((prev) => [res.data.auditLog, ...prev]);
    showToast({
      type: "success",
      message: `Plan "${res.data.plan.name}" created`,
      description: `Max ${res.data.plan.maxStudents} students \xB7 ${res.data.plan.maxTeachers} teachers.`
    });
    return { success: true };
  };
  const updateSubscriptionPlan = async (planId, updates) => {
    const res = await apiRequest(
      `/api/super-admin/plans/${planId}`,
      {
        method: "PATCH",
        body: JSON.stringify(updates)
      }
    );
    if (!res.ok || !res.data) {
      showToast({ type: "error", message: "Failed to update plan", description: res.error });
      return { success: false, error: res.error };
    }
    const updated = res.data.plan;
    setSubscriptionPlans((prev) => prev.map((p) => p.id === planId ? updated : p));
    setSubscriptions(
      (prev) => prev.map((sub) => sub.planId === planId ? { ...sub, planName: updated.name } : sub)
    );
    if (res.data.auditLog) setAuditLogs((prev) => [res.data.auditLog, ...prev]);
    showToast({
      type: "success",
      message: `Plan "${updated.name}" updated`,
      description: "Backend quotas and enabled modules updated for all linked schools."
    });
    return { success: true };
  };
  const deleteSubscriptionPlan = async (planId) => {
    const res = await apiRequest(`/api/super-admin/plans/${planId}`, {
      method: "DELETE"
    });
    if (!res.ok || !res.data?.success) {
      showToast({ type: "error", message: "Cannot delete plan", description: res.error });
      return { success: false, error: res.error };
    }
    setSubscriptionPlans((prev) => prev.filter((p) => p.id !== planId));
    if (res.data.auditLog) setAuditLogs((prev) => [res.data.auditLog, ...prev]);
    showToast({
      type: "success",
      message: "Subscription plan deleted",
      description: "Plan has been removed from MongoDB Atlas."
    });
    return { success: true };
  };
  const updatePlatformSettings = async (updates) => {
    const res = await apiRequest(
      "/api/super-admin/settings",
      {
        method: "PATCH",
        body: JSON.stringify(updates)
      }
    );
    if (!res.ok || !res.data) {
      showToast({ type: "error", message: "Settings update failed", description: res.error });
      return { success: false, error: res.error };
    }
    setPlatformSettings(res.data.platformSettings);
    if (res.data.auditLog) setAuditLogs((prev) => [res.data.auditLog, ...prev]);
    showToast({
      type: "success",
      message: "SaaS platform policies saved",
      description: "Default expiry and trial policies updated across the platform."
    });
    return { success: true };
  };
  const registerSchool = (input) => {
    const cleanEmail = input.contactEmail.trim().toLowerCase();
    const existingEmail = schools.some(
      (s) => s.status !== "deleted" && s.contactEmail.toLowerCase() === cleanEmail
    );
    if (existingEmail) {
      return {
        success: false,
        error: `An institution is already registered with "${input.contactEmail}". Please sign in instead.`
      };
    }
    const codePrefix = input.name.replace(/[^a-zA-Z\s]/g, "").split(/\s+/).filter(Boolean).slice(0, 3).map((w) => w[0]?.toUpperCase() || "S").join("");
    const newSchool = {
      id: `sch-${Date.now()}`,
      name: input.name.trim(),
      code: `${codePrefix || "SCH"}-${Math.floor(100 + Math.random() * 900)}`,
      board: input.board,
      district: input.district.trim() || "Islamabad",
      campusName: input.campusName.trim() || "Main Campus",
      contactEmail: cleanEmail,
      contactPhone: input.contactPhone.trim(),
      logoUrl: "/logo/schoolpro-logo.svg",
      studentsCount: 0,
      teachersCount: 1,
      classesCount: 0,
      branchesCount: 1,
      storageUsedMb: 5,
      papersGenerated: 0,
      status: "active",
      subscriptionPlan: "Pilot",
      joinedDate: (/* @__PURE__ */ new Date()).toISOString().split("T")[0],
      principalName: input.principalName.trim(),
      adminName: input.principalName.trim(),
      adminEmail: cleanEmail,
      address: `${input.campusName.trim()}, ${input.district.trim()}`,
      slogan: "Academic Excellence Powered by Al Miftah Academy",
      primaryColor: "#2563EB",
      secondaryColor: "#0F172A",
      accentColor: "#14B8A6",
      academicSession: "2026\u20132027"
    };
    void apiRequest(
      "/api/public/register-school",
      {
        method: "POST",
        body: JSON.stringify({ ...input, code: newSchool.code })
      }
    ).then((res) => {
      if (res.ok && res.data?.school) {
        const srvSchool = { ...newSchool, ...res.data.school };
        setSchools((prev) => prev.map((s) => s.id === newSchool.id ? srvSchool : s));
        setActiveSchoolId(srvSchool.id);
        if (res.data.token && res.data.user) {
          setAuthToken(res.data.token, res.data.user);
          setAuthUser(res.data.user);
        }
        if (res.data.subscription) {
          setSubscriptions((prev) => [
            res.data.subscription,
            ...prev.filter((s) => s.schoolId !== srvSchool.id)
          ]);
        }
      }
    });
    setSchools((prev) => [...prev, newSchool]);
    setActiveSchoolId(newSchool.id);
    return { success: true, school: newSchool };
  };
  const addSubject = async (data) => {
    const res = await apiRequest("/api/subjects", {
      method: "POST",
      body: JSON.stringify({ ...data, schoolId: data.schoolId || activeSchoolId })
    });
    if (!res.ok || !res.data?.subject) {
      showToast({ type: "error", message: "Could not save subject", description: res.error });
      return { success: false, error: res.error };
    }
    setSubjects((prev) => [...prev, res.data.subject]);
    showToast({ type: "success", message: `Subject "${res.data.subject.title}" saved.` });
    return { success: true, subject: res.data.subject };
  };
  const updateSubject = async (id, updates) => {
    const res = await apiRequest(`/api/subjects/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(updates)
    });
    if (!res.ok || !res.data?.subject) return { success: false, error: res.error };
    setSubjects((prev) => prev.map((s) => s.id === id ? res.data.subject : s));
    return { success: true, subject: res.data.subject };
  };
  const deleteSubject = async (id) => {
    const res = await apiRequest(`/api/subjects/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!res.ok) return { success: false, error: res.error };
    setSubjects((prev) => prev.filter((s) => s.id !== id));
    return { success: true };
  };
  const dispatchNotification = async (payload) => {
    const res = await apiRequest("/api/notifications", {
      method: "POST",
      body: JSON.stringify({ ...payload, schoolId: payload.schoolId || activeSchoolId })
    });
    return res.ok ? { success: true, notification: res.data?.notification } : { success: false, error: res.error };
  };
  const updateSchoolSettings = async (schoolId, updates) => {
    const guard = enforceTenantWriteAccess(schoolId, "update_settings");
    if (!guard.allowed) {
      showToast({ type: "error", message: "Settings locked by subscription policy", description: guard.error });
      return { success: false, error: guard.error };
    }
    const previous = schools.find((s) => s.id === schoolId);
    setSchools(
      (prev) => prev.map((sch) => sch.id === schoolId ? { ...sch, ...updates } : sch)
    );
    const res = await apiRequest(`/api/tenants/${schoolId}/settings`, {
      method: "PATCH",
      body: JSON.stringify(updates)
    });
    if (!res.ok) {
      if (previous) {
        setSchools((prev) => prev.map((sch) => sch.id === schoolId ? previous : sch));
      }
      showToast({
        type: "error",
        message: "Failed to save school settings",
        description: res.error || "Server rejected the update."
      });
      return { success: false, error: res.error };
    }
    if (res.data?.school) {
      setSchools((prev) => prev.map((sch) => sch.id === schoolId ? { ...sch, ...res.data.school } : sch));
    }
    showToast({
      type: "success",
      message: "School settings saved successfully.",
      description: "Dynamic school branding, academic parameters, and communication links updated."
    });
    return { success: true, school: res.data?.school };
  };
  const uploadSchoolLogo = async (schoolId, { logoDataUrl, logoShape }) => {
    const guard = enforceTenantWriteAccess(schoolId, "update_settings");
    if (!guard.allowed) {
      showToast({ type: "error", message: "Branding locked by subscription policy", description: guard.error });
      return { success: false, error: guard.error };
    }
    const res = await apiRequest(`/api/tenants/${schoolId}/logo`, {
      method: "POST",
      body: JSON.stringify({ logoDataUrl, logoShape })
    });
    if (!res.ok || !res.data?.school) {
      showToast({
        type: "error",
        message: "Logo upload rejected",
        description: res.error || "Please upload a valid PNG, JPG, JPEG, or WebP logo under 50 KB."
      });
      return { success: false, error: res.error };
    }
    setSchools((prev) => prev.map((sch) => sch.id === schoolId ? { ...sch, ...res.data.school } : sch));
    showToast({
      type: "success",
      message: "School logo saved!",
      description: "Updated across sidebar, dashboards, printable documents, Main Admin, and PWA app icon."
    });
    return { success: true, school: res.data.school, pwaIcons: res.data.pwaIcons };
  };
  const updateSchoolLogoShape = async (schoolId, logoShape) => {
    const guard = enforceTenantWriteAccess(schoolId, "update_settings");
    if (!guard.allowed) {
      showToast({ type: "error", message: "Branding locked by subscription policy", description: guard.error });
      return { success: false, error: guard.error };
    }
    const res = await apiRequest(`/api/tenants/${schoolId}/logo`, {
      method: "PATCH",
      body: JSON.stringify({ logoShape })
    });
    if (!res.ok || !res.data?.school) {
      showToast({ type: "error", message: "Failed to update logo shape", description: res.error });
      return { success: false, error: res.error };
    }
    setSchools((prev) => prev.map((sch) => sch.id === schoolId ? { ...sch, ...res.data.school } : sch));
    showToast({
      type: "success",
      message: `Logo display set to ${logoShape === "circle" ? "Circle" : "Square"}`,
      description: "Applied across the school portal and PWA app icon."
    });
    return { success: true, school: res.data.school };
  };
  const removeSchoolLogo = async (schoolId) => {
    const guard = enforceTenantWriteAccess(schoolId, "update_settings");
    if (!guard.allowed) {
      showToast({ type: "error", message: "Branding locked by subscription policy", description: guard.error });
      return { success: false, error: guard.error };
    }
    const res = await apiRequest(`/api/tenants/${schoolId}/logo`, {
      method: "DELETE"
    });
    if (!res.ok || !res.data?.school) {
      showToast({ type: "error", message: "Failed to remove logo", description: res.error });
      return { success: false, error: res.error };
    }
    setSchools((prev) => prev.map((sch) => sch.id === schoolId ? { ...sch, ...res.data.school } : sch));
    showToast({
      type: "info",
      message: "School logo removed",
      description: "Reverted to the default placeholder emblem."
    });
    return { success: true, school: res.data.school };
  };
  const uploadSchoolMobileBranding = async (schoolId, { logoDataUrl, mobileAppLogoShape, appShortName }) => {
    const guard = enforceTenantWriteAccess(schoolId, "update_settings");
    if (!guard.allowed) {
      showToast({ type: "error", message: "Branding locked by subscription policy", description: guard.error });
      return { success: false, error: guard.error };
    }
    const res = await apiRequest(`/api/tenants/${schoolId}/mobile-branding`, {
      method: "POST",
      body: JSON.stringify({ logoDataUrl, mobileAppLogoShape, appShortName })
    });
    if (!res.ok || !res.data?.school) {
      showToast({
        type: "error",
        message: "Mobile app logo rejected",
        description: res.error || "Please upload a valid PNG, JPG, JPEG, or WebP logo under 50 KB."
      });
      return { success: false, error: res.error };
    }
    setSchools((prev) => prev.map((sch) => sch.id === schoolId ? { ...sch, ...res.data.school } : sch));
    showToast({
      type: "success",
      message: "School mobile app branding saved!",
      description: `PWA manifest & icons updated (${res.data.school.appShortName || "App"}).`
    });
    return { success: true, school: res.data.school, branding: res.data.branding };
  };
  const updateSchoolMobileBranding = async (schoolId, { appShortName, mobileAppLogoShape }) => {
    const guard = enforceTenantWriteAccess(schoolId, "update_settings");
    if (!guard.allowed) {
      showToast({ type: "error", message: "Branding locked by subscription policy", description: guard.error });
      return { success: false, error: guard.error };
    }
    const res = await apiRequest(`/api/tenants/${schoolId}/mobile-branding`, {
      method: "PATCH",
      body: JSON.stringify({ appShortName, mobileAppLogoShape })
    });
    if (!res.ok || !res.data?.school) {
      showToast({ type: "error", message: "Failed to update mobile branding", description: res.error });
      return { success: false, error: res.error };
    }
    setSchools((prev) => prev.map((sch) => sch.id === schoolId ? { ...sch, ...res.data.school } : sch));
    showToast({
      type: "success",
      message: `Mobile app name set to "${res.data.school.appShortName}"`,
      description: "School PWA manifest refreshed with the updated branding."
    });
    return { success: true, school: res.data.school, branding: res.data.branding };
  };
  const resetSchoolMobileBranding = async (schoolId, { resetAll = false } = {}) => {
    const guard = enforceTenantWriteAccess(schoolId, "update_settings");
    if (!guard.allowed) {
      showToast({ type: "error", message: "Branding locked by subscription policy", description: guard.error });
      return { success: false, error: guard.error };
    }
    const res = await apiRequest(`/api/tenants/${schoolId}/mobile-branding${resetAll ? "?reset=true" : ""}`, {
      method: "DELETE"
    });
    if (!res.ok || !res.data?.school) {
      showToast({ type: "error", message: "Failed to reset mobile branding", description: res.error });
      return { success: false, error: res.error };
    }
    setSchools((prev) => prev.map((sch) => sch.id === schoolId ? { ...sch, ...res.data.school } : sch));
    showToast({
      type: "info",
      message: resetAll ? "Default mobile branding restored" : "Custom mobile icon removed",
      description: resetAll
        ? `Reset to auto-suggested abbreviation (${res.data.school.appShortName}) and school logo fallback.`
        : "Mobile app icon now falls back to your school's main logo."
    });
    return { success: true, school: res.data.school, branding: res.data.branding };
  };
  const saveMainAdminBranding = async ({ appName, appShortName, logoDataUrl, logoShape, themeColor }) => {
    const isLogoUpload = Boolean(logoDataUrl);
    const res = await apiRequest("/api/super-admin/branding", {
      method: isLogoUpload ? "POST" : "PATCH",
      body: JSON.stringify(
        isLogoUpload
          ? { appName, appShortName, logoDataUrl, logoShape, themeColor }
          : { appName, appShortName, logoShape, themeColor }
      )
    });
    if (!res.ok || !res.data?.branding) {
      showToast({
        type: "error",
        message: "Main Admin branding update failed",
        description: res.error || "Only the authorized Main Admin can update platform app branding."
      });
      return { success: false, error: res.error };
    }
    setPlatformSettings((prev) => ({ ...(prev || {}), mainAdminBranding: res.data.branding }));
    showToast({
      type: "success",
      message: "Main Admin app branding saved!",
      description: `Independent Main Admin manifest updated (${res.data.branding.appShortName}). Schools are unaffected.`
    });
    return { success: true, branding: res.data.branding, pwaIcons: res.data.pwaIcons };
  };
  const resetMainAdminBranding = async ({ resetAll = false } = {}) => {
    const res = await apiRequest(`/api/super-admin/branding${resetAll ? "?reset=true" : ""}`, {
      method: "DELETE"
    });
    if (!res.ok || !res.data?.branding) {
      showToast({ type: "error", message: "Failed to reset Main Admin branding", description: res.error });
      return { success: false, error: res.error };
    }
    setPlatformSettings((prev) => ({ ...(prev || {}), mainAdminBranding: res.data.branding }));
    showToast({
      type: "info",
      message: resetAll ? "Main Admin default branding restored" : "Main Admin custom logo removed",
      description: "Main Admin PWA manifest refreshed."
    });
    return { success: true, branding: res.data.branding };
  };
  const resetSchoolSettings = (schoolId) => {
    const original = mockSchools.find((s) => s.id === schoolId);
    if (original) {
      setSchools(
        (prev) => prev.map((sch) => sch.id === schoolId ? { ...original } : sch)
      );
      void apiRequest(`/api/tenants/${schoolId}/settings`, {
        method: "PATCH",
        body: JSON.stringify({
          name: original.name,
          campusName: original.campusName,
          board: original.board,
          district: original.district,
          contactPhone: original.contactPhone,
          address: original.address,
          slogan: original.slogan,
          primaryColor: original.primaryColor,
          secondaryColor: original.secondaryColor,
          accentColor: original.accentColor
        })
      });
      showToast({
        type: "info",
        message: "School settings reset to defaults.",
        description: "Original institution parameters restored."
      });
    }
  };
  const updateSchoolTheme = (schoolId, theme) => {
    const targetSchool = schools.find((s) => s.id === schoolId);
    const colors = {
      primaryColor: theme.primaryColor,
      secondaryColor: theme.secondaryColor,
      accentColor: theme.accentColor
    };
    setSchools(
      (prev) => prev.map(
        (sch) => sch.id === schoolId ? { ...sch, ...colors } : sch
      )
    );
    void apiRequest(`/api/tenants/${schoolId}/settings`, {
      method: "PATCH",
      body: JSON.stringify(colors)
    });
    showToast({
      type: "success",
      message: "School theme saved and applied successfully.",
      description: `${targetSchool?.name || "School"} theme (${theme.primaryColor} \xB7 ${theme.secondaryColor} \xB7 ${theme.accentColor}) is now active and isolated to this tenant.`
    });
    return { success: true };
  };
  const resetSchoolTheme = (schoolId) => {
    const original = mockSchools.find((s) => s.id === schoolId);
    const defaultColors = {
      primaryColor: original?.primaryColor || "#2563EB",
      secondaryColor: original?.secondaryColor || "#0F172A",
      accentColor: original?.accentColor || "#14B8A6"
    };
    setSchools(
      (prev) => prev.map((sch) => sch.id === schoolId ? { ...sch, ...defaultColors } : sch)
    );
    void apiRequest(`/api/tenants/${schoolId}/settings`, {
      method: "PATCH",
      body: JSON.stringify(defaultColors)
    });
    showToast({
      type: "info",
      message: "School theme reset to default palette.",
      description: `Restored ${original?.name || "default"} theme colors.`
    });
  };
  const addExamination = (data) => {
    const id = `exam-${Date.now()}`;
    const newExam = {
      ...data,
      id,
      createdAt: (/* @__PURE__ */ new Date()).toISOString().split("T")[0]
    };
    setExaminations((prev) => [newExam, ...prev]);
    void apiRequest("/api/examinations", {
      method: "POST",
      body: JSON.stringify({ ...newExam, schoolId: newExam.schoolId || activeSchoolId, title: newExam.name || newExam.title })
    });
    showToast({
      type: "success",
      message: "Examination created successfully.",
      description: `${newExam.name} scheduled with ${newExam.schedules.length} class subject examinations.`
    });
    return { success: true, exam: newExam };
  };
  const updateExamination = (id, updates) => {
    setExaminations(
      (prev) => prev.map((exam) => exam.id === id ? { ...exam, ...updates } : exam)
    );
    void apiRequest(`/api/examinations/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(updates)
    });
    showToast({
      type: "success",
      message: "Examination updated successfully.",
      description: "Schedule dates, subject configurations, and room rosters updated."
    });
    return { success: true };
  };
  const deleteExamination = (id) => {
    const exam = examinations.find((e) => e.id === id);
    setExaminations((prev) => prev.filter((e) => e.id !== id));
    void apiRequest(`/api/examinations/${encodeURIComponent(id)}`, { method: "DELETE" });
    showToast({
      type: "success",
      message: "Examination deleted successfully.",
      description: exam ? `${exam.name} and its scheduled time slots removed.` : void 0
    });
    return { success: true };
  };
  const addStudyMaterial = (data) => {
    const id = `mat-${Date.now()}`;
    const newMaterial = {
      ...data,
      id,
      uploadDate: (/* @__PURE__ */ new Date()).toISOString().split("T")[0],
      processingStatus: "Completed",
      chapterExtractionStatus: "Completed"
    };
    setStudyMaterials((prev) => [newMaterial, ...prev]);
    void apiRequest("/api/study-materials", {
      method: "POST",
      body: JSON.stringify({ ...newMaterial, schoolId: newMaterial.schoolId || activeSchoolId, title: newMaterial.bookTitle || newMaterial.title, subject: newMaterial.subjectName || newMaterial.subject, grade: newMaterial.className || newMaterial.grade })
    });
    showToast({
      type: "success",
      message: "Textbook & study material uploaded successfully.",
      description: `${newMaterial.bookTitle} ingested and mapped to ${newMaterial.className} ${newMaterial.subjectName}.`
    });
    return { success: true };
  };
  const updateStudyMaterial = (id, updates) => {
    setStudyMaterials(
      (prev) => prev.map((mat) => mat.id === id ? { ...mat, ...updates } : mat)
    );
    void apiRequest(`/api/study-materials/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify(updates)
    });
    showToast({
      type: "success",
      message: "Study material updated successfully.",
      description: "Chapter metadata, learning outcomes, and sequence saved."
    });
    return { success: true };
  };
  const deleteStudyMaterial = (id) => {
    const mat = studyMaterials.find((m) => m.id === id);
    setStudyMaterials((prev) => prev.filter((m) => m.id !== id));
    void apiRequest(`/api/study-materials/${encodeURIComponent(id)}`, { method: "DELETE" });
    showToast({
      type: "success",
      message: "Study material deleted successfully.",
      description: mat ? `${mat.bookTitle} removed from subject curriculum library.` : void 0
    });
    return { success: true };
  };
  const saveGeneratedPaper = (paper) => {
    setGeneratedPapers((prev) => {
      const exists = prev.some((p) => p.id === paper.id);
      if (exists) {
        return prev.map((p) => p.id === paper.id ? paper : p);
      }
      return [paper, ...prev];
    });
    void apiRequest("/api/papers", {
      method: "POST",
      body: JSON.stringify({ ...paper, schoolId: paper.schoolId || activeSchoolId, subject: paper.subjectName || paper.subject })
    });
    if (paper.examinationId) {
      setExaminations(
        (prev) => prev.map((ex) => {
          if (ex.id === paper.examinationId) {
            return {
              ...ex,
              schedules: ex.schedules.map((sch) => {
                if (sch.className === paper.className && sch.subjectName.toLowerCase() === paper.subjectName.toLowerCase()) {
                  return { ...sch, paperId: paper.id, paperStatus: paper.status };
                }
                return sch;
              })
            };
          }
          return ex;
        })
      );
    }
    showToast({
      type: "success",
      message: "Question paper saved successfully.",
      description: `Draft for ${paper.paperTitle} (${paper.totalMarks} Marks) saved in question repository.`
    });
    return { success: true };
  };
  const approveGeneratedPaper = (id, approvedBy) => {
    const approvedAt = (/* @__PURE__ */ new Date()).toISOString().replace("T", " ").substring(0, 16);
    let targetPaper;
    setGeneratedPapers(
      (prev) => prev.map((p) => {
        if (p.id === id) {
          targetPaper = { ...p, status: "Approved", approvedBy, approvedAt };
          return targetPaper;
        }
        return p;
      })
    );
    void apiRequest(`/api/papers/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "Approved", approvedBy, approvedAt })
    });
    if (targetPaper?.examinationId) {
      setExaminations(
        (prev) => prev.map((ex) => {
          if (ex.id === targetPaper?.examinationId) {
            return {
              ...ex,
              schedules: ex.schedules.map((sch) => {
                if (sch.paperId === id || sch.className === targetPaper?.className && sch.subjectName === targetPaper?.subjectName) {
                  return { ...sch, paperId: id, paperStatus: "Approved" };
                }
                return sch;
              })
            };
          }
          return ex;
        })
      );
    }
    showToast({
      type: "success",
      message: "Question paper approved successfully.",
      description: "Paper verified by authorized faculty. Ready for PDF download and printing."
    });
    return { success: true };
  };
  const publishGeneratedPaper = (id) => {
    let targetPaper;
    setGeneratedPapers(
      (prev) => prev.map((p) => {
        if (p.id === id) {
          targetPaper = { ...p, status: "Published" };
          return targetPaper;
        }
        return p;
      })
    );
    void apiRequest(`/api/papers/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "Published" })
    });
    if (targetPaper?.examinationId) {
      setExaminations(
        (prev) => prev.map((ex) => {
          if (ex.id === targetPaper?.examinationId) {
            return {
              ...ex,
              schedules: ex.schedules.map((sch) => {
                if (sch.paperId === id || sch.className === targetPaper?.className && sch.subjectName === targetPaper?.subjectName) {
                  return { ...sch, paperId: id, paperStatus: "Published" };
                }
                return sch;
              })
            };
          }
          return ex;
        })
      );
    }
    showToast({
      type: "success",
      message: "Question paper published for examination.",
      description: "Paper unlocked for offline print distribution and student portal online attempts."
    });
    return { success: true };
  };
  const deleteGeneratedPaper = (id) => {
    const paper = generatedPapers.find((p) => p.id === id);
    setGeneratedPapers((prev) => prev.filter((p) => p.id !== id));
    void apiRequest(`/api/papers/${encodeURIComponent(id)}`, { method: "DELETE" });
    if (paper?.examinationId) {
      setExaminations(
        (prev) => prev.map((ex) => {
          if (ex.id === paper.examinationId) {
            return {
              ...ex,
              schedules: ex.schedules.map((sch) => {
                if (sch.paperId === id) {
                  return { ...sch, paperId: void 0, paperStatus: "Not Generated" };
                }
                return sch;
              })
            };
          }
          return ex;
        })
      );
    }
    showToast({
      type: "success",
      message: "Question paper deleted successfully.",
      description: paper ? `${paper.paperTitle} removed.` : void 0
    });
    return { success: true };
  };
  const submitOnlineExamAttempt = (attempt) => {
    const id = `att-${Date.now()}`;
    const newAttempt = {
      ...attempt,
      id,
      status: "Submitted",
      submittedAt: (/* @__PURE__ */ new Date()).toISOString().replace("T", " ").substring(0, 16)
    };
    setOnlineExamAttempts((prev) => [newAttempt, ...prev.filter((a) => a.studentId !== attempt.studentId || a.paperId !== attempt.paperId)]);
    void apiRequest("/api/online-attempts", {
      method: "POST",
      body: JSON.stringify({ ...newAttempt, schoolId: newAttempt.schoolId || activeSchoolId, score: newAttempt.totalScore ?? newAttempt.score ?? 0 })
    });
    showToast({
      type: "success",
      message: "Online examination submitted successfully.",
      description: `Candidate answers recorded and auto-evaluated. Score: ${newAttempt.totalScore}/${newAttempt.totalMarks}.`
    });
    return { success: true, score: newAttempt.totalScore };
  };
  const saveExamMarksRecord = (record) => {
    const id = `mrk-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const newRecord = {
      ...record,
      id,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString().split("T")[0]
    };
    setMarksRecords((prev) => [
      newRecord,
      ...prev.filter(
        (m) => !(m.examinationId === record.examinationId && m.studentId === record.studentId && m.subjectName.toLowerCase() === record.subjectName.toLowerCase())
      )
    ]);
    void apiRequest("/api/marks", {
      method: "POST",
      body: JSON.stringify({ ...newRecord, schoolId: newRecord.schoolId || activeSchoolId })
    });
    setStudents(
      (prev) => prev.map((std) => {
        if (std.id === record.studentId) {
          const existingHistory = std.examHistory || [];
          const updatedSubjectResult = {
            subject: record.subjectName,
            totalMarks: record.totalMarks,
            obtainedMarks: record.isAbsent ? 0 : record.obtainedMarks,
            grade: record.grade,
            remarks: record.remarks
          };
          return {
            ...std,
            academicStanding: record.grade,
            examHistory: [
              {
                id: `ex-res-${Date.now()}`,
                studentId: std.id,
                examName: record.examinationId,
                session: activeSchool.academicSession || "2026\u20132027",
                date: (/* @__PURE__ */ new Date()).toISOString().split("T")[0],
                subjects: [updatedSubjectResult],
                totalMarks: record.totalMarks,
                obtainedMarks: record.isAbsent ? 0 : record.obtainedMarks,
                percentage: record.percentage,
                grade: record.grade
              },
              ...existingHistory
            ]
          };
        }
        return std;
      })
    );
    showToast({
      type: "success",
      message: "Examination mark recorded successfully.",
      description: `${record.studentName} \u2014 ${record.subjectName}: ${record.obtainedMarks}/${record.totalMarks} (${record.grade}).`
    });
    return { success: true };
  };
  const batchSaveExamMarksRecords = (records) => {
    const now = (/* @__PURE__ */ new Date()).toISOString().split("T")[0];
    const created = records.map((r, i) => ({
      ...r,
      id: `mrk-batch-${Date.now()}-${i}`,
      updatedAt: now
    }));
    setMarksRecords((prev) => {
      const filtered = prev.filter(
        (p) => !records.some(
          (r) => r.examinationId === p.examinationId && r.studentId === p.studentId && r.subjectName.toLowerCase() === p.subjectName.toLowerCase()
        )
      );
      return [...created, ...filtered];
    });
    void apiRequest("/api/marks", {
      method: "POST",
      body: JSON.stringify({ schoolId: activeSchoolId, records: created.map((c) => ({ ...c, schoolId: c.schoolId || activeSchoolId })) })
    });
    showToast({
      type: "success",
      message: "Examination marks committed successfully.",
      description: `Roster of ${records.length} student marks updated and committed to central student assessment ledger.`
    });
    return { success: true };
  };
  const updateExamSettings = (updates) => {
    setExamSettings((prev) => ({ ...prev, ...updates }));
    void apiRequest("/api/exam-settings", {
      method: "PATCH",
      body: JSON.stringify({ ...updates, schoolId: activeSchoolId })
    });
    showToast({
      type: "success",
      message: "Examination settings updated successfully.",
      description: "Default pass marks, PDF template, watermark, and print options saved."
    });
  };
  const updateAttendanceStatus = (recordId, newStatus) => {
    const nowTime = (/* @__PURE__ */ new Date()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    setAttendanceRecords(
      (prev) => prev.map((r) => {
        if (r.id !== recordId) return r;
        const nextRec = {
          ...r,
          status: newStatus,
          markedAt: nowTime,
          checkInTime: newStatus === "present" || newStatus === "late" ? r.checkInTime || nowTime : void 0,
          absentReason: void 0,
          absentRemarks: void 0,
          lateReason: void 0,
          delayMinutes: void 0,
          leaveCategory: newStatus === "leave" ? r.leaveCategory || "Personal" : void 0,
          leaveReason: newStatus === "leave" ? r.leaveReason || "" : void 0
        };
        void apiRequest("/api/attendance", { method: "POST", body: JSON.stringify({ ...nextRec, schoolId: nextRec.schoolId || activeSchoolId }) });
        return nextRec;
      })
    );
  };
  const bulkMarkAttendancePresent = (targetRecordIds) => {
    const nowTime = (/* @__PURE__ */ new Date()).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const targetSet = targetRecordIds ? new Set(targetRecordIds) : null;
    const updatedBatch = [];
    setAttendanceRecords(
      (prev) => prev.map((r) => {
        if (targetSet && !targetSet.has(r.id)) return r;
        const nextRec = {
          ...r,
          status: "present",
          markedAt: nowTime,
          checkInTime: nowTime,
          absentReason: void 0,
          absentRemarks: void 0,
          lateReason: void 0,
          delayMinutes: void 0,
          leaveCategory: void 0,
          leaveReason: void 0
        };
        updatedBatch.push({ ...nextRec, schoolId: nextRec.schoolId || activeSchoolId });
        return nextRec;
      })
    );
    if (updatedBatch.length > 0) {
      void apiRequest("/api/attendance", {
        method: "POST",
        body: JSON.stringify({ schoolId: activeSchoolId, records: updatedBatch })
      });
    }
    showToast({
      type: "success",
      message: targetSet ? `Marked ${targetSet.size} filtered student(s) Present.` : "All cohort students marked Present."
    });
  };
  const updateAttendanceEntry = (updated) => {
    setAttendanceRecords((prev) => prev.map((r) => r.id === updated.id ? updated : r));
    void apiRequest("/api/attendance", {
      method: "POST",
      body: JSON.stringify({ ...updated, schoolId: updated.schoolId || activeSchoolId })
    });
    showToast({
      type: "success",
      message: `Updated attendance details for ${updated.studentName}.`
    });
  };
  const updateAttendanceLeaveNote = (recordId, leaveReason) => {
    setAttendanceRecords(
      (prev) => prev.map((r) => {
        if (r.id !== recordId) return r;
        const nextRec = { ...r, leaveReason };
        void apiRequest(`/api/attendance/${encodeURIComponent(recordId)}`, {
          method: "PATCH",
          body: JSON.stringify({ leaveReason })
        });
        return nextRec;
      })
    );
  };
  const markFeeChallanPaid = (challanId) => {
    const paidChallan = feeChallans.find((c) => c.id === challanId);
    setFeeChallans(
      (prev) => prev.map((c) => c.id === challanId ? { ...c, status: "paid" } : c)
    );
    void apiRequest(`/api/fees/${encodeURIComponent(challanId)}`, {
      method: "PATCH",
      body: JSON.stringify({ status: "paid", paidDate: new Date().toISOString().split("T")[0] })
    });
    if (paidChallan?.studentId) {
      setStudents(
        (prev) => prev.map(
          (s) => s.id === paidChallan.studentId ? { ...s, feeStatus: "paid", outstandingBalance: 0 } : s
        )
      );
    }
    showToast({
      type: "success",
      message: "Challan payment received & marked cleared.",
      description: paidChallan ? `${paidChallan.challanNumber} \xB7 ${paidChallan.studentName}` : void 0
    });
  };
  const generateBatchFeeChallans = () => {
    const schoolStudents = students.filter(
      (s) => s.schoolId === activeSchoolId && s.status === "Active"
    );
    const existingKeys = new Set(
      feeChallans.map((c) => c.studentId || c.studentName.toLowerCase())
    );
    const missingStudents = schoolStudents.filter(
      (s) => !existingKeys.has(s.id) && !existingKeys.has(s.name.toLowerCase())
    );
    if (missingStudents.length === 0) {
      showToast({
        type: "info",
        message: "All active students already have active challans for this cycle."
      });
      return { createdCount: 0 };
    }
    const monthLabel = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric" }).format(
      /* @__PURE__ */ new Date()
    );
    const dueDate = new Date(Date.now() + 10 * 864e5).toISOString().split("T")[0];
    const newChallans = missingStudents.map((s, idx) => ({
      id: `chl-${Date.now()}-${idx}`,
      challanNumber: `CHL-${activeSchool.code}-${String(feeChallans.length + idx + 101).padStart(4, "0")}`,
      studentId: s.id,
      studentName: s.name,
      rollNo: s.rollNo,
      class: s.class,
      section: s.section,
      month: monthLabel,
      amount: s.monthlyTuitionFee || 16500,
      dueDate,
      status: "unpaid",
      fatherPhone: s.fatherPhone
    }));
    setFeeChallans((prev) => [...newChallans, ...prev]);
    void apiRequest("/api/fees", {
      method: "POST",
      body: JSON.stringify({ schoolId: activeSchoolId, challans: newChallans.map((c) => ({ ...c, schoolId: activeSchoolId })) })
    });
    showToast({
      type: "success",
      message: `Generated ${newChallans.length} new monthly fee challan(s).`,
      description: `Added to ${activeSchool.name} billing ledger.`
    });
    return { createdCount: newChallans.length };
  };
  const isModuleDisabledByMainAdmin = useCallback((moduleKey) => {
    const role = authUser?.role || sessionRole;
    if (role === "super-admin" || !moduleKey) return false;
    return !schoolEnabledModules.includes(moduleKey);
  }, [authUser?.role, sessionRole, schoolEnabledModules]);
  const canAccessModule = useCallback((moduleKey, action = "view") => {
    const role = authUser?.role || sessionRole;
    if (role === "super-admin" || !moduleKey) return true;
    if (!schoolEnabledModules.includes(moduleKey)) return false;
    return hasEffectivePermission(effectivePermissions, moduleKey, action, role);
  }, [authUser?.role, sessionRole, schoolEnabledModules, effectivePermissions]);
  const getNavAccess = useCallback((navId) => {
    const role = authUser?.role || sessionRole;
    if (role === "super-admin") {
      return { allowed: true, reason: null, moduleKey: null };
    }
    const SUPER_ADMIN_ONLY_NAVS = new Set([
      "approvals",
      "schools",
      "subscriptions",
      "plans",
      "school-users",
      "platform-analytics"
    ]);
    if (SUPER_ADMIN_ONLY_NAVS.has(navId)) {
      return { allowed: false, reason: "PERMISSION_DENIED", moduleKey: null };
    }
    if (navId === "user-permissions") {
      if (role === "school-admin") {
        return { allowed: true, reason: null, moduleKey: "user_accounts" };
      }
      return { allowed: false, reason: "PERMISSION_DENIED", moduleKey: "user_accounts" };
    }
    const moduleKey = getModuleForNav(navId, role);
    if (!moduleKey) {
      return { allowed: true, reason: null, moduleKey: null };
    }
    if (!schoolEnabledModules.includes(moduleKey)) {
      return { allowed: false, reason: "MODULE_DISABLED_FOR_SCHOOL", moduleKey };
    }
    if (!hasEffectivePermission(effectivePermissions, moduleKey, "view", role)) {
      return { allowed: false, reason: "PERMISSION_DENIED", moduleKey };
    }
    return { allowed: true, reason: null, moduleKey };
  }, [authUser?.role, sessionRole, schoolEnabledModules, effectivePermissions]);
  return <SchoolDataContext.Provider
    value={{
      activeSchoolId,
      setActiveSchoolId,
      activeSchool,
      schools,
      students,
      teachers,
      classes,
      teachingAssignments,
      subjects,
      addSubject,
      updateSubject,
      deleteSubject,
      dispatchNotification,
      attendanceRecords,
      feeChallans,
      toasts,
      examinations,
      studyMaterials,
      generatedPapers,
      onlineExamAttempts,
      marksRecords,
      examSettings,
      addStudent,
      updateStudent,
      deleteStudent,
      addTeacher,
      updateTeacher,
      deleteTeacher,
      addClass,
      updateClass,
      deleteClass,
      addTeachingAssignment,
      removeTeachingAssignment,
      addExamination,
      updateExamination,
      deleteExamination,
      addStudyMaterial,
      updateStudyMaterial,
      deleteStudyMaterial,
      saveGeneratedPaper,
      approveGeneratedPaper,
      publishGeneratedPaper,
      deleteGeneratedPaper,
      submitOnlineExamAttempt,
      saveExamMarksRecord,
      batchSaveExamMarksRecords,
      updateExamSettings,
      updateAttendanceStatus,
      bulkMarkAttendancePresent,
      updateAttendanceEntry,
      updateAttendanceLeaveNote,
      markFeeChallanPaid,
      generateBatchFeeChallans,
      previewThemeSchoolId,
      setPreviewThemeSchoolId,
      subscriptionPlans,
      subscriptions,
      subscriptionHistory,
      auditLogs,
      platformSettings,
      saasSyncing,
      authUser,
      setAuthUser,
      authChecked,
      adminConfigured,
      superAdminConfigured,
      serverPortalAccess,
      schoolEnabledModules,
      schoolDisabledModules,
      effectivePermissions,
      linkedStudentIds,
      schoolEntitlements,
      selectedPermissionUserId,
      setSelectedPermissionUserId,
      canAccessModule,
      isModuleDisabledByMainAdmin,
      getNavAccess,
      loginWithPassword,
      claimAdminPassword,
      logoutSession,
      syncSessionContext,
      refreshPlatformBootstrap,
      getSchoolSubscription,
      getSchoolPlan,
      getSchoolPortalAccess,
      createSchoolSuperAdmin,
      updateSchoolSuperAdmin,
      updateSchoolStatusSuperAdmin,
      deleteSchoolSuperAdmin,
      restoreSchoolSuperAdmin,
      assignOrUpdateSubscription,
      extendSchoolSubscription,
      performSubscriptionAction,
      createSubscriptionPlan,
      updateSubscriptionPlan,
      deleteSubscriptionPlan,
      updatePlatformSettings,
      registerSchool,
      updateSchoolSettings,
      uploadSchoolLogo,
      updateSchoolLogoShape,
      removeSchoolLogo,
      uploadSchoolMobileBranding,
      updateSchoolMobileBranding,
      resetSchoolMobileBranding,
      saveMainAdminBranding,
      resetMainAdminBranding,
      resetSchoolSettings,
      updateSchoolTheme,
      resetSchoolTheme,
      getClassForStudent,
      getClassInchargeForStudent,
      getAssignmentsForClass,
      getAssignmentsForTeacher,
      getStudentsForClass,
      showToast,
      removeToast
    }}
  >
      {children}
    </SchoolDataContext.Provider>;
};
const useSchoolData = () => {
  const context = useContext(SchoolDataContext);
  if (!context) {
    throw new Error("useSchoolData must be used within a SchoolDataProvider");
  }
  return context;
};
export {
  SchoolDataProvider,
  useSchoolData
};
