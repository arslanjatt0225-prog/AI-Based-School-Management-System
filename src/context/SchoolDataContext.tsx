import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import {
  School,
  Student,
  Teacher,
  SchoolClass,
  TeachingAssignment,
  ToastNotification,
  AttendanceEntry,
  AttendanceStatus,
  FeeChallan,
  Examination,
  StudyMaterial,
  GeneratedQuestionPaper,
  OnlineExamAttempt,
  ExamMarksRecord,
  ExamSettings,
  SubscriptionPlan,
  SchoolSubscription,
  SubscriptionHistoryEntry,
  AuditLogItem,
  SaasPlatformSettings,
  SchoolStatus,
  ExpiredAccessPolicy,
  RoleType,
} from '../types';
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
  demoAttendanceRecords,
} from '../services/mockData';
import {
  defaultSubscriptionPlans,
  buildDefaultSubscriptions,
  buildInitialSubscriptionHistory,
  defaultPlatformSettings,
} from '../services/saasSeedData';
import {
  computeEffectiveSubscriptionStatus,
  evaluateSchoolPortalAccess,
  getPlanLimitsForSchool,
  SchoolPortalAccessEvaluation,
} from '../lib/subscriptionUtils';
import { apiRequest, setApiSessionContext } from '../services/apiClient';

interface SchoolDataContextType {
  // State
  activeSchoolId: string;
  setActiveSchoolId: (id: string) => void;
  activeSchool: School;
  schools: School[];
  students: Student[];
  teachers: Teacher[];
  classes: SchoolClass[];
  teachingAssignments: TeachingAssignment[];
  attendanceRecords: AttendanceEntry[];
  feeChallans: FeeChallan[];
  toasts: ToastNotification[];

  // Examinations & Study Material State
  examinations: Examination[];
  studyMaterials: StudyMaterial[];
  generatedPapers: GeneratedQuestionPaper[];
  onlineExamAttempts: OnlineExamAttempt[];
  marksRecords: ExamMarksRecord[];
  examSettings: ExamSettings;

  // Student CRUD
  addStudent: (data: Omit<Student, 'id'>) => { success: boolean; error?: string };
  updateStudent: (id: string, updates: Partial<Student>) => { success: boolean; error?: string };
  deleteStudent: (id: string) => { success: boolean; error?: string };

  // Faculty CRUD
  addTeacher: (data: Omit<Teacher, 'id'>) => { success: boolean; error?: string };
  updateTeacher: (id: string, updates: Partial<Teacher>) => { success: boolean; error?: string };
  deleteTeacher: (id: string) => { success: boolean; error?: string };

  // Class CRUD
  addClass: (data: Omit<SchoolClass, 'id'>) => { success: boolean; error?: string };
  updateClass: (id: string, updates: Partial<SchoolClass>) => { success: boolean; error?: string };
  deleteClass: (id: string) => { success: boolean; error?: string };

  // Teaching Assignments
  addTeachingAssignment: (data: Omit<TeachingAssignment, 'id'>) => { success: boolean; error?: string };
  removeTeachingAssignment: (id: string) => { success: boolean; error?: string };

  // Examination CRUD
  addExamination: (data: Omit<Examination, 'id' | 'createdAt'>) => { success: boolean; error?: string; exam?: Examination };
  updateExamination: (id: string, updates: Partial<Examination>) => { success: boolean; error?: string };
  deleteExamination: (id: string) => { success: boolean; error?: string };

  // Study Material CRUD
  addStudyMaterial: (data: Omit<StudyMaterial, 'id' | 'uploadDate'>) => { success: boolean; error?: string };
  updateStudyMaterial: (id: string, updates: Partial<StudyMaterial>) => { success: boolean; error?: string };
  deleteStudyMaterial: (id: string) => { success: boolean; error?: string };

  // Question Papers
  saveGeneratedPaper: (paper: GeneratedQuestionPaper) => { success: boolean; error?: string };
  approveGeneratedPaper: (id: string, approvedBy: string) => { success: boolean; error?: string };
  publishGeneratedPaper: (id: string) => { success: boolean; error?: string };
  deleteGeneratedPaper: (id: string) => { success: boolean; error?: string };

  // Online Exam Attempts
  submitOnlineExamAttempt: (attempt: Omit<OnlineExamAttempt, 'id'>) => { success: boolean; score?: number };

  // Marks Entry
  saveExamMarksRecord: (record: Omit<ExamMarksRecord, 'id' | 'updatedAt'>) => { success: boolean };
  batchSaveExamMarksRecords: (records: Omit<ExamMarksRecord, 'id' | 'updatedAt'>[]) => { success: boolean };

  // Exam Settings
  updateExamSettings: (updates: Partial<ExamSettings>) => void;

  // Attendance Actions
  updateAttendanceStatus: (recordId: string, newStatus: AttendanceStatus) => void;
  bulkMarkAttendancePresent: (targetRecordIds?: string[]) => void;
  updateAttendanceEntry: (updated: AttendanceEntry) => void;
  updateAttendanceLeaveNote: (recordId: string, leaveReason: string) => void;

  // Fee Challan Actions
  markFeeChallanPaid: (challanId: string) => void;
  generateBatchFeeChallans: () => { createdCount: number };

  // SaaS Subscriptions, Plans & Governance State
  subscriptionPlans: SubscriptionPlan[];
  subscriptions: SchoolSubscription[];
  subscriptionHistory: SubscriptionHistoryEntry[];
  auditLogs: AuditLogItem[];
  platformSettings: SaasPlatformSettings;
  saasSyncing: boolean;
  syncSessionContext: (role: RoleType, userId: string, userName: string, schoolId: string) => void;
  refreshPlatformBootstrap: (roleOverride?: RoleType, schoolIdOverride?: string) => Promise<void>;
  getSchoolSubscription: (schoolId: string) => SchoolSubscription | undefined;
  getSchoolPlan: (schoolId: string) => SubscriptionPlan | undefined;
  getSchoolPortalAccess: (schoolId?: string) => SchoolPortalAccessEvaluation;

  // Super Admin School & Subscription CRUD
  createSchoolSuperAdmin: (payload: Record<string, any>) => Promise<{ success: boolean; error?: string; school?: School }>;
  updateSchoolSuperAdmin: (schoolId: string, updates: Partial<School>) => Promise<{ success: boolean; error?: string }>;
  updateSchoolStatusSuperAdmin: (schoolId: string, status: SchoolStatus, reason?: string) => Promise<{ success: boolean; error?: string }>;
  deleteSchoolSuperAdmin: (schoolId: string, mode: 'soft' | 'permanent', confirmCode?: string) => Promise<{ success: boolean; error?: string }>;
  restoreSchoolSuperAdmin: (schoolId: string) => Promise<{ success: boolean; error?: string }>;
  assignOrUpdateSubscription: (schoolId: string, payload: Record<string, any>) => Promise<{ success: boolean; error?: string }>;
  extendSchoolSubscription: (schoolId: string, payload: { unit: 'days' | 'months' | 'years'; amount: number; isComplimentary?: boolean; discountPercent?: number; amountPaid?: number; notes?: string }) => Promise<{ success: boolean; error?: string }>;
  performSubscriptionAction: (schoolId: string, payload: { action: 'activate' | 'pause' | 'renew' | 'cancel' | 'policy_updated'; notes?: string; amountPaid?: number; expiredAccessPolicy?: ExpiredAccessPolicy; gracePeriodDays?: number }) => Promise<{ success: boolean; error?: string }>;
  createSubscriptionPlan: (payload: Omit<SubscriptionPlan, 'id' | 'createdAt' | 'updatedAt'>) => Promise<{ success: boolean; error?: string }>;
  updateSubscriptionPlan: (planId: string, updates: Partial<SubscriptionPlan>) => Promise<{ success: boolean; error?: string }>;
  updatePlatformSettings: (updates: Partial<SaasPlatformSettings>) => Promise<{ success: boolean; error?: string }>;

  // School Settings & Multi-Tenant Theme
  previewThemeSchoolId: string | null;
  setPreviewThemeSchoolId: (schoolId: string | null) => void;
  registerSchool: (input: {
    name: string;
    campusName: string;
    board: School['board'];
    district: string;
    principalName: string;
    contactEmail: string;
    contactPhone: string;
  }) => { success: boolean; error?: string; school?: School };
  updateSchoolSettings: (schoolId: string, updates: Partial<School>) => { success: boolean; error?: string };
  resetSchoolSettings: (schoolId: string) => void;
  updateSchoolTheme: (
    schoolId: string,
    theme: { primaryColor: string; secondaryColor: string; accentColor: string }
  ) => { success: boolean };
  resetSchoolTheme: (schoolId: string) => void;

  // Helpers & Queries
  getClassForStudent: (student: Student) => SchoolClass | undefined;
  getClassInchargeForStudent: (student: Student) => { teacher?: Teacher; inchargeName: string; inchargePhone: string };
  getAssignmentsForClass: (classId: string) => TeachingAssignment[];
  getAssignmentsForTeacher: (teacherId: string) => TeachingAssignment[];
  getStudentsForClass: (className: string, section: string) => Student[];

  // Toasts
  showToast: (toast: Omit<ToastNotification, 'id'>) => void;
  removeToast: (id: string) => void;
}

const SchoolDataContext = createContext<SchoolDataContextType | undefined>(undefined);

const STORAGE_KEY = 'schoolpro_erp_v2_storage';
const DEMO_SEED_FLAG = `${STORAGE_KEY}_demo_v1_seeded`;

function mergeWithDemoOnce<T extends { id: string }>(
  storageKey: string,
  baseRecords: T[],
  demoRecords: T[]
): T[] {
  try {
    const savedRaw = localStorage.getItem(storageKey);
    if (!savedRaw) {
      return [...baseRecords, ...demoRecords];
    }
    const saved = JSON.parse(savedRaw) as T[];
    if (localStorage.getItem(DEMO_SEED_FLAG) === '1') {
      return saved;
    }
    const existingIds = new Set(saved.map((item) => item.id));
    const missingDemos = demoRecords.filter((d) => !existingIds.has(d.id));
    return missingDemos.length > 0 ? [...saved, ...missingDemos] : saved;
  } catch {
    return [...baseRecords, ...demoRecords];
  }
}

export const SchoolDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Load from LocalStorage if exists
  const [schools, setSchools] = useState<School[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_schools`);
      if (saved) {
        const parsed = JSON.parse(saved) as School[];
        return parsed.map((sch) => {
          const fallback = mockSchools.find((m) => m.id === sch.id);
          return {
            ...fallback,
            ...sch,
            primaryColor: sch.primaryColor || fallback?.primaryColor || '#2563EB',
            secondaryColor: sch.secondaryColor || fallback?.secondaryColor || '#0F172A',
            accentColor: sch.accentColor || fallback?.accentColor || '#14B8A6',
          };
        });
      }
      return mockSchools;
    } catch {
      return mockSchools;
    }
  });

  const [activeSchoolId, setActiveSchoolId] = useState<string>(() => {
    try {
      return localStorage.getItem(`${STORAGE_KEY}_active_school_id`) || 'sch-1';
    } catch {
      return 'sch-1';
    }
  });

  const [previewThemeSchoolId, setPreviewThemeSchoolId] = useState<string | null>(null);
  const [sessionRole, setSessionRole] = useState<RoleType>('school-admin');
  const [saasSyncing, setSaasSyncing] = useState<boolean>(false);

  const [subscriptionPlans, setSubscriptionPlans] = useState<SubscriptionPlan[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_plans`);
      return saved ? JSON.parse(saved) : defaultSubscriptionPlans;
    } catch {
      return defaultSubscriptionPlans;
    }
  });

  const [subscriptions, setSubscriptions] = useState<SchoolSubscription[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_subscriptions`);
      return saved ? JSON.parse(saved) : buildDefaultSubscriptions(mockSchools);
    } catch {
      return buildDefaultSubscriptions(mockSchools);
    }
  });

  const [subscriptionHistory, setSubscriptionHistory] = useState<SubscriptionHistoryEntry[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_sub_history`);
      return saved ? JSON.parse(saved) : buildInitialSubscriptionHistory(buildDefaultSubscriptions(mockSchools));
    } catch {
      return buildInitialSubscriptionHistory(buildDefaultSubscriptions(mockSchools));
    }
  });

  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_audit_logs`);
      const list = saved ? (JSON.parse(saved) as AuditLogItem[]) : mockAuditLogs;
      const seen = new Set<string>();
      return list.filter((item) => {
        if (seen.has(item.id)) return false;
        seen.add(item.id);
        return true;
      });
    } catch {
      return mockAuditLogs;
    }
  });

  const [platformSettings, setPlatformSettings] = useState<SaasPlatformSettings>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_platform_settings`);
      return saved ? JSON.parse(saved) : defaultPlatformSettings;
    } catch {
      return defaultPlatformSettings;
    }
  });

  const [students, setStudents] = useState<Student[]>(() =>
    mergeWithDemoOnce(`${STORAGE_KEY}_students`, mockStudents, demoStudents)
  );

  const [teachers, setTeachers] = useState<Teacher[]>(() =>
    mergeWithDemoOnce(`${STORAGE_KEY}_teachers`, mockTeachers, demoTeachers)
  );

  const [classes, setClasses] = useState<SchoolClass[]>(() =>
    mergeWithDemoOnce(`${STORAGE_KEY}_classes`, mockClasses, demoClasses)
  );

  const [teachingAssignments, setTeachingAssignments] = useState<TeachingAssignment[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_assignments`);
      return saved ? JSON.parse(saved) : mockTeachingAssignments;
    } catch {
      return mockTeachingAssignments;
    }
  });

  const [attendanceRecords, setAttendanceRecords] = useState<AttendanceEntry[]>(() =>
    mergeWithDemoOnce(`${STORAGE_KEY}_attendance`, mockAttendanceRecords, demoAttendanceRecords)
  );

  useEffect(() => {
    try {
      localStorage.setItem(DEMO_SEED_FLAG, '1');
    } catch {}
  }, []);

  const [feeChallans, setFeeChallans] = useState<FeeChallan[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_fees`);
      return saved ? JSON.parse(saved) : mockFeeChallans;
    } catch {
      return mockFeeChallans;
    }
  });

  // Examinations & Study Material State
  const [examinations, setExaminations] = useState<Examination[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_examinations`);
      return saved ? JSON.parse(saved) : mockExaminations;
    } catch {
      return mockExaminations;
    }
  });

  const [studyMaterials, setStudyMaterials] = useState<StudyMaterial[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_studymaterials`);
      return saved ? JSON.parse(saved) : mockStudyMaterials;
    } catch {
      return mockStudyMaterials;
    }
  });

  const [generatedPapers, setGeneratedPapers] = useState<GeneratedQuestionPaper[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_generatedpapers`);
      return saved ? JSON.parse(saved) : mockGeneratedPapers;
    } catch {
      return mockGeneratedPapers;
    }
  });

  const [onlineExamAttempts, setOnlineExamAttempts] = useState<OnlineExamAttempt[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_onlineattempts`);
      return saved ? JSON.parse(saved) : mockOnlineExamAttempts;
    } catch {
      return mockOnlineExamAttempts;
    }
  });

  const [marksRecords, setMarksRecords] = useState<ExamMarksRecord[]>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_marksrecords`);
      return saved ? JSON.parse(saved) : mockExamMarksRecords;
    } catch {
      return mockExamMarksRecords;
    }
  });

  const [examSettings, setExamSettings] = useState<ExamSettings>(() => {
    try {
      const saved = localStorage.getItem(`${STORAGE_KEY}_examsettings`);
      return saved ? JSON.parse(saved) : mockExamSettings;
    } catch {
      return mockExamSettings;
    }
  });

  const [toasts, setToasts] = useState<ToastNotification[]>([]);

  // Persist SaaS Governance State
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_plans`, JSON.stringify(subscriptionPlans));
    } catch {}
  }, [subscriptionPlans]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_subscriptions`, JSON.stringify(subscriptions));
    } catch {}
  }, [subscriptions]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_sub_history`, JSON.stringify(subscriptionHistory));
    } catch {}
  }, [subscriptionHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_audit_logs`, JSON.stringify(auditLogs));
    } catch {}
  }, [auditLogs]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_platform_settings`, JSON.stringify(platformSettings));
    } catch {}
  }, [platformSettings]);

  const sessionRoleRef = useRef<RoleType>(sessionRole);
  sessionRoleRef.current = sessionRole;
  const activeSchoolIdRef = useRef<string>(activeSchoolId);
  activeSchoolIdRef.current = activeSchoolId;
  const lastSyncedSessionKeyRef = useRef<string>('');

  const refreshPlatformBootstrap = useCallback(async (roleOverride?: RoleType, schoolIdOverride?: string) => {
    setSaasSyncing(true);
    const effectiveRole = roleOverride || sessionRoleRef.current;
    const effectiveSchoolId = schoolIdOverride || activeSchoolIdRef.current;
    const res = await apiRequest<{
      schools: School[];
      plans: SubscriptionPlan[];
      subscriptions: SchoolSubscription[];
      subscriptionHistory: SubscriptionHistoryEntry[];
      auditLogs: AuditLogItem[];
      platformSettings: SaasPlatformSettings;
    }>('/api/bootstrap', { method: 'GET' }, { role: effectiveRole, schoolId: effectiveSchoolId });

    if (res.ok && res.data) {
      if (res.data.plans?.length) setSubscriptionPlans(res.data.plans);
      if (res.data.platformSettings) setPlatformSettings(res.data.platformSettings);
      if (effectiveRole === 'super-admin') {
        if (res.data.schools?.length) setSchools(res.data.schools);
        if (res.data.subscriptions) setSubscriptions(res.data.subscriptions);
        if (res.data.subscriptionHistory) setSubscriptionHistory(res.data.subscriptionHistory);
        if (res.data.auditLogs) {
          const seen = new Set<string>();
          setAuditLogs(
            res.data.auditLogs.filter((l) => {
              if (seen.has(l.id)) return false;
              seen.add(l.id);
              return true;
            })
          );
        }
      } else {
        // Non-super-admin receives ONLY their tenant's subscription/history/auditLogs from backend
        if (res.data.schools?.length) {
          const tenantSchool = res.data.schools[0];
          setSchools((prev) =>
            prev.some((s) => s.id === tenantSchool.id)
              ? prev.map((s) => (s.id === tenantSchool.id ? { ...s, ...tenantSchool } : s))
              : [...prev, tenantSchool]
          );
        }
        if (res.data.subscriptions?.length) {
          const tenantSub = res.data.subscriptions[0];
          setSubscriptions((prev) =>
            prev.some((s) => s.schoolId === tenantSub.schoolId)
              ? prev.map((s) => (s.schoolId === tenantSub.schoolId ? tenantSub : s))
              : [...prev, tenantSub]
          );
        }
        if (res.data.subscriptionHistory) {
          const incomingIds = new Set(res.data.subscriptionHistory.map((h) => h.id));
          setSubscriptionHistory((prev) => {
            const others = prev.filter((h) => h.schoolId !== effectiveSchoolId && !incomingIds.has(h.id));
            return [...res.data!.subscriptionHistory, ...others];
          });
        }
        if (res.data.auditLogs) {
          const incomingIds = new Set(res.data.auditLogs.map((l) => l.id));
          setAuditLogs((prev) => {
            const others = prev.filter((l) => l.schoolId !== effectiveSchoolId && !incomingIds.has(l.id));
            return [...res.data!.auditLogs, ...others];
          });
        }
      }
    }
    setSaasSyncing(false);
  }, []);

  useEffect(() => {
    void refreshPlatformBootstrap();
  }, [refreshPlatformBootstrap]);

  const syncSessionContext = useCallback(
    (role: RoleType, userId: string, userName: string, schoolId: string) => {
      const nextKey = `${role}::${userId}::${userName}::${schoolId}`;
      setApiSessionContext({ role, userId, userName, schoolId });
      if (lastSyncedSessionKeyRef.current === nextKey) {
        return;
      }
      lastSyncedSessionKeyRef.current = nextKey;
      setSessionRole(role);
      void refreshPlatformBootstrap(role, schoolId);
    },
    [refreshPlatformBootstrap]
  );

  // Sync to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_schools`, JSON.stringify(schools));
    } catch {}
  }, [schools]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_active_school_id`, activeSchoolId);
    } catch {}
  }, [activeSchoolId]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_students`, JSON.stringify(students));
    } catch {}
  }, [students]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_teachers`, JSON.stringify(teachers));
    } catch {}
  }, [teachers]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_classes`, JSON.stringify(classes));
    } catch {}
  }, [classes]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_assignments`, JSON.stringify(teachingAssignments));
    } catch {}
  }, [teachingAssignments]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_examinations`, JSON.stringify(examinations));
    } catch {}
  }, [examinations]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_studymaterials`, JSON.stringify(studyMaterials));
    } catch {}
  }, [studyMaterials]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_generatedpapers`, JSON.stringify(generatedPapers));
    } catch {}
  }, [generatedPapers]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_onlineattempts`, JSON.stringify(onlineExamAttempts));
    } catch {}
  }, [onlineExamAttempts]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_marksrecords`, JSON.stringify(marksRecords));
    } catch {}
  }, [marksRecords]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_examsettings`, JSON.stringify(examSettings));
    } catch {}
  }, [examSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_attendance`, JSON.stringify(attendanceRecords));
    } catch {}
  }, [attendanceRecords]);

  useEffect(() => {
    try {
      localStorage.setItem(`${STORAGE_KEY}_fees`, JSON.stringify(feeChallans));
    } catch {}
  }, [feeChallans]);

  const activeSchool: School =
    schools.find((s) => s.id === activeSchoolId) ||
    schools.find((s) => s.status !== 'deleted') ||
    schools[0];

  const getSchoolSubscription = (schoolId: string): SchoolSubscription | undefined => {
    const raw = subscriptions.find((s) => s.schoolId === schoolId);
    if (!raw) return undefined;
    const sch = schools.find((s) => s.id === schoolId);
    return {
      ...raw,
      status: computeEffectiveSubscriptionStatus(raw, sch?.status, platformSettings.expiryWarningDays),
    };
  };

  const getSchoolPlan = (schoolId: string): SubscriptionPlan | undefined => {
    const sch = schools.find((s) => s.id === schoolId);
    if (!sch) return undefined;
    const sub = getSchoolSubscription(schoolId);
    return getPlanLimitsForSchool(sch, sub, subscriptionPlans);
  };

  const getSchoolPortalAccess = (schoolId?: string): SchoolPortalAccessEvaluation => {
    const targetId = schoolId || activeSchool.id;
    const sch = schools.find((s) => s.id === targetId) || activeSchool;
    const sub = getSchoolSubscription(sch.id);
    return evaluateSchoolPortalAccess(sch, sub, platformSettings.expiryWarningDays);
  };

  const enforceTenantWriteAccess = (
    schoolId: string,
    operation: 'create_student' | 'update_student' | 'delete_student' | 'create_teacher' | 'update_teacher' | 'delete_teacher' | 'update_settings',
    counts?: { currentStudentsCount?: number; currentTeachersCount?: number }
  ): { allowed: boolean; error?: string } => {
    if (sessionRole === 'super-admin') return { allowed: true };
    const sch = schools.find((s) => s.id === schoolId) || activeSchool;
    const sub = getSchoolSubscription(sch.id);
    const plan = getSchoolPlan(sch.id);
    const access = evaluateSchoolPortalAccess(sch, sub, platformSettings.expiryWarningDays);

    if (access.accessMode === 'blocked') {
      return { allowed: false, error: access.alertMessage };
    }
    if (access.accessMode === 'read_only') {
      return {
        allowed: false,
        error: 'Subscription expired (Read-Only Policy): Adding or modifying records is restricted until renewal.',
      };
    }
    if (operation === 'create_student' && plan) {
      const current = counts?.currentStudentsCount ?? students.filter((s) => s.schoolId === schoolId).length;
      if (current >= plan.maxStudents) {
        return {
          allowed: false,
          error: `Plan student limit reached (${current}/${plan.maxStudents}) on ${plan.name}. Upgrade subscription to admit more students.`,
        };
      }
    }
    if (operation === 'create_teacher' && plan) {
      const current = counts?.currentTeachersCount ?? teachers.filter((t) => t.schoolId === schoolId).length;
      if (current >= plan.maxTeachers) {
        return {
          allowed: false,
          error: `Plan faculty limit reached (${current}/${plan.maxTeachers}) on ${plan.name}. Upgrade subscription to add more staff.`,
        };
      }
    }
    return { allowed: true };
  };

  // Toast Management
  const showToast = (toast: Omit<ToastNotification, 'id'>) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const newToast: ToastNotification = { ...toast, id };
    setToasts((prev) => [...prev, newToast]);

    const duration = toast.duration || 4500;
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, duration);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  // Helper Queries
  const getClassForStudent = (student: Student): SchoolClass | undefined => {
    return classes.find(
      (c) =>
        c.schoolId === student.schoolId &&
        (c.name.toLowerCase() === student.class.toLowerCase() ||
          c.gradeLevel.toLowerCase() === student.class.toLowerCase()) &&
        (c.section.toLowerCase() === student.section.toLowerCase() ||
          student.section.toLowerCase().includes(c.section.toLowerCase()))
    );
  };

  const getClassInchargeForStudent = (
    student: Student
  ): { teacher?: Teacher; inchargeName: string; inchargePhone: string } => {
    const cls = getClassForStudent(student);
    if (!cls || !cls.classInchargeId) {
      return {
        teacher: undefined,
        inchargeName: 'Class Incharge not assigned',
        inchargePhone: 'Not available',
      };
    }

    const teacher = teachers.find((t) => t.id === cls.classInchargeId);
    return {
      teacher,
      inchargeName: teacher?.name || cls.classInchargeName || 'Class Incharge not assigned',
      inchargePhone: teacher?.phone || cls.classInchargePhone || 'Not available',
    };
  };

  const getAssignmentsForClass = (classId: string): TeachingAssignment[] => {
    return teachingAssignments.filter((a) => a.classId === classId);
  };

  const getAssignmentsForTeacher = (teacherId: string): TeachingAssignment[] => {
    return teachingAssignments.filter((a) => a.teacherId === teacherId);
  };

  const getStudentsForClass = (className: string, section: string): Student[] => {
    return students.filter(
      (s) =>
        s.schoolId === activeSchoolId &&
        (s.class.toLowerCase() === className.toLowerCase() ||
          s.class.toLowerCase().includes(className.toLowerCase())) &&
        (s.section.toLowerCase() === section.toLowerCase() ||
          s.section.toLowerCase().includes(section.toLowerCase()))
    );
  };

  // --- STUDENT CRUD ---
  const addStudent = (data: Omit<Student, 'id'>) => {
    const schoolStudentCount = students.filter((s) => s.schoolId === data.schoolId).length;
    const guard = enforceTenantWriteAccess(data.schoolId, 'create_student', {
      currentStudentsCount: schoolStudentCount,
    });
    if (!guard.allowed) {
      showToast({ type: 'error', message: 'Action blocked by subscription policy', description: guard.error });
      return { success: false, error: guard.error };
    }

    // Validation
    if (!data.name?.trim()) {
      showToast({ type: 'error', message: 'Failed to save student: Student name is required.' });
      return { success: false, error: 'Student full name is required.' };
    }
    if (!data.admissionNo?.trim()) {
      showToast({ type: 'error', message: 'Failed to save: Admission number is required.' });
      return { success: false, error: 'Admission number is required.' };
    }
    // Check duplicate admission number
    const duplicate = students.some(
      (s) => s.schoolId === data.schoolId && s.admissionNo.toLowerCase() === data.admissionNo.toLowerCase()
    );
    if (duplicate) {
      showToast({
        type: 'error',
        message: 'Duplicate admission number',
        description: `Admission number "${data.admissionNo}" is already registered.`,
      });
      return { success: false, error: `Duplicate admission number ${data.admissionNo}` };
    }

    const id = `std-${Date.now()}`;
    const newStudent: Student = { ...data, id };

    // Backend enforcement verification (rolls back cleanly if server rejects)
    void apiRequest(`/api/tenants/${data.schoolId}/enforce`, {
      method: 'POST',
      body: JSON.stringify({
        operation: 'create_student',
        currentStudentsCount: schoolStudentCount,
      }),
    }).then((res) => {
      if (!res.ok && res.status === 403) {
        setStudents((prev) => prev.filter((s) => s.id !== id));
        showToast({ type: 'error', message: 'Server Policy Enforcement', description: res.error });
      }
    });

    setStudents((prev) => [newStudent, ...prev]);

    // Ensure newly admitted student appears in daily attendance register
    setAttendanceRecords((prev) => {
      if (prev.some((r) => r.studentId === id)) return prev;
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const entry: AttendanceEntry = {
        id: `att-${Date.now()}`,
        schoolId: newStudent.schoolId,
        studentId: newStudent.id,
        studentName: newStudent.name,
        rollNo: newStudent.rollNo,
        class: newStudent.class,
        section: newStudent.section,
        date: '2026-03-09',
        status: 'present',
        markedAt: nowTime,
        checkInTime: nowTime,
        recordedBy: 'Admission Auto-Sync',
        isDemo: newStudent.isDemo,
      };
      return [entry, ...prev];
    });

    // Update active school metrics
    setSchools((prev) =>
      prev.map((sch) =>
        sch.id === data.schoolId ? { ...sch, studentsCount: sch.studentsCount + 1 } : sch
      )
    );

    // Update class student count if matching class exists
    setClasses((prev) =>
      prev.map((cls) => {
        if (
          cls.schoolId === data.schoolId &&
          (cls.name === data.class || cls.gradeLevel === data.class) &&
          cls.section === data.section
        ) {
          return { ...cls, studentCount: cls.studentCount + 1 };
        }
        return cls;
      })
    );

    showToast({
      type: 'success',
      message: 'Student added successfully.',
      description: `${newStudent.name} (Roll #${newStudent.rollNo}) admitted to ${newStudent.class} - ${newStudent.section}.`,
    });

    return { success: true };
  };

  const updateStudent = (id: string, updates: Partial<Student>) => {
    const existing = students.find((s) => s.id === id);
    if (!existing) {
      showToast({ type: 'error', message: 'Failed to update: Student record not found.' });
      return { success: false, error: 'Student not found.' };
    }

    const guard = enforceTenantWriteAccess(existing.schoolId, 'update_student');
    if (!guard.allowed) {
      showToast({ type: 'error', message: 'Update blocked by subscription policy', description: guard.error });
      return { success: false, error: guard.error };
    }

    // Check duplicate admission number if changed
    if (updates.admissionNo && updates.admissionNo !== existing.admissionNo) {
      const dup = students.some(
        (s) =>
          s.id !== id &&
          s.schoolId === existing.schoolId &&
          s.admissionNo.toLowerCase() === updates.admissionNo?.toLowerCase()
      );
      if (dup) {
        showToast({
          type: 'error',
          message: 'Failed to update: Duplicate admission number',
          description: `Admission number ${updates.admissionNo} already belongs to another student.`,
        });
        return { success: false, error: 'Duplicate admission number' };
      }
    }

    setStudents((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...updates } : s))
    );

    showToast({
      type: 'success',
      message: 'Student information updated successfully.',
      description: `Updated profile details for ${updates.name || existing.name}.`,
    });

    return { success: true };
  };

  const deleteStudent = (id: string) => {
    const existing = students.find((s) => s.id === id);
    if (!existing) {
      showToast({ type: 'error', message: 'Failed to delete: Student record not found.' });
      return { success: false, error: 'Student not found.' };
    }

    const guard = enforceTenantWriteAccess(existing.schoolId, 'delete_student');
    if (!guard.allowed) {
      showToast({ type: 'error', message: 'Delete blocked by subscription policy', description: guard.error });
      return { success: false, error: guard.error };
    }

    setStudents((prev) => prev.filter((s) => s.id !== id));
    setAttendanceRecords((prev) => prev.filter((r) => r.studentId !== id));

    // Update active school count
    setSchools((prev) =>
      prev.map((sch) =>
        sch.id === existing.schoolId
          ? { ...sch, studentsCount: Math.max(0, sch.studentsCount - 1) }
          : sch
      )
    );

    // Update class count
    setClasses((prev) =>
      prev.map((cls) => {
        if (
          cls.schoolId === existing.schoolId &&
          (cls.name === existing.class || cls.gradeLevel === existing.class) &&
          cls.section === existing.section
        ) {
          return { ...cls, studentCount: Math.max(0, cls.studentCount - 1) };
        }
        return cls;
      })
    );

    showToast({
      type: 'success',
      message: 'Student deleted successfully.',
      description: `${existing.name} (Roll #${existing.rollNo}) has been removed from records.`,
    });

    return { success: true };
  };

  // --- FACULTY CRUD ---
  const addTeacher = (data: Omit<Teacher, 'id'>) => {
    const schoolTeacherCount = teachers.filter((t) => t.schoolId === data.schoolId).length;
    const guard = enforceTenantWriteAccess(data.schoolId, 'create_teacher', {
      currentTeachersCount: schoolTeacherCount,
    });
    if (!guard.allowed) {
      showToast({ type: 'error', message: 'Action blocked by subscription policy', description: guard.error });
      return { success: false, error: guard.error };
    }

    if (!data.name?.trim()) {
      showToast({ type: 'error', message: 'Failed to save: Teacher full name is required.' });
      return { success: false, error: 'Teacher full name is required.' };
    }
    if (!data.email?.trim()) {
      showToast({ type: 'error', message: 'Failed to save: Official email is required.' });
      return { success: false, error: 'Email is required.' };
    }

    const id = `tch-${Date.now()}`;
    const newTeacher: Teacher = { ...data, id };

    void apiRequest(`/api/tenants/${data.schoolId}/enforce`, {
      method: 'POST',
      body: JSON.stringify({
        operation: 'create_teacher',
        currentTeachersCount: schoolTeacherCount,
      }),
    }).then((res) => {
      if (!res.ok && res.status === 403) {
        setTeachers((prev) => prev.filter((t) => t.id !== id));
        showToast({ type: 'error', message: 'Server Policy Enforcement', description: res.error });
      }
    });

    setTeachers((prev) => [newTeacher, ...prev]);

    // Update school metrics
    setSchools((prev) =>
      prev.map((sch) =>
        sch.id === data.schoolId ? { ...sch, teachersCount: sch.teachersCount + 1 } : sch
      )
    );

    showToast({
      type: 'success',
      message: 'Teacher added successfully.',
      description: `${newTeacher.name} registered to faculty directory.`,
    });

    return { success: true };
  };

  const updateTeacher = (id: string, updates: Partial<Teacher>) => {
    const existing = teachers.find((t) => t.id === id);
    if (!existing) {
      showToast({ type: 'error', message: 'Failed to update: Teacher not found.' });
      return { success: false, error: 'Teacher not found.' };
    }

    setTeachers((prev) =>
      prev.map((t) => (t.id === id ? { ...t, ...updates } : t))
    );

    // If teacher name or phone changed, update classes where this teacher is Incharge
    if (updates.name || updates.phone) {
      setClasses((prev) =>
        prev.map((cls) => {
          if (cls.classInchargeId === id) {
            return {
              ...cls,
              classInchargeName: updates.name || cls.classInchargeName,
              classInchargePhone: updates.phone || cls.classInchargePhone,
            };
          }
          return cls;
        })
      );

      // Update teaching assignments teacher details
      setTeachingAssignments((prev) =>
        prev.map((asg) => {
          if (asg.teacherId === id) {
            return {
              ...asg,
              teacherName: updates.name || asg.teacherName,
              teacherPhone: updates.phone || asg.teacherPhone,
            };
          }
          return asg;
        })
      );
    }

    showToast({
      type: 'success',
      message: 'Teacher information updated successfully.',
      description: `Faculty record for ${updates.name || existing.name} updated.`,
    });

    return { success: true };
  };

  const deleteTeacher = (id: string) => {
    const existing = teachers.find((t) => t.id === id);
    if (!existing) {
      showToast({ type: 'error', message: 'Failed to delete: Teacher not found.' });
      return { success: false, error: 'Teacher not found.' };
    }

    setTeachers((prev) => prev.filter((t) => t.id !== id));

    // Clear Incharge from classes if they were incharge
    setClasses((prev) =>
      prev.map((cls) => {
        if (cls.classInchargeId === id) {
          return {
            ...cls,
            classInchargeId: '',
            classInchargeName: 'Class Incharge not assigned',
            classInchargePhone: 'Not available',
          };
        }
        return cls;
      })
    );

    // Remove teaching assignments
    setTeachingAssignments((prev) => prev.filter((asg) => asg.teacherId !== id));

    setSchools((prev) =>
      prev.map((sch) =>
        sch.id === existing.schoolId
          ? { ...sch, teachersCount: Math.max(0, sch.teachersCount - 1) }
          : sch
      )
    );

    showToast({
      type: 'success',
      message: 'Teacher deleted successfully.',
      description: `${existing.name} removed from faculty rosters.`,
    });

    return { success: true };
  };

  // --- CLASS CRUD ---
  const addClass = (data: Omit<SchoolClass, 'id'>) => {
    if (!data.name?.trim()) {
      showToast({ type: 'error', message: 'Failed to save: Class name is required.' });
      return { success: false, error: 'Class name is required.' };
    }
    if (!data.section?.trim()) {
      showToast({ type: 'error', message: 'Failed to save: Section is required.' });
      return { success: false, error: 'Section is required.' };
    }

    // Check duplicate class name + section in same school
    const dup = classes.some(
      (c) =>
        c.schoolId === data.schoolId &&
        c.name.toLowerCase() === data.name.toLowerCase() &&
        c.section.toLowerCase() === data.section.toLowerCase()
    );
    if (dup) {
      showToast({
        type: 'error',
        message: 'Duplicate class and section',
        description: `${data.name} (${data.section}) already exists in this school.`,
      });
      return { success: false, error: 'Duplicate class & section' };
    }

    // Resolve incharge details if teacher selected
    let inchargeName = data.classInchargeName || 'Class Incharge not assigned';
    let inchargePhone = data.classInchargePhone || 'Not available';
    if (data.classInchargeId) {
      const inchargeTeacher = teachers.find((t) => t.id === data.classInchargeId);
      if (inchargeTeacher) {
        inchargeName = inchargeTeacher.name;
        inchargePhone = inchargeTeacher.phone;
      }
    }

    const id = `cls-${Date.now()}`;
    const newClass: SchoolClass = {
      ...data,
      id,
      classInchargeName: inchargeName,
      classInchargePhone: inchargePhone,
      studentCount: data.studentCount || 0,
    };

    setClasses((prev) => [...prev, newClass]);

    setSchools((prev) =>
      prev.map((sch) =>
        sch.id === data.schoolId ? { ...sch, classesCount: sch.classesCount + 1 } : sch
      )
    );

    showToast({
      type: 'success',
      message: 'Class created successfully.',
      description: `${newClass.name} - ${newClass.section} added with Incharge ${newClass.classInchargeName}.`,
    });

    return { success: true };
  };

  const updateClass = (id: string, updates: Partial<SchoolClass>) => {
    const existing = classes.find((c) => c.id === id);
    if (!existing) {
      showToast({ type: 'error', message: 'Failed to update: Class not found.' });
      return { success: false, error: 'Class not found.' };
    }

    // Resolve incharge details if changed
    let inchargeName = updates.classInchargeName ?? existing.classInchargeName;
    let inchargePhone = updates.classInchargePhone ?? existing.classInchargePhone;
    if (updates.classInchargeId && updates.classInchargeId !== existing.classInchargeId) {
      const inchargeTeacher = teachers.find((t) => t.id === updates.classInchargeId);
      if (inchargeTeacher) {
        inchargeName = inchargeTeacher.name;
        inchargePhone = inchargeTeacher.phone;
      }
    }

    setClasses((prev) =>
      prev.map((c) =>
        c.id === id
          ? {
              ...c,
              ...updates,
              classInchargeName: inchargeName,
              classInchargePhone: inchargePhone,
            }
          : c
      )
    );

    showToast({
      type: 'success',
      message: 'Class updated successfully.',
      description: `Roster and assignments updated for ${updates.name || existing.name}.`,
    });

    return { success: true };
  };

  const deleteClass = (id: string) => {
    const existing = classes.find((c) => c.id === id);
    if (!existing) {
      showToast({ type: 'error', message: 'Failed to delete: Class not found.' });
      return { success: false, error: 'Class not found.' };
    }

    setClasses((prev) => prev.filter((c) => c.id !== id));
    setTeachingAssignments((prev) => prev.filter((asg) => asg.classId !== id));

    setSchools((prev) =>
      prev.map((sch) =>
        sch.id === existing.schoolId
          ? { ...sch, classesCount: Math.max(0, sch.classesCount - 1) }
          : sch
      )
    );

    showToast({
      type: 'success',
      message: 'Class deleted successfully.',
      description: `${existing.name} (${existing.section}) and associated teaching assignments removed.`,
    });

    return { success: true };
  };

  // --- TEACHING ASSIGNMENTS CRUD ---
  const addTeachingAssignment = (data: Omit<TeachingAssignment, 'id'>) => {
    // Check if this subject in this class is already assigned to this teacher
    const dup = teachingAssignments.some(
      (a) =>
        a.classId === data.classId &&
        a.subjectName.toLowerCase() === data.subjectName.toLowerCase() &&
        a.teacherId === data.teacherId
    );
    if (dup) {
      showToast({
        type: 'warning',
        message: 'Assignment already exists',
        description: `${data.teacherName} is already assigned to ${data.subjectName} in this class.`,
      });
      return { success: false, error: 'Assignment already exists' };
    }

    const id = `asg-${Date.now()}`;
    const newAsg: TeachingAssignment = { ...data, id };

    setTeachingAssignments((prev) => [...prev, newAsg]);

    // Ensure teacher assignedClasses list includes this class
    setTeachers((prev) =>
      prev.map((t) => {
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
      type: 'success',
      message: 'Teaching assignment saved successfully.',
      description: `${data.teacherName} assigned to teach ${data.subjectName} (${data.className} ${data.section}).`,
    });

    return { success: true };
  };

  const removeTeachingAssignment = (id: string) => {
    const existing = teachingAssignments.find((a) => a.id === id);
    if (!existing) {
      showToast({ type: 'error', message: 'Assignment not found.' });
      return { success: false, error: 'Assignment not found' };
    }

    setTeachingAssignments((prev) => prev.filter((a) => a.id !== id));

    showToast({
      type: 'success',
      message: 'Teaching assignment removed successfully.',
      description: `Removed ${existing.teacherName} from ${existing.subjectName} (${existing.className}).`,
    });

    return { success: true };
  };

  // --- SUPER ADMIN CRUD & SUBSCRIPTION ACTIONS (SERVER-AUTHORITATIVE) ---
  const createSchoolSuperAdmin = async (payload: Record<string, any>) => {
    const res = await apiRequest<{
      school: School;
      subscription: SchoolSubscription;
      historyEntry: SubscriptionHistoryEntry;
      auditLog: AuditLogItem;
    }>('/api/super-admin/schools', {
      method: 'POST',
      body: JSON.stringify(payload),
    });

    if (!res.ok || !res.data) {
      showToast({ type: 'error', message: 'Could not create school', description: res.error });
      return { success: false, error: res.error };
    }

    setSchools((prev) => [res.data!.school, ...prev]);
    setSubscriptions((prev) => [res.data!.subscription, ...prev.filter((s) => s.schoolId !== res.data!.school.id)]);
    if (res.data.historyEntry) setSubscriptionHistory((prev) => [res.data!.historyEntry, ...prev]);
    if (res.data.auditLog) setAuditLogs((prev) => [res.data!.auditLog, ...prev]);

    showToast({
      type: 'success',
      message: `School "${res.data.school.name}" created`,
      description: `Provisioned isolated tenant ${res.data.school.code} on ${res.data.subscription.planName}.`,
    });
    return { success: true, school: res.data.school };
  };

  const updateSchoolSuperAdmin = async (schoolId: string, updates: Partial<School>) => {
    const res = await apiRequest<{ school: School; auditLog: AuditLogItem }>(
      `/api/super-admin/schools/${schoolId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(updates),
      }
    );
    if (!res.ok || !res.data) {
      showToast({ type: 'error', message: 'Failed to update school', description: res.error });
      return { success: false, error: res.error };
    }
    setSchools((prev) => prev.map((s) => (s.id === schoolId ? res.data!.school : s)));
    if (res.data.auditLog) setAuditLogs((prev) => [res.data!.auditLog, ...prev]);
    showToast({
      type: 'success',
      message: 'School details updated',
      description: `Saved changes for ${res.data.school.name}.`,
    });
    return { success: true };
  };

  const updateSchoolStatusSuperAdmin = async (schoolId: string, status: SchoolStatus, reason?: string) => {
    const res = await apiRequest<{
      school: School;
      subscription: SchoolSubscription;
      historyEntry: SubscriptionHistoryEntry;
      auditLog: AuditLogItem;
    }>(`/api/super-admin/schools/${schoolId}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status, reason }),
    });
    if (!res.ok || !res.data) {
      showToast({ type: 'error', message: 'Status update failed', description: res.error });
      return { success: false, error: res.error };
    }
    setSchools((prev) => prev.map((s) => (s.id === schoolId ? res.data!.school : s)));
    setSubscriptions((prev) => prev.map((sub) => (sub.schoolId === schoolId ? res.data!.subscription : sub)));
    if (res.data.historyEntry) setSubscriptionHistory((prev) => [res.data!.historyEntry, ...prev]);
    if (res.data.auditLog) setAuditLogs((prev) => [res.data!.auditLog, ...prev]);

    showToast({
      type: status === 'suspended' ? 'warning' : 'success',
      message: `School ${status === 'active' ? 'activated' : status}`,
      description: `${res.data.school.name} status is now ${status}.`,
    });
    return { success: true };
  };

  const deleteSchoolSuperAdmin = async (
    schoolId: string,
    mode: 'soft' | 'permanent',
    confirmCode?: string
  ) => {
    const res = await apiRequest<{
      mode: string;
      school?: School;
      deletedSchoolId?: string;
      auditLog: AuditLogItem;
    }>(`/api/super-admin/schools/${schoolId}?mode=${mode}`, {
      method: 'DELETE',
      body: JSON.stringify({ mode, confirmCode }),
    });

    if (!res.ok || !res.data) {
      showToast({ type: 'error', message: 'Deletion failed', description: res.error });
      return { success: false, error: res.error };
    }

    if (mode === 'permanent') {
      setSchools((prev) => prev.filter((s) => s.id !== schoolId));
      setSubscriptions((prev) => prev.filter((s) => s.schoolId !== schoolId));
      if (activeSchoolId === schoolId) {
        const nextSchool = schools.find((s) => s.id !== schoolId && s.status !== 'deleted');
        if (nextSchool) setActiveSchoolId(nextSchool.id);
      }
      showToast({
        type: 'warning',
        message: 'School permanently deleted',
        description: 'Institution removed permanently from platform.',
      });
    } else if (res.data.school) {
      setSchools((prev) => prev.map((s) => (s.id === schoolId ? res.data!.school! : s)));
      showToast({
        type: 'info',
        message: 'School moved to Trash (Soft Deleted)',
        description: 'All tenant records are safely preserved and can be restored anytime.',
      });
    }
    if (res.data.auditLog) setAuditLogs((prev) => [res.data!.auditLog, ...prev]);
    return { success: true };
  };

  const restoreSchoolSuperAdmin = async (schoolId: string) => {
    const res = await apiRequest<{
      school: School;
      subscription: SchoolSubscription;
      auditLog: AuditLogItem;
    }>(`/api/super-admin/schools/${schoolId}/restore`, {
      method: 'POST',
    });
    if (!res.ok || !res.data) {
      showToast({ type: 'error', message: 'Restore failed', description: res.error });
      return { success: false, error: res.error };
    }
    setSchools((prev) => prev.map((s) => (s.id === schoolId ? res.data!.school : s)));
    setSubscriptions((prev) =>
      prev.some((s) => s.schoolId === schoolId)
        ? prev.map((s) => (s.schoolId === schoolId ? res.data!.subscription : s))
        : [...prev, res.data!.subscription]
    );
    if (res.data.auditLog) setAuditLogs((prev) => [res.data!.auditLog, ...prev]);
    showToast({
      type: 'success',
      message: 'School restored successfully',
      description: `${res.data.school.name} is active again with all data intact.`,
    });
    return { success: true };
  };

  const assignOrUpdateSubscription = async (schoolId: string, payload: Record<string, any>) => {
    const res = await apiRequest<{
      school: School;
      subscription: SchoolSubscription;
      historyEntry: SubscriptionHistoryEntry;
      auditLog: AuditLogItem;
    }>(`/api/super-admin/schools/${schoolId}/subscription`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!res.ok || !res.data) {
      showToast({ type: 'error', message: 'Subscription update failed', description: res.error });
      return { success: false, error: res.error };
    }
    setSchools((prev) => prev.map((s) => (s.id === schoolId ? res.data!.school : s)));
    setSubscriptions((prev) =>
      prev.some((s) => s.schoolId === schoolId)
        ? prev.map((s) => (s.schoolId === schoolId ? res.data!.subscription : s))
        : [...prev, res.data!.subscription]
    );
    if (res.data.historyEntry) setSubscriptionHistory((prev) => [res.data!.historyEntry, ...prev]);
    if (res.data.auditLog) setAuditLogs((prev) => [res.data!.auditLog, ...prev]);
    showToast({
      type: 'success',
      message: 'Subscription updated',
      description: `${res.data.school.name} assigned to ${res.data.subscription.planName} (Expires ${res.data.subscription.expiryDate}).`,
    });
    return { success: true };
  };

  const extendSchoolSubscription = async (
    schoolId: string,
    payload: {
      unit: 'days' | 'months' | 'years';
      amount: number;
      isComplimentary?: boolean;
      discountPercent?: number;
      amountPaid?: number;
      notes?: string;
    }
  ) => {
    const res = await apiRequest<{
      school: School;
      subscription: SchoolSubscription;
      historyEntry: SubscriptionHistoryEntry;
      auditLog: AuditLogItem;
    }>(`/api/super-admin/schools/${schoolId}/subscription/extend`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    if (!res.ok || !res.data) {
      showToast({ type: 'error', message: 'Extension failed', description: res.error });
      return { success: false, error: res.error };
    }
    setSchools((prev) => prev.map((s) => (s.id === schoolId ? res.data!.school : s)));
    setSubscriptions((prev) => prev.map((s) => (s.schoolId === schoolId ? res.data!.subscription : s)));
    if (res.data.historyEntry) setSubscriptionHistory((prev) => [res.data!.historyEntry, ...prev]);
    if (res.data.auditLog) setAuditLogs((prev) => [res.data!.auditLog, ...prev]);
    showToast({
      type: 'success',
      message: 'Subscription extended',
      description: `New expiry date for ${res.data.school.name}: ${res.data.subscription.expiryDate}.`,
    });
    return { success: true };
  };

  const performSubscriptionAction = async (
    schoolId: string,
    payload: {
      action: 'activate' | 'pause' | 'renew' | 'cancel' | 'policy_updated';
      notes?: string;
      amountPaid?: number;
      expiredAccessPolicy?: ExpiredAccessPolicy;
      gracePeriodDays?: number;
    }
  ) => {
    const res = await apiRequest<{
      school: School;
      subscription: SchoolSubscription;
      historyEntry: SubscriptionHistoryEntry;
      auditLog: AuditLogItem;
    }>(`/api/super-admin/schools/${schoolId}/subscription/action`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    if (!res.ok || !res.data) {
      showToast({ type: 'error', message: 'Action failed', description: res.error });
      return { success: false, error: res.error };
    }
    setSchools((prev) => prev.map((s) => (s.id === schoolId ? res.data!.school : s)));
    setSubscriptions((prev) => prev.map((s) => (s.schoolId === schoolId ? res.data!.subscription : s)));
    if (res.data.historyEntry) setSubscriptionHistory((prev) => [res.data!.historyEntry, ...prev]);
    if (res.data.auditLog) setAuditLogs((prev) => [res.data!.auditLog, ...prev]);
    showToast({
      type: 'success',
      message: `Subscription ${payload.action.replace('_', ' ')} completed`,
      description: `Updated subscription state for ${res.data.school.name}.`,
    });
    return { success: true };
  };

  const createSubscriptionPlan = async (
    payload: Omit<SubscriptionPlan, 'id' | 'createdAt' | 'updatedAt'>
  ) => {
    const res = await apiRequest<{ plan: SubscriptionPlan; auditLog: AuditLogItem }>(
      '/api/super-admin/plans',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
    if (!res.ok || !res.data) {
      showToast({ type: 'error', message: 'Failed to create plan', description: res.error });
      return { success: false, error: res.error };
    }
    setSubscriptionPlans((prev) => [...prev, res.data!.plan]);
    if (res.data.auditLog) setAuditLogs((prev) => [res.data!.auditLog, ...prev]);
    showToast({
      type: 'success',
      message: `Plan "${res.data.plan.name}" created`,
      description: `Max ${res.data.plan.maxStudents} students · ${res.data.plan.maxTeachers} teachers.`,
    });
    return { success: true };
  };

  const updateSubscriptionPlan = async (planId: string, updates: Partial<SubscriptionPlan>) => {
    const res = await apiRequest<{ plan: SubscriptionPlan; auditLog: AuditLogItem }>(
      `/api/super-admin/plans/${planId}`,
      {
        method: 'PATCH',
        body: JSON.stringify(updates),
      }
    );
    if (!res.ok || !res.data) {
      showToast({ type: 'error', message: 'Failed to update plan', description: res.error });
      return { success: false, error: res.error };
    }
    const updated = res.data.plan;
    setSubscriptionPlans((prev) => prev.map((p) => (p.id === planId ? updated : p)));
    setSubscriptions((prev) =>
      prev.map((sub) => (sub.planId === planId ? { ...sub, planName: updated.name } : sub))
    );
    if (res.data.auditLog) setAuditLogs((prev) => [res.data!.auditLog, ...prev]);
    showToast({
      type: 'success',
      message: `Plan "${updated.name}" updated`,
      description: 'Backend quotas and enabled modules updated for all linked schools.',
    });
    return { success: true };
  };

  const updatePlatformSettings = async (updates: Partial<SaasPlatformSettings>) => {
    const res = await apiRequest<{ platformSettings: SaasPlatformSettings; auditLog: AuditLogItem }>(
      '/api/super-admin/settings',
      {
        method: 'PATCH',
        body: JSON.stringify(updates),
      }
    );
    if (!res.ok || !res.data) {
      showToast({ type: 'error', message: 'Settings update failed', description: res.error });
      return { success: false, error: res.error };
    }
    setPlatformSettings(res.data.platformSettings);
    if (res.data.auditLog) setAuditLogs((prev) => [res.data!.auditLog, ...prev]);
    showToast({
      type: 'success',
      message: 'SaaS platform policies saved',
      description: 'Default expiry and trial policies updated across the platform.',
    });
    return { success: true };
  };

  // --- SCHOOL REGISTRATION (MULTI-TENANT SIGNUP) ---
  const registerSchool = (input: {
    name: string;
    campusName: string;
    board: School['board'];
    district: string;
    principalName: string;
    contactEmail: string;
    contactPhone: string;
  }) => {
    const cleanEmail = input.contactEmail.trim().toLowerCase();
    const existingEmail = schools.some(
      (s) => s.status !== 'deleted' && s.contactEmail.toLowerCase() === cleanEmail
    );
    if (existingEmail) {
      return {
        success: false,
        error: `An institution is already registered with "${input.contactEmail}". Please sign in instead.`,
      };
    }

    const codePrefix = input.name
      .replace(/[^a-zA-Z\s]/g, '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 3)
      .map((w) => w[0]?.toUpperCase() || 'S')
      .join('');

    const newSchool: School = {
      id: `sch-${Date.now()}`,
      name: input.name.trim(),
      code: `${codePrefix || 'SCH'}-${Math.floor(100 + Math.random() * 900)}`,
      board: input.board,
      district: input.district.trim() || 'Islamabad',
      campusName: input.campusName.trim() || 'Main Campus',
      contactEmail: cleanEmail,
      contactPhone: input.contactPhone.trim(),
      logoUrl: '/logo/schoolpro-logo.svg',
      studentsCount: 0,
      teachersCount: 1,
      classesCount: 0,
      branchesCount: 1,
      storageUsedMb: 5,
      papersGenerated: 0,
      status: 'active',
      subscriptionPlan: 'Pilot',
      joinedDate: new Date().toISOString().split('T')[0],
      principalName: input.principalName.trim(),
      adminName: input.principalName.trim(),
      adminEmail: cleanEmail,
      address: `${input.campusName.trim()}, ${input.district.trim()}`,
      slogan: 'Academic Excellence Powered by Al Miftah Academy',
      primaryColor: '#2563EB',
      secondaryColor: '#0F172A',
      accentColor: '#14B8A6',
      academicSession: '2026–2027',
    };

    // Sync with backend signup endpoint as well
    void apiRequest<{ school: School; subscription: SchoolSubscription }>(
      '/api/public/register-school',
      {
        method: 'POST',
        body: JSON.stringify(input),
      }
    ).then((res) => {
      if (res.ok && res.data?.subscription) {
        setSubscriptions((prev) => [
          res.data!.subscription,
          ...prev.filter((s) => s.schoolId !== res.data!.school.id),
        ]);
      }
    });

    setSchools((prev) => [...prev, newSchool]);
    setActiveSchoolId(newSchool.id);

    return { success: true, school: newSchool };
  };

  // --- SCHOOL SETTINGS ---
  const updateSchoolSettings = (schoolId: string, updates: Partial<School>) => {
    const guard = enforceTenantWriteAccess(schoolId, 'update_settings');
    if (!guard.allowed) {
      showToast({ type: 'error', message: 'Settings locked by subscription policy', description: guard.error });
      return { success: false, error: guard.error };
    }

    setSchools((prev) =>
      prev.map((sch) => (sch.id === schoolId ? { ...sch, ...updates } : sch))
    );

    void apiRequest(`/api/tenants/${schoolId}/settings`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });

    showToast({
      type: 'success',
      message: 'School settings saved successfully.',
      description: 'Dynamic school branding, academic parameters, and communication links updated.',
    });

    return { success: true };
  };

  const resetSchoolSettings = (schoolId: string) => {
    const original = mockSchools.find((s) => s.id === schoolId);
    if (original) {
      setSchools((prev) =>
        prev.map((sch) => (sch.id === schoolId ? { ...original } : sch))
      );
      showToast({
        type: 'info',
        message: 'School settings reset to defaults.',
        description: 'Original institution parameters restored.',
      });
    }
  };

  const updateSchoolTheme = (
    schoolId: string,
    theme: { primaryColor: string; secondaryColor: string; accentColor: string }
  ) => {
    const targetSchool = schools.find((s) => s.id === schoolId);
    setSchools((prev) =>
      prev.map((sch) =>
        sch.id === schoolId
          ? {
              ...sch,
              primaryColor: theme.primaryColor,
              secondaryColor: theme.secondaryColor,
              accentColor: theme.accentColor,
            }
          : sch
      )
    );

    showToast({
      type: 'success',
      message: 'School theme saved and applied successfully.',
      description: `${targetSchool?.name || 'School'} theme (${theme.primaryColor} · ${theme.secondaryColor} · ${theme.accentColor}) is now active and isolated to this tenant.`,
    });

    return { success: true };
  };

  const resetSchoolTheme = (schoolId: string) => {
    const original = mockSchools.find((s) => s.id === schoolId);
    const defaultColors = {
      primaryColor: original?.primaryColor || '#2563EB',
      secondaryColor: original?.secondaryColor || '#0F172A',
      accentColor: original?.accentColor || '#14B8A6',
    };

    setSchools((prev) =>
      prev.map((sch) => (sch.id === schoolId ? { ...sch, ...defaultColors } : sch))
    );

    showToast({
      type: 'info',
      message: 'School theme reset to default palette.',
      description: `Restored ${original?.name || 'default'} theme colors.`,
    });
  };

  // --- EXAMINATION MANAGEMENT CRUD ---
  const addExamination = (data: Omit<Examination, 'id' | 'createdAt'>) => {
    const id = `exam-${Date.now()}`;
    const newExam: Examination = {
      ...data,
      id,
      createdAt: new Date().toISOString().split('T')[0],
    };

    setExaminations((prev) => [newExam, ...prev]);

    showToast({
      type: 'success',
      message: 'Examination created successfully.',
      description: `${newExam.name} scheduled with ${newExam.schedules.length} class subject examinations.`,
    });

    return { success: true, exam: newExam };
  };

  const updateExamination = (id: string, updates: Partial<Examination>) => {
    setExaminations((prev) =>
      prev.map((exam) => (exam.id === id ? { ...exam, ...updates } : exam))
    );

    showToast({
      type: 'success',
      message: 'Examination updated successfully.',
      description: 'Schedule dates, subject configurations, and room rosters updated.',
    });

    return { success: true };
  };

  const deleteExamination = (id: string) => {
    const exam = examinations.find((e) => e.id === id);
    setExaminations((prev) => prev.filter((e) => e.id !== id));

    showToast({
      type: 'success',
      message: 'Examination deleted successfully.',
      description: exam ? `${exam.name} and its scheduled time slots removed.` : undefined,
    });

    return { success: true };
  };

  // --- STUDY MATERIAL CRUD ---
  const addStudyMaterial = (data: Omit<StudyMaterial, 'id' | 'uploadDate'>) => {
    const id = `mat-${Date.now()}`;
    const newMaterial: StudyMaterial = {
      ...data,
      id,
      uploadDate: new Date().toISOString().split('T')[0],
      processingStatus: 'Completed',
      chapterExtractionStatus: 'Completed',
    };

    setStudyMaterials((prev) => [newMaterial, ...prev]);

    showToast({
      type: 'success',
      message: 'Textbook & study material uploaded successfully.',
      description: `${newMaterial.bookTitle} ingested and mapped to ${newMaterial.className} ${newMaterial.subjectName}.`,
    });

    return { success: true };
  };

  const updateStudyMaterial = (id: string, updates: Partial<StudyMaterial>) => {
    setStudyMaterials((prev) =>
      prev.map((mat) => (mat.id === id ? { ...mat, ...updates } : mat))
    );

    showToast({
      type: 'success',
      message: 'Study material updated successfully.',
      description: 'Chapter metadata, learning outcomes, and sequence saved.',
    });

    return { success: true };
  };

  const deleteStudyMaterial = (id: string) => {
    const mat = studyMaterials.find((m) => m.id === id);
    setStudyMaterials((prev) => prev.filter((m) => m.id !== id));

    showToast({
      type: 'success',
      message: 'Study material deleted successfully.',
      description: mat ? `${mat.bookTitle} removed from subject curriculum library.` : undefined,
    });

    return { success: true };
  };

  // --- QUESTION PAPERS ---
  const saveGeneratedPaper = (paper: GeneratedQuestionPaper) => {
    setGeneratedPapers((prev) => {
      const exists = prev.some((p) => p.id === paper.id);
      if (exists) {
        return prev.map((p) => (p.id === paper.id ? paper : p));
      }
      return [paper, ...prev];
    });

    // Update associated schedule item status if applicable
    if (paper.examinationId) {
      setExaminations((prev) =>
        prev.map((ex) => {
          if (ex.id === paper.examinationId) {
            return {
              ...ex,
              schedules: ex.schedules.map((sch) => {
                if (sch.className === paper.className && sch.subjectName.toLowerCase() === paper.subjectName.toLowerCase()) {
                  return { ...sch, paperId: paper.id, paperStatus: paper.status };
                }
                return sch;
              }),
            };
          }
          return ex;
        })
      );
    }

    showToast({
      type: 'success',
      message: 'Question paper saved successfully.',
      description: `Draft for ${paper.paperTitle} (${paper.totalMarks} Marks) saved in question repository.`,
    });

    return { success: true };
  };

  const approveGeneratedPaper = (id: string, approvedBy: string) => {
    const approvedAt = new Date().toISOString().replace('T', ' ').substring(0, 16);
    let targetPaper: GeneratedQuestionPaper | undefined;

    setGeneratedPapers((prev) =>
      prev.map((p) => {
        if (p.id === id) {
          targetPaper = { ...p, status: 'Approved', approvedBy, approvedAt };
          return targetPaper;
        }
        return p;
      })
    );

    if (targetPaper?.examinationId) {
      setExaminations((prev) =>
        prev.map((ex) => {
          if (ex.id === targetPaper?.examinationId) {
            return {
              ...ex,
              schedules: ex.schedules.map((sch) => {
                if (sch.paperId === id || (sch.className === targetPaper?.className && sch.subjectName === targetPaper?.subjectName)) {
                  return { ...sch, paperId: id, paperStatus: 'Approved' };
                }
                return sch;
              }),
            };
          }
          return ex;
        })
      );
    }

    showToast({
      type: 'success',
      message: 'Question paper approved successfully.',
      description: 'Paper verified by authorized faculty. Ready for PDF download and printing.',
    });

    return { success: true };
  };

  const publishGeneratedPaper = (id: string) => {
    let targetPaper: GeneratedQuestionPaper | undefined;

    setGeneratedPapers((prev) =>
      prev.map((p) => {
        if (p.id === id) {
          targetPaper = { ...p, status: 'Published' };
          return targetPaper;
        }
        return p;
      })
    );

    if (targetPaper?.examinationId) {
      setExaminations((prev) =>
        prev.map((ex) => {
          if (ex.id === targetPaper?.examinationId) {
            return {
              ...ex,
              schedules: ex.schedules.map((sch) => {
                if (sch.paperId === id || (sch.className === targetPaper?.className && sch.subjectName === targetPaper?.subjectName)) {
                  return { ...sch, paperId: id, paperStatus: 'Published' };
                }
                return sch;
              }),
            };
          }
          return ex;
        })
      );
    }

    showToast({
      type: 'success',
      message: 'Question paper published for examination.',
      description: 'Paper unlocked for offline print distribution and student portal online attempts.',
    });

    return { success: true };
  };

  const deleteGeneratedPaper = (id: string) => {
    const paper = generatedPapers.find((p) => p.id === id);
    setGeneratedPapers((prev) => prev.filter((p) => p.id !== id));

    if (paper?.examinationId) {
      setExaminations((prev) =>
        prev.map((ex) => {
          if (ex.id === paper.examinationId) {
            return {
              ...ex,
              schedules: ex.schedules.map((sch) => {
                if (sch.paperId === id) {
                  return { ...sch, paperId: undefined, paperStatus: 'Not Generated' };
                }
                return sch;
              }),
            };
          }
          return ex;
        })
      );
    }

    showToast({
      type: 'success',
      message: 'Question paper deleted successfully.',
      description: paper ? `${paper.paperTitle} removed.` : undefined,
    });

    return { success: true };
  };

  // --- ONLINE EXAM ATTEMPTS ---
  const submitOnlineExamAttempt = (attempt: Omit<OnlineExamAttempt, 'id'>) => {
    const id = `att-${Date.now()}`;
    const newAttempt: OnlineExamAttempt = {
      ...attempt,
      id,
      status: 'Submitted',
      submittedAt: new Date().toISOString().replace('T', ' ').substring(0, 16),
    };

    setOnlineExamAttempts((prev) => [newAttempt, ...prev.filter((a) => a.studentId !== attempt.studentId || a.paperId !== attempt.paperId)]);

    showToast({
      type: 'success',
      message: 'Online examination submitted successfully.',
      description: `Candidate answers recorded and auto-evaluated. Score: ${newAttempt.totalScore}/${newAttempt.totalMarks}.`,
    });

    return { success: true, score: newAttempt.totalScore };
  };

  // --- MARKS ENTRY ---
  const saveExamMarksRecord = (record: Omit<ExamMarksRecord, 'id' | 'updatedAt'>) => {
    const id = `mrk-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const newRecord: ExamMarksRecord = {
      ...record,
      id,
      updatedAt: new Date().toISOString().split('T')[0],
    };

    setMarksRecords((prev) => [
      newRecord,
      ...prev.filter(
        (m) =>
          !(
            m.examinationId === record.examinationId &&
            m.studentId === record.studentId &&
            m.subjectName.toLowerCase() === record.subjectName.toLowerCase()
          )
      ),
    ]);

    // Update student's exam history
    setStudents((prev) =>
      prev.map((std) => {
        if (std.id === record.studentId) {
          const existingHistory = std.examHistory || [];
          const updatedSubjectResult = {
            subject: record.subjectName,
            totalMarks: record.totalMarks,
            obtainedMarks: record.isAbsent ? 0 : record.obtainedMarks,
            grade: record.grade,
            remarks: record.remarks,
          };
          return {
            ...std,
            academicStanding: record.grade,
            examHistory: [
              {
                id: `ex-res-${Date.now()}`,
                studentId: std.id,
                examName: record.examinationId,
                session: activeSchool.academicSession || '2026–2027',
                date: new Date().toISOString().split('T')[0],
                subjects: [updatedSubjectResult],
                totalMarks: record.totalMarks,
                obtainedMarks: record.isAbsent ? 0 : record.obtainedMarks,
                percentage: record.percentage,
                grade: record.grade,
              },
              ...existingHistory,
            ],
          };
        }
        return std;
      })
    );

    showToast({
      type: 'success',
      message: 'Examination mark recorded successfully.',
      description: `${record.studentName} — ${record.subjectName}: ${record.obtainedMarks}/${record.totalMarks} (${record.grade}).`,
    });

    return { success: true };
  };

  const batchSaveExamMarksRecords = (records: Omit<ExamMarksRecord, 'id' | 'updatedAt'>[]) => {
    const now = new Date().toISOString().split('T')[0];
    const created: ExamMarksRecord[] = records.map((r, i) => ({
      ...r,
      id: `mrk-batch-${Date.now()}-${i}`,
      updatedAt: now,
    }));

    setMarksRecords((prev) => {
      // Filter out existing matching records
      const filtered = prev.filter(
        (p) =>
          !records.some(
            (r) =>
              r.examinationId === p.examinationId &&
              r.studentId === p.studentId &&
              r.subjectName.toLowerCase() === p.subjectName.toLowerCase()
          )
      );
      return [...created, ...filtered];
    });

    showToast({
      type: 'success',
      message: 'Examination marks committed successfully.',
      description: `Roster of ${records.length} student marks updated and committed to central student assessment ledger.`,
    });

    return { success: true };
  };

  // --- EXAM SETTINGS ---
  const updateExamSettings = (updates: Partial<ExamSettings>) => {
    setExamSettings((prev) => ({ ...prev, ...updates }));

    showToast({
      type: 'success',
      message: 'Examination settings updated successfully.',
      description: 'Default pass marks, PDF template, watermark, and print options saved.',
    });
  };

  // --- ATTENDANCE ACTIONS ---
  const updateAttendanceStatus = (recordId: string, newStatus: AttendanceStatus) => {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setAttendanceRecords((prev) =>
      prev.map((r) => {
        if (r.id !== recordId) return r;
        return {
          ...r,
          status: newStatus,
          markedAt: nowTime,
          checkInTime: newStatus === 'present' || newStatus === 'late' ? (r.checkInTime || nowTime) : undefined,
          absentReason: undefined,
          absentRemarks: undefined,
          lateReason: undefined,
          delayMinutes: undefined,
          leaveCategory: newStatus === 'leave' ? (r.leaveCategory || 'Personal') : undefined,
          leaveReason: newStatus === 'leave' ? (r.leaveReason || '') : undefined,
        };
      })
    );
  };

  const bulkMarkAttendancePresent = (targetRecordIds?: string[]) => {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const targetSet = targetRecordIds ? new Set(targetRecordIds) : null;
    setAttendanceRecords((prev) =>
      prev.map((r) => {
        if (targetSet && !targetSet.has(r.id)) return r;
        return {
          ...r,
          status: 'present',
          markedAt: nowTime,
          checkInTime: nowTime,
          absentReason: undefined,
          absentRemarks: undefined,
          lateReason: undefined,
          delayMinutes: undefined,
          leaveCategory: undefined,
          leaveReason: undefined,
        };
      })
    );
    showToast({
      type: 'success',
      message: targetSet
        ? `Marked ${targetSet.size} filtered student(s) Present.`
        : 'All cohort students marked Present.',
    });
  };

  const updateAttendanceEntry = (updated: AttendanceEntry) => {
    setAttendanceRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    showToast({
      type: 'success',
      message: `Updated attendance details for ${updated.studentName}.`,
    });
  };

  const updateAttendanceLeaveNote = (recordId: string, leaveReason: string) => {
    setAttendanceRecords((prev) =>
      prev.map((r) => (r.id === recordId ? { ...r, leaveReason } : r))
    );
  };

  // --- FEE CHALLAN ACTIONS ---
  const markFeeChallanPaid = (challanId: string) => {
    const paidChallan = feeChallans.find((c) => c.id === challanId);
    setFeeChallans((prev) =>
      prev.map((c) => (c.id === challanId ? { ...c, status: 'paid' } : c))
    );
    if (paidChallan?.studentId) {
      setStudents((prev) =>
        prev.map((s) =>
          s.id === paidChallan.studentId
            ? { ...s, feeStatus: 'paid', outstandingBalance: 0 }
            : s
        )
      );
    }
    showToast({
      type: 'success',
      message: 'Challan payment received & marked cleared.',
      description: paidChallan ? `${paidChallan.challanNumber} · ${paidChallan.studentName}` : undefined,
    });
  };

  const generateBatchFeeChallans = (): { createdCount: number } => {
    const schoolStudents = students.filter(
      (s) => s.schoolId === activeSchoolId && s.status === 'Active'
    );
    const existingKeys = new Set(
      feeChallans.map((c) => c.studentId || c.studentName.toLowerCase())
    );
    const missingStudents = schoolStudents.filter(
      (s) => !existingKeys.has(s.id) && !existingKeys.has(s.name.toLowerCase())
    );

    if (missingStudents.length === 0) {
      showToast({
        type: 'info',
        message: 'All active students already have active challans for this cycle.',
      });
      return { createdCount: 0 };
    }

    const monthLabel = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' }).format(
      new Date()
    );
    const dueDate = new Date(Date.now() + 10 * 86400000).toISOString().split('T')[0];

    const newChallans: FeeChallan[] = missingStudents.map((s, idx) => ({
      id: `chl-${Date.now()}-${idx}`,
      challanNumber: `CHL-${activeSchool.code}-${String(feeChallans.length + idx + 101).padStart(4, '0')}`,
      studentId: s.id,
      studentName: s.name,
      rollNo: s.rollNo,
      class: s.class,
      section: s.section,
      month: monthLabel,
      amount: s.monthlyTuitionFee || 16500,
      dueDate,
      status: 'unpaid',
      fatherPhone: s.fatherPhone,
    }));

    setFeeChallans((prev) => [...newChallans, ...prev]);
    showToast({
      type: 'success',
      message: `Generated ${newChallans.length} new monthly fee challan(s).`,
      description: `Added to ${activeSchool.name} billing ledger.`,
    });
    return { createdCount: newChallans.length };
  };

  return (
    <SchoolDataContext.Provider
      value={{
        activeSchoolId,
        setActiveSchoolId,
        activeSchool,
        schools,
        students,
        teachers,
        classes,
        teachingAssignments,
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
        updatePlatformSettings,
        registerSchool,
        updateSchoolSettings,
        resetSchoolSettings,
        updateSchoolTheme,
        resetSchoolTheme,
        getClassForStudent,
        getClassInchargeForStudent,
        getAssignmentsForClass,
        getAssignmentsForTeacher,
        getStudentsForClass,
        showToast,
        removeToast,
      }}
    >
      {children}
    </SchoolDataContext.Provider>
  );
};

export const useSchoolData = (): SchoolDataContextType => {
  const context = useContext(SchoolDataContext);
  if (!context) {
    throw new Error('useSchoolData must be used within a SchoolDataProvider');
  }
  return context;
};
