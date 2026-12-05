import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import type {
  AuditLogItem,
  ExpiredAccessPolicy,
  RoleType,
  SaasPlatformSettings,
  School,
  SchoolSubscription,
  SubscriptionHistoryAction,
  SubscriptionHistoryEntry,
  SubscriptionPlan,
} from './src/types/index.ts';
import {
  addDaysToDate,
  addMonthsToDate,
  addYearsToDate,
  computeEffectiveSubscriptionStatus,
  DEFAULT_PLATFORM_SETTINGS,
  evaluateSchoolPortalAccess,
  getPlanLimitsForSchool,
  toIsoDate,
} from './src/lib/subscriptionUtils.ts';
import {
  buildDefaultSubscriptions,
  buildInitialSubscriptionHistory,
  defaultPlatformSettings,
  defaultSubscriptionPlans,
} from './src/services/saasSeedData.ts';

interface RequestContext {
  role: RoleType;
  userId: string;
  userName: string;
  schoolId: string;
  ip: string;
}

interface AuthedRequest extends Request {
  ctx?: RequestContext;
}

interface SaasDatabase {
  schemaVersion: number;
  schools: School[];
  plans: SubscriptionPlan[];
  subscriptions: SchoolSubscription[];
  subscriptionHistory: SubscriptionHistoryEntry[];
  auditLogs: AuditLogItem[];
  platformSettings: SaasPlatformSettings;
}

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'saas-db.json');

const SEED_SCHOOLS: School[] = [
  {
    id: 'sch-1',
    name: 'Beaconhouse Model School',
    campusName: 'Islamabad Main Campus',
    code: 'BMS-ISB-01',
    board: 'Federal Board (FBISE)',
    district: 'Islamabad Capital Territory',
    address: 'Plot 18, Sector H-8/4, Education Hub, Islamabad',
    contactEmail: 'contact@beaconhouse-isb.edu.pk',
    contactPhone: '+92 51 2289410',
    logoUrl: '/logo/schoolpro-logo.svg',
    studentsCount: 16,
    teachersCount: 8,
    classesCount: 8,
    branchesCount: 1,
    storageUsedMb: 184,
    papersGenerated: 342,
    status: 'active',
    subscriptionPlan: 'Enterprise School',
    joinedDate: '2025-08-15',
    principalName: 'Dr. Shahida Parveen',
    adminName: 'Dr. Shahida Parveen',
    adminEmail: 'principal@beaconhouse-isb.edu.pk',
    slogan: 'Nurturing Leaders Through Academic Rigor & AI Excellence',
    description:
      'Premier institution affiliated with Federal Board (FBISE), offering comprehensive science, humanities, and technology education.',
    website: 'https://beaconhouse-isb.edu.pk',
    primaryColor: '#2563EB',
    secondaryColor: '#0F172A',
    accentColor: '#14B8A6',
    whatsappGroupName: 'Beaconhouse Official Parents & Staff Community',
    whatsappGroupLink: 'https://chat.whatsapp.com/BMS-ISB-Main-2026',
    academicSession: '2026–2027',
    sessionStartDate: '2026-08-15',
    sessionEndDate: '2027-06-30',
    defaultAttendanceRules: 'Minimum 80% attendance required for Board Examination registration.',
    defaultFeeSettings:
      'Monthly tuition fees are payable by the 10th of each calendar month. Late surcharge of Rs. 500 applies thereafter.',
  },
  {
    id: 'sch-2',
    name: 'The City School',
    campusName: 'Lahore Cantt Campus',
    code: 'TCS-LHR-04',
    board: 'Punjab Board',
    district: 'Lahore',
    address: '32-A Officers Colony, Cantt, Lahore',
    contactEmail: 'cantt.office@tcs.edu.pk',
    contactPhone: '+92 42 36621900',
    logoUrl: '/logo/schoolpro-logo.svg',
    studentsCount: 2150,
    teachersCount: 104,
    classesCount: 26,
    branchesCount: 2,
    storageUsedMb: 640,
    papersGenerated: 610,
    status: 'active',
    subscriptionPlan: 'Enterprise School',
    joinedDate: '2025-06-10',
    principalName: 'Mrs. Ghazala Shaheen',
    adminName: 'Mrs. Ghazala Shaheen',
    adminEmail: 'cantt.office@tcs.edu.pk',
    slogan: 'Empowering Inquiry & Global Citizenship',
    primaryColor: '#16A34A',
    secondaryColor: '#064E3B',
    accentColor: '#F97316',
    academicSession: '2026–2027',
  },
  {
    id: 'sch-3',
    name: 'Army Public School & College',
    campusName: 'Rawalpindi Garrison',
    code: 'APS-RWP-12',
    board: 'Federal Board (FBISE)',
    district: 'Rawalpindi',
    address: 'Peshawar Road, Rawalpindi Cantt',
    contactEmail: 'admissions@apsacs-rwp.edu.pk',
    contactPhone: '+92 51 5567821',
    logoUrl: '/logo/schoolpro-logo.svg',
    studentsCount: 1890,
    teachersCount: 92,
    classesCount: 22,
    branchesCount: 1,
    storageUsedMb: 510,
    papersGenerated: 480,
    status: 'active',
    subscriptionPlan: 'Standard',
    joinedDate: '2025-09-01',
    principalName: 'Brig. (R) Tariq Saeed',
    adminName: 'Brig. (R) Tariq Saeed',
    adminEmail: 'admissions@apsacs-rwp.edu.pk',
    slogan: 'Discipline, Knowledge & Leadership',
    primaryColor: '#DC2626',
    secondaryColor: '#1E293B',
    accentColor: '#EAB308',
    academicSession: '2026–2027',
  },
];

const SEED_AUDIT_LOGS: AuditLogItem[] = [
  {
    id: 'log-seed-1',
    timestamp: '2026-11-18 10:14:00',
    actorName: 'Dr. Shahida Parveen',
    actorRole: 'School Admin',
    action: 'Approved examination blueprint: Mid-Term Physics 2026',
    module: 'Paper Blueprint',
    ipAddress: '192.168.1.45',
    status: 'success',
    schoolId: 'sch-1',
    schoolName: 'Beaconhouse Model School',
  },
  {
    id: 'log-seed-2',
    timestamp: '2026-11-18 09:32:00',
    actorName: 'Prof. Muhammad Kamran',
    actorRole: 'Teacher',
    action: 'Generated 14 source-grounded questions from Ch 10 & 11',
    module: 'AI Question Generator',
    ipAddress: '192.168.1.82',
    status: 'success',
    schoolId: 'sch-1',
    schoolName: 'Beaconhouse Model School',
  },
  {
    id: 'log-3',
    timestamp: '2026-11-17 08:05:00',
    actorName: 'Tariq Mehmood',
    actorRole: 'Super Admin',
    action: 'Provisioned multi-tenant subscription policies and plan quotas',
    module: 'SaaS Governance',
    ipAddress: '10.0.0.1',
    status: 'success',
  },
];

function createInitialDb(): SaasDatabase {
  const schools = SEED_SCHOOLS.map((s) => ({ ...s }));
  const plans = defaultSubscriptionPlans.map((p) => ({ ...p, enabledModules: [...p.enabledModules] }));
  const subscriptions = buildDefaultSubscriptions(schools);
  const subscriptionHistory = buildInitialSubscriptionHistory(subscriptions);

  return {
    schemaVersion: 2,
    schools,
    plans,
    subscriptions,
    subscriptionHistory,
    auditLogs: [...SEED_AUDIT_LOGS],
    platformSettings: { ...defaultPlatformSettings },
  };
}

function migrateDatabase(raw: Partial<SaasDatabase>): SaasDatabase {
  const base = createInitialDb();
  const schools = Array.isArray(raw.schools) && raw.schools.length > 0 ? raw.schools : base.schools;
  const plans = Array.isArray(raw.plans) && raw.plans.length > 0 ? raw.plans : base.plans;
  const subscriptions: SchoolSubscription[] = Array.isArray(raw.subscriptions)
    ? [...raw.subscriptions]
    : [];

  // Ensure every school has a subscription record (backward-compatible migration)
  const existingSubSchoolIds = new Set(subscriptions.map((s) => s.schoolId));
  const defaults = buildDefaultSubscriptions(schools);
  for (const defSub of defaults) {
    if (!existingSubSchoolIds.has(defSub.schoolId)) {
      subscriptions.push(defSub);
    }
  }

  return {
    schemaVersion: 2,
    schools: schools.map((s) => ({
      ...s,
      branchesCount: s.branchesCount ?? 1,
      storageUsedMb: s.storageUsedMb ?? 45,
      adminName: s.adminName || s.principalName,
      adminEmail: s.adminEmail || s.contactEmail,
    })),
    plans,
    subscriptions,
    subscriptionHistory:
      Array.isArray(raw.subscriptionHistory) && raw.subscriptionHistory.length > 0
        ? raw.subscriptionHistory
        : buildInitialSubscriptionHistory(subscriptions),
    auditLogs: Array.isArray(raw.auditLogs) && raw.auditLogs.length > 0 ? raw.auditLogs : base.auditLogs,
    platformSettings: { ...DEFAULT_PLATFORM_SETTINGS, ...(raw.platformSettings || {}) },
  };
}

function loadDb(): SaasDatabase {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_PATH)) {
      const initial = createInitialDb();
      fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf-8');
      return initial;
    }
    const content = fs.readFileSync(DB_PATH, 'utf-8');
    const parsed = JSON.parse(content) as Partial<SaasDatabase>;
    const migrated = migrateDatabase(parsed);
    return migrated;
  } catch {
    const initial = createInitialDb();
    try {
      if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
      fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf-8');
    } catch {
      // Ignore write failures on read-only paths
    }
    return initial;
  }
}

let db: SaasDatabase = loadDb();

function saveDb() {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to persist SaaS database:', err);
  }
}

function nowTimestamp(): string {
  return new Date().toISOString().replace('T', ' ').slice(0, 19);
}

function appendAuditLog(entry: Omit<AuditLogItem, 'id' | 'timestamp'>) {
  const item: AuditLogItem = {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: nowTimestamp(),
    ...entry,
  };
  db.auditLogs = [item, ...db.auditLogs].slice(0, 500);
  return item;
}

function extractContext(req: AuthedRequest, _res: Response, next: NextFunction) {
  const rawRole = String(req.headers['x-user-role'] || 'school-admin') as RoleType;
  const validRoles: RoleType[] = [
    'super-admin',
    'school-admin',
    'teacher',
    'accountant',
    'receptionist',
    'student',
  ];
  const role: RoleType = validRoles.includes(rawRole) ? rawRole : 'school-admin';
  const userId = String(req.headers['x-user-id'] || 'usr-session');
  const userName = String(req.headers['x-user-name'] || 'Authorized User');
  const schoolId = String(req.headers['x-school-id'] || '');
  const ip =
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    req.socket.remoteAddress ||
    '127.0.0.1';

  req.ctx = { role, userId, userName, schoolId, ip };
  next();
}

function requireSuperAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  if (!req.ctx || req.ctx.role !== 'super-admin') {
    appendAuditLog({
      actorName: req.ctx?.userName || 'Unknown',
      actorRole: req.ctx?.role || 'unknown',
      action: `Blocked unauthorized Super Admin API request: ${req.method} ${req.originalUrl}`,
      module: 'Security & RBAC',
      ipAddress: req.ctx?.ip || '127.0.0.1',
      status: 'alert',
      schoolId: req.ctx?.schoolId || undefined,
    });
    saveDb();
    return res.status(403).json({
      success: false,
      error: 'Forbidden: Super Admin authorization is required for this operation.',
    });
  }
  return next();
}

function requireSchoolScope(req: AuthedRequest, res: Response, next: NextFunction) {
  const targetSchoolId = req.params.schoolId;
  if (!req.ctx) {
    return res.status(401).json({ success: false, error: 'Missing authentication context.' });
  }
  if (req.ctx.role !== 'super-admin' && req.ctx.schoolId !== targetSchoolId) {
    appendAuditLog({
      actorName: req.ctx.userName,
      actorRole: req.ctx.role,
      action: `Blocked cross-tenant access attempt targeting school ${targetSchoolId}`,
      module: 'Tenant Isolation',
      ipAddress: req.ctx.ip,
      status: 'alert',
      schoolId: req.ctx.schoolId,
    });
    saveDb();
    return res.status(403).json({
      success: false,
      error: 'Cross-tenant access denied: You cannot access or modify another school’s records.',
    });
  }
  return next();
}

function enrichSubscription(sub: SchoolSubscription, school?: School): SchoolSubscription {
  return {
    ...sub,
    status: computeEffectiveSubscriptionStatus(
      sub,
      school?.status,
      db.platformSettings.expiryWarningDays
    ),
  };
}

function findOrCreateSchoolSubscription(school: School): SchoolSubscription {
  let sub = db.subscriptions.find((s) => s.schoolId === school.id);
  if (!sub) {
    const plan =
      db.plans.find((p) => p.name.toLowerCase() === (school.subscriptionPlan || '').toLowerCase()) ||
      db.plans[0];
    const today = toIsoDate(new Date());
    sub = {
      id: `sub-${school.id}`,
      schoolId: school.id,
      planId: plan.id,
      planName: plan.name,
      billingCycle: plan.monthlyPrice === 0 ? 'trial' : 'monthly',
      status: plan.monthlyPrice === 0 ? 'trial' : 'active',
      startDate: today,
      expiryDate: addDaysToDate(today, plan.trialDays || 30),
      isTrial: plan.monthlyPrice === 0,
      discountPercent: 0,
      complimentaryDays: 0,
      amountPaid: 0,
      expiredAccessPolicy: db.platformSettings.defaultExpiredAccessPolicy,
      gracePeriodDays: db.platformSettings.defaultGracePeriodDays,
      autoRenew: true,
      updatedAt: today,
    };
    db.subscriptions.push(sub);
  }
  return sub;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));
  app.use('/api', extractContext);

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  // Public minimal tenant directory for Login screen (never exposes student/fee/subscription internals)
  app.get('/api/public/tenants', (_req, res) => {
    const publicTenants = db.schools
      .filter((s) => s.status !== 'deleted')
      .map((s) => ({
        id: s.id,
        name: s.name,
        campusName: s.campusName,
        code: s.code,
        board: s.board,
        district: s.district,
        status: s.status,
        logoUrl: s.logoUrl,
        primaryColor: s.primaryColor,
        secondaryColor: s.secondaryColor,
        accentColor: s.accentColor,
      }));
    res.json({ success: true, tenants: publicTenants });
  });

  // Self-service school signup
  app.post('/api/public/register-school', (req: AuthedRequest, res: Response) => {
    const { name, campusName, board, district, principalName, contactEmail, contactPhone } =
      req.body || {};

    if (!name?.trim() || !contactEmail?.trim() || !principalName?.trim()) {
      return res.status(400).json({
        success: false,
        error: 'School name, administrator name, and official email are required.',
      });
    }

    const cleanEmail = String(contactEmail).trim().toLowerCase();
    const cleanName = String(name).trim().toLowerCase();
    const cleanCampus = String(campusName || 'Main Campus').trim().toLowerCase();

    const duplicateEmail = db.schools.some(
      (s) => s.status !== 'deleted' && s.contactEmail.toLowerCase() === cleanEmail
    );
    if (duplicateEmail) {
      return res.status(409).json({
        success: false,
        error: `An institution is already registered with "${contactEmail}". Please sign in instead.`,
      });
    }

    const duplicateNameCampus = db.schools.some(
      (s) =>
        s.status !== 'deleted' &&
        s.name.trim().toLowerCase() === cleanName &&
        s.campusName.trim().toLowerCase() === cleanCampus
    );
    if (duplicateNameCampus) {
      return res.status(409).json({
        success: false,
        error: `"${name}" (${campusName || 'Main Campus'}) is already registered.`,
      });
    }

    const codePrefix = String(name)
      .replace(/[^a-zA-Z\s]/g, '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 3)
      .map((w) => w[0]?.toUpperCase() || 'S')
      .join('');

    const today = toIsoDate(new Date());
    const trialPlan = db.plans.find((p) => p.monthlyPrice === 0) || db.plans[0];
    const trialDays = db.platformSettings.defaultTrialDays || trialPlan.trialDays || 14;

    const newSchool: School = {
      id: `sch-${Date.now()}`,
      name: String(name).trim(),
      code: `${codePrefix || 'SCH'}-${Math.floor(100 + Math.random() * 900)}`,
      board: board || 'Federal Board (FBISE)',
      district: String(district || 'Islamabad').trim(),
      campusName: String(campusName || 'Main Campus').trim(),
      contactEmail: cleanEmail,
      contactPhone: String(contactPhone || '').trim(),
      logoUrl: '/logo/schoolpro-logo.svg',
      studentsCount: 0,
      teachersCount: 1,
      classesCount: 0,
      branchesCount: 1,
      storageUsedMb: 5,
      papersGenerated: 0,
      status: 'active',
      subscriptionPlan: trialPlan.name,
      joinedDate: today,
      principalName: String(principalName).trim(),
      adminName: String(principalName).trim(),
      adminEmail: cleanEmail,
      address: `${String(campusName || 'Main Campus').trim()}, ${String(district || 'Islamabad').trim()}`,
      slogan: 'Academic Excellence Powered by Al Miftah Academy',
      primaryColor: '#2563EB',
      secondaryColor: '#0F172A',
      accentColor: '#14B8A6',
      academicSession: '2026–2027',
    };

    const newSub: SchoolSubscription = {
      id: `sub-${newSchool.id}`,
      schoolId: newSchool.id,
      planId: trialPlan.id,
      planName: trialPlan.name,
      billingCycle: 'trial',
      status: 'trial',
      startDate: today,
      expiryDate: addDaysToDate(today, trialDays),
      isTrial: true,
      discountPercent: 0,
      complimentaryDays: 0,
      amountPaid: 0,
      expiredAccessPolicy: db.platformSettings.defaultExpiredAccessPolicy,
      gracePeriodDays: db.platformSettings.defaultGracePeriodDays,
      autoRenew: false,
      notes: 'Self-service trial registration.',
      updatedAt: today,
    };

    db.schools.push(newSchool);
    db.subscriptions.push(newSub);
    db.subscriptionHistory.unshift({
      id: `hist-${Date.now()}`,
      schoolId: newSchool.id,
      subscriptionId: newSub.id,
      action: 'trial_enabled',
      newPlan: trialPlan.name,
      newExpiry: newSub.expiryDate,
      actorName: newSchool.principalName,
      actorRole: 'school-admin',
      notes: `Self-registered with ${trialDays}-day trial on ${trialPlan.name}.`,
      timestamp: nowTimestamp(),
    });
    appendAuditLog({
      actorName: newSchool.principalName,
      actorRole: 'School Admin',
      action: `Registered new school tenant: ${newSchool.name} (${newSchool.code})`,
      module: 'Tenant Onboarding',
      ipAddress: req.ctx?.ip || '127.0.0.1',
      status: 'success',
      schoolId: newSchool.id,
      schoolName: newSchool.name,
    });
    saveDb();

    return res.status(201).json({
      success: true,
      school: newSchool,
      subscription: enrichSubscription(newSub, newSchool),
    });
  });

  // Authenticated Bootstrap (strictly isolated by role & schoolId)
  app.get('/api/bootstrap', (req: AuthedRequest, res: Response) => {
    const ctx = req.ctx!;
    if (ctx.role === 'super-admin') {
      const enrichedSubs = db.subscriptions.map((sub) => {
        const sch = db.schools.find((s) => s.id === sub.schoolId);
        return enrichSubscription(sub, sch);
      });
      return res.json({
        success: true,
        schools: db.schools,
        plans: db.plans,
        subscriptions: enrichedSubs,
        subscriptionHistory: db.subscriptionHistory,
        auditLogs: db.auditLogs,
        platformSettings: db.platformSettings,
      });
    }

    const schoolId = ctx.schoolId || db.schools[0]?.id;
    const mySchool = db.schools.find((s) => s.id === schoolId);
    const mySub = db.subscriptions.find((s) => s.schoolId === schoolId);

    return res.json({
      success: true,
      schools: mySchool ? [mySchool] : [],
      plans: db.plans.filter((p) => p.isActive || p.id === mySub?.planId),
      subscriptions: mySub ? [enrichSubscription(mySub, mySchool)] : [],
      subscriptionHistory: db.subscriptionHistory.filter((h) => h.schoolId === schoolId),
      auditLogs: db.auditLogs.filter((l) => l.schoolId === schoolId),
      platformSettings: db.platformSettings,
    });
  });

  // Read plans (authenticated)
  app.get('/api/plans', (_req, res) => {
    res.json({ success: true, plans: db.plans });
  });

  // ================= SUPER ADMIN SCHOOL MANAGEMENT =================
  app.post('/api/super-admin/schools', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const body = req.body || {};
    const name = String(body.name || '').trim();
    const campusName = String(body.campusName || 'Main Campus').trim();
    const contactEmail = String(body.contactEmail || '').trim().toLowerCase();
    const contactPhone = String(body.contactPhone || '').trim();
    const principalName = String(body.principalName || '').trim();
    const district = String(body.district || '').trim();
    const address = String(body.address || `${campusName}, ${district}`).trim();

    if (!name || !contactEmail || !principalName) {
      return res.status(400).json({
        success: false,
        error: 'School name, principal name, and contact email are required.',
      });
    }

    // Prevent accidental duplicates
    const dupEmail = db.schools.some(
      (s) => s.status !== 'deleted' && s.contactEmail.toLowerCase() === contactEmail
    );
    if (dupEmail) {
      return res.status(409).json({
        success: false,
        error: `A school with contact email "${contactEmail}" already exists.`,
      });
    }
    const dupNameCampus = db.schools.some(
      (s) =>
        s.status !== 'deleted' &&
        s.name.trim().toLowerCase() === name.toLowerCase() &&
        s.campusName.trim().toLowerCase() === campusName.toLowerCase()
    );
    if (dupNameCampus) {
      return res.status(409).json({
        success: false,
        error: `"${name}" (${campusName}) already exists.`,
      });
    }

    const chosenPlan =
      db.plans.find((p) => p.id === body.planId) ||
      db.plans.find((p) => p.name === body.subscriptionPlan) ||
      db.plans[1] ||
      db.plans[0];

    const today = toIsoDate(new Date());
    const startDate = String(body.startDate || today);
    const isTrial = Boolean(body.isTrial || chosenPlan.monthlyPrice === 0);
    const billingCycle = isTrial ? 'trial' : body.billingCycle || 'monthly';
    const expiryDate =
      body.expiryDate ||
      (isTrial
        ? addDaysToDate(startDate, Number(body.trialDays || chosenPlan.trialDays || 14))
        : billingCycle === 'annual'
        ? addYearsToDate(startDate, 1)
        : addMonthsToDate(startDate, 1));

    const codePrefix = name
      .replace(/[^a-zA-Z\s]/g, '')
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 3)
      .map((w) => w[0]?.toUpperCase() || 'S')
      .join('');

    const schoolId = `sch-${Date.now()}`;
    const newSchool: School = {
      id: schoolId,
      name,
      code: String(body.code || `${codePrefix || 'SCH'}-${Math.floor(100 + Math.random() * 900)}`).trim().toUpperCase(),
      board: body.board || 'Federal Board (FBISE)',
      district: district || 'Islamabad',
      campusName,
      contactEmail,
      contactPhone,
      logoUrl: body.logoUrl || '/logo/schoolpro-logo.svg',
      studentsCount: 0,
      teachersCount: 0,
      classesCount: 0,
      branchesCount: Number(body.branchesCount || 1),
      storageUsedMb: 0,
      papersGenerated: 0,
      status: body.status === 'inactive' ? 'inactive' : 'active',
      subscriptionPlan: chosenPlan.name,
      joinedDate: today,
      principalName,
      adminName: String(body.adminName || principalName).trim(),
      adminEmail: String(body.adminEmail || contactEmail).trim().toLowerCase(),
      address,
      slogan: body.slogan || 'Academic Excellence & Smart Management',
      website: body.website || '',
      primaryColor: body.primaryColor || '#2563EB',
      secondaryColor: body.secondaryColor || '#0F172A',
      accentColor: body.accentColor || '#14B8A6',
      academicSession: body.academicSession || '2026–2027',
    };

    const amountPaid = Number(body.amountPaid || 0);
    const discountPercent = Number(body.discountPercent || 0);

    const newSub: SchoolSubscription = {
      id: `sub-${schoolId}`,
      schoolId,
      planId: chosenPlan.id,
      planName: chosenPlan.name,
      billingCycle,
      status: isTrial ? 'trial' : 'active',
      startDate,
      expiryDate,
      isTrial,
      discountPercent,
      complimentaryDays: Number(body.complimentaryDays || 0),
      amountPaid,
      expiredAccessPolicy: body.expiredAccessPolicy || db.platformSettings.defaultExpiredAccessPolicy,
      gracePeriodDays: Number(body.gracePeriodDays ?? db.platformSettings.defaultGracePeriodDays),
      autoRenew: body.autoRenew ?? true,
      notes: body.notes || 'Provisioned by Super Admin.',
      updatedAt: today,
    };

    const histEntry: SubscriptionHistoryEntry = {
      id: `hist-${Date.now()}`,
      schoolId,
      subscriptionId: newSub.id,
      action: isTrial ? 'trial_enabled' : 'assigned',
      newPlan: chosenPlan.name,
      newExpiry: expiryDate,
      amountRecorded: amountPaid > 0 ? amountPaid : undefined,
      discountPercent: discountPercent > 0 ? discountPercent : undefined,
      actorName: req.ctx!.userName,
      actorRole: 'super-admin',
      notes: `Assigned ${chosenPlan.name} (${billingCycle}) during school creation.`,
      timestamp: nowTimestamp(),
    };

    db.schools.unshift(newSchool);
    db.subscriptions.unshift(newSub);
    db.subscriptionHistory.unshift(histEntry);
    const auditLog = appendAuditLog({
      actorName: req.ctx!.userName,
      actorRole: 'Super Admin',
      action: `Created school tenant "${newSchool.name}" (${newSchool.code}) on ${chosenPlan.name} plan`,
      module: 'School Management',
      ipAddress: req.ctx!.ip,
      status: 'success',
      schoolId: newSchool.id,
      schoolName: newSchool.name,
      targetType: 'school',
      targetId: newSchool.id,
    });
    saveDb();

    return res.status(201).json({
      success: true,
      school: newSchool,
      subscription: enrichSubscription(newSub, newSchool),
      historyEntry: histEntry,
      auditLog,
    });
  });

  app.patch('/api/super-admin/schools/:id', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const { id } = req.params;
    const idx = db.schools.findIndex((s) => s.id === id);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: 'School not found.' });
    }
    const existing = db.schools[idx];
    const updates = req.body || {};

    if (updates.contactEmail) {
      const nextEmail = String(updates.contactEmail).trim().toLowerCase();
      const dup = db.schools.some(
        (s) => s.id !== id && s.status !== 'deleted' && s.contactEmail.toLowerCase() === nextEmail
      );
      if (dup) {
        return res.status(409).json({
          success: false,
          error: `Contact email "${nextEmail}" is already assigned to another school.`,
        });
      }
      updates.contactEmail = nextEmail;
    }

    const updated: School = {
      ...existing,
      ...updates,
      id: existing.id,
    };
    db.schools[idx] = updated;

    const auditLog = appendAuditLog({
      actorName: req.ctx!.userName,
      actorRole: 'Super Admin',
      action: `Updated institution profile & settings for ${updated.name}`,
      module: 'School Management',
      ipAddress: req.ctx!.ip,
      status: 'success',
      schoolId: updated.id,
      schoolName: updated.name,
      targetType: 'school',
      targetId: updated.id,
    });
    saveDb();

    return res.json({ success: true, school: updated, auditLog });
  });

  app.patch('/api/super-admin/schools/:id/status', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const { id } = req.params;
    const { status, reason } = req.body || {};
    const validStatuses = ['active', 'inactive', 'suspended', 'pending'];
    if (!validStatuses.includes(status)) {
      return res.status(400).json({ success: false, error: 'Invalid school status.' });
    }

    const idx = db.schools.findIndex((s) => s.id === id);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: 'School not found.' });
    }

    const existing = db.schools[idx];
    const updated: School = {
      ...existing,
      status,
      suspensionReason: status === 'suspended' ? String(reason || 'Suspended by Platform Super Admin') : undefined,
      deletedAt: undefined,
      deletedBy: undefined,
    };
    db.schools[idx] = updated;

    const sub = findOrCreateSchoolSubscription(updated);
    if (status === 'suspended') {
      sub.status = 'suspended';
    } else if (status === 'active' && sub.status === 'suspended') {
      sub.status = computeEffectiveSubscriptionStatus(sub, 'active', db.platformSettings.expiryWarningDays);
    }
    sub.updatedAt = toIsoDate(new Date());

    const histEntry: SubscriptionHistoryEntry = {
      id: `hist-${Date.now()}`,
      schoolId: updated.id,
      subscriptionId: sub.id,
      action: status === 'suspended' ? 'paused' : 'activated',
      newPlan: sub.planName,
      newExpiry: sub.expiryDate,
      actorName: req.ctx!.userName,
      actorRole: 'super-admin',
      notes:
        status === 'suspended'
          ? `School suspended: ${updated.suspensionReason}`
          : `School status changed to ${status}.`,
      timestamp: nowTimestamp(),
    };
    db.subscriptionHistory.unshift(histEntry);

    const auditLog = appendAuditLog({
      actorName: req.ctx!.userName,
      actorRole: 'Super Admin',
      action: `${status === 'suspended' ? 'Suspended' : status === 'active' ? 'Activated' : 'Deactivated'} school "${updated.name}"${reason ? ` (${reason})` : ''}`,
      module: 'School Governance',
      ipAddress: req.ctx!.ip,
      status: status === 'suspended' ? 'warning' : 'success',
      schoolId: updated.id,
      schoolName: updated.name,
      targetType: 'school',
      targetId: updated.id,
    });
    saveDb();

    return res.json({
      success: true,
      school: updated,
      subscription: enrichSubscription(sub, updated),
      historyEntry: histEntry,
      auditLog,
    });
  });

  app.delete('/api/super-admin/schools/:id', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const { id } = req.params;
    const mode = String(req.query.mode || req.body?.mode || 'soft');
    const idx = db.schools.findIndex((s) => s.id === id);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: 'School not found.' });
    }
    const target = db.schools[idx];

    if (mode === 'permanent') {
      const confirmCode = String(req.body?.confirmCode || '');
      if (confirmCode.trim().toUpperCase() !== target.code.trim().toUpperCase()) {
        return res.status(400).json({
          success: false,
          error: `Confirmation code mismatch. Enter "${target.code}" to permanently delete this school.`,
        });
      }
      db.schools.splice(idx, 1);
      db.subscriptions = db.subscriptions.filter((s) => s.schoolId !== id);
      const auditLog = appendAuditLog({
        actorName: req.ctx!.userName,
        actorRole: 'Super Admin',
        action: `Permanently deleted school "${target.name}" (${target.code})`,
        module: 'School Governance',
        ipAddress: req.ctx!.ip,
        status: 'alert',
        schoolId: target.id,
        schoolName: target.name,
      });
      saveDb();
      return res.json({ success: true, mode: 'permanent', deletedSchoolId: id, auditLog });
    }

    // Safe soft delete (preserves all records & allows recovery)
    const deletedAt = nowTimestamp();
    const updated: School = {
      ...target,
      status: 'deleted',
      deletedAt,
      deletedBy: req.ctx!.userName,
    };
    db.schools[idx] = updated;

    const auditLog = appendAuditLog({
      actorName: req.ctx!.userName,
      actorRole: 'Super Admin',
      action: `Soft-deleted school "${target.name}" (${target.code}) — all tenant records preserved for recovery`,
      module: 'School Governance',
      ipAddress: req.ctx!.ip,
      status: 'warning',
      schoolId: target.id,
      schoolName: target.name,
      targetType: 'school',
      targetId: target.id,
    });
    saveDb();

    return res.json({ success: true, mode: 'soft', school: updated, auditLog });
  });

  app.post('/api/super-admin/schools/:id/restore', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const { id } = req.params;
    const idx = db.schools.findIndex((s) => s.id === id);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: 'School not found.' });
    }
    const target = db.schools[idx];
    const restored: School = {
      ...target,
      status: 'active',
      deletedAt: undefined,
      deletedBy: undefined,
      suspensionReason: undefined,
    };
    db.schools[idx] = restored;

    const sub = findOrCreateSchoolSubscription(restored);
    if (sub.status === 'suspended') {
      sub.status = computeEffectiveSubscriptionStatus(sub, 'active', db.platformSettings.expiryWarningDays);
    }
    sub.updatedAt = toIsoDate(new Date());
    const auditLog = appendAuditLog({
      actorName: req.ctx!.userName,
      actorRole: 'Super Admin',
      action: `Restored soft-deleted school "${restored.name}" (${restored.code}) to Active`,
      module: 'School Governance',
      ipAddress: req.ctx!.ip,
      status: 'success',
      schoolId: restored.id,
      schoolName: restored.name,
      targetType: 'school',
      targetId: restored.id,
    });
    saveDb();

    return res.json({
      success: true,
      school: restored,
      subscription: enrichSubscription(sub, restored),
      auditLog,
    });
  });

  // ================= SUPER ADMIN SUBSCRIPTION MANAGEMENT =================
  app.post('/api/super-admin/schools/:id/subscription', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const { id } = req.params;
    const schoolIdx = db.schools.findIndex((s) => s.id === id);
    if (schoolIdx === -1) {
      return res.status(404).json({ success: false, error: 'School not found.' });
    }
    const school = db.schools[schoolIdx];
    const existingSub = findOrCreateSchoolSubscription(school);
    const body = req.body || {};

    const plan =
      db.plans.find((p) => p.id === body.planId) ||
      db.plans.find((p) => p.id === existingSub.planId) ||
      db.plans[0];

    const today = toIsoDate(new Date());
    const startDate = String(body.startDate || existingSub.startDate || today);
    const isTrial = Boolean(body.isTrial);
    const billingCycle = isTrial ? 'trial' : body.billingCycle || existingSub.billingCycle || 'monthly';
    const expiryDate = String(
      body.expiryDate ||
        (isTrial
          ? addDaysToDate(startDate, Number(body.trialDays || plan.trialDays || 14))
          : billingCycle === 'annual'
          ? addYearsToDate(startDate, 1)
          : addMonthsToDate(startDate, 1))
    );

    const prevPlan = existingSub.planName;
    const prevExpiry = existingSub.expiryDate;
    const discountPercent = Math.min(100, Math.max(0, Number(body.discountPercent ?? existingSub.discountPercent ?? 0)));
    const complimentaryDays = Math.max(0, Number(body.complimentaryDays ?? 0));
    const finalExpiry = complimentaryDays > 0 ? addDaysToDate(expiryDate, complimentaryDays) : expiryDate;
    const amountPaid = Math.max(0, Number(body.amountPaid ?? 0));
    const expiredAccessPolicy: ExpiredAccessPolicy =
      body.expiredAccessPolicy || existingSub.expiredAccessPolicy || 'read_only';
    const gracePeriodDays = Math.max(0, Number(body.gracePeriodDays ?? existingSub.gracePeriodDays ?? 7));

    const prevPlanObj = db.plans.find((p) => p.id === existingSub.planId);
    let actionType: SubscriptionHistoryAction = 'assigned';
    if (isTrial && !existingSub.isTrial) {
      actionType = 'trial_enabled';
    } else if (prevPlanObj && plan.id !== prevPlanObj.id) {
      actionType = plan.monthlyPrice >= prevPlanObj.monthlyPrice ? 'upgraded' : 'downgraded';
    } else if (prevExpiry !== finalExpiry || startDate !== existingSub.startDate) {
      actionType = 'dates_modified';
    }

    const updatedSub: SchoolSubscription = {
      ...existingSub,
      planId: plan.id,
      planName: plan.name,
      billingCycle,
      status: isTrial ? 'trial' : 'active',
      startDate,
      expiryDate: finalExpiry,
      isTrial,
      discountPercent,
      complimentaryDays: existingSub.complimentaryDays + complimentaryDays,
      amountPaid: existingSub.amountPaid + amountPaid,
      expiredAccessPolicy,
      gracePeriodDays,
      autoRenew: body.autoRenew ?? existingSub.autoRenew,
      notes: body.notes ?? existingSub.notes,
      updatedAt: today,
    };

    const subIdx = db.subscriptions.findIndex((s) => s.schoolId === id);
    if (subIdx >= 0) {
      db.subscriptions[subIdx] = updatedSub;
    } else {
      db.subscriptions.push(updatedSub);
    }

    db.schools[schoolIdx] = {
      ...school,
      subscriptionPlan: plan.name,
      status: school.status === 'suspended' ? 'active' : school.status,
      suspensionReason: undefined,
    };

    const histEntry: SubscriptionHistoryEntry = {
      id: `hist-${Date.now()}`,
      schoolId: id,
      subscriptionId: updatedSub.id,
      action: actionType,
      previousPlan: prevPlan,
      newPlan: plan.name,
      previousExpiry: prevExpiry,
      newExpiry: finalExpiry,
      amountRecorded: amountPaid > 0 ? amountPaid : undefined,
      discountPercent: discountPercent > 0 ? discountPercent : undefined,
      complimentaryDays: complimentaryDays > 0 ? complimentaryDays : undefined,
      actorName: req.ctx!.userName,
      actorRole: 'super-admin',
      notes:
        body.notes?.trim() ||
        `Updated subscription to ${plan.name} (${billingCycle}), expires ${finalExpiry}.`,
      timestamp: nowTimestamp(),
    };
    db.subscriptionHistory.unshift(histEntry);

    const auditLog = appendAuditLog({
      actorName: req.ctx!.userName,
      actorRole: 'Super Admin',
      action: `${actionType.replace('_', ' ').toUpperCase()} subscription for ${school.name}: ${plan.name} (Expires ${finalExpiry})`,
      module: 'Subscription Management',
      ipAddress: req.ctx!.ip,
      status: 'success',
      schoolId: school.id,
      schoolName: school.name,
      targetType: 'subscription',
      targetId: updatedSub.id,
    });
    saveDb();

    return res.json({
      success: true,
      school: db.schools[schoolIdx],
      subscription: enrichSubscription(updatedSub, db.schools[schoolIdx]),
      historyEntry: histEntry,
      auditLog,
    });
  });

  app.post('/api/super-admin/schools/:id/subscription/extend', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const { id } = req.params;
    const schoolIdx = db.schools.findIndex((s) => s.id === id);
    if (schoolIdx === -1) {
      return res.status(404).json({ success: false, error: 'School not found.' });
    }
    const school = db.schools[schoolIdx];
    const sub = findOrCreateSchoolSubscription(school);
    const { unit = 'months', amount = 1, isComplimentary = false, discountPercent = 0, amountPaid = 0, notes } =
      req.body || {};

    const numAmount = Math.max(1, Number(amount));
    const today = toIsoDate(new Date());
    // Extend from current expiry if still in future, or from today if already expired
    const anchorDate = sub.expiryDate >= today ? sub.expiryDate : today;

    let newExpiry = anchorDate;
    if (unit === 'days') newExpiry = addDaysToDate(anchorDate, numAmount);
    else if (unit === 'years') newExpiry = addYearsToDate(anchorDate, numAmount);
    else newExpiry = addMonthsToDate(anchorDate, numAmount);

    const prevExpiry = sub.expiryDate;
    const addedDays =
      unit === 'days'
        ? numAmount
        : Math.max(
            0,
            Math.round((new Date(newExpiry).getTime() - new Date(anchorDate).getTime()) / (1000 * 60 * 60 * 24))
          );

    sub.expiryDate = newExpiry;
    sub.status = sub.isTrial ? 'trial' : 'active';
    if (isComplimentary) {
      sub.complimentaryDays = (sub.complimentaryDays || 0) + addedDays;
    }
    if (Number(discountPercent) > 0) {
      sub.discountPercent = Math.min(100, Number(discountPercent));
    }
    if (Number(amountPaid) > 0) {
      sub.amountPaid = (sub.amountPaid || 0) + Number(amountPaid);
    }
    sub.updatedAt = today;

    if (school.status === 'suspended' || school.status === 'inactive') {
      db.schools[schoolIdx] = { ...school, status: 'active', suspensionReason: undefined };
    }

    const histEntry: SubscriptionHistoryEntry = {
      id: `hist-${Date.now()}`,
      schoolId: id,
      subscriptionId: sub.id,
      action: isComplimentary ? 'discount_applied' : 'extended',
      previousPlan: sub.planName,
      newPlan: sub.planName,
      previousExpiry: prevExpiry,
      newExpiry,
      amountRecorded: Number(amountPaid) > 0 ? Number(amountPaid) : undefined,
      discountPercent: Number(discountPercent) > 0 ? Number(discountPercent) : undefined,
      complimentaryDays: isComplimentary ? addedDays : undefined,
      actorName: req.ctx!.userName,
      actorRole: 'super-admin',
      notes:
        notes?.trim() ||
        `Extended subscription by ${numAmount} ${unit}${isComplimentary ? ' (Complimentary)' : ''}. New expiry: ${newExpiry}.`,
      timestamp: nowTimestamp(),
    };
    db.subscriptionHistory.unshift(histEntry);

    const auditLog = appendAuditLog({
      actorName: req.ctx!.userName,
      actorRole: 'Super Admin',
      action: `Extended ${school.name} subscription by ${numAmount} ${unit} (Expiry: ${newExpiry})`,
      module: 'Subscription Management',
      ipAddress: req.ctx!.ip,
      status: 'success',
      schoolId: school.id,
      schoolName: school.name,
      targetType: 'subscription',
      targetId: sub.id,
    });
    saveDb();

    return res.json({
      success: true,
      school: db.schools[schoolIdx],
      subscription: enrichSubscription(sub, db.schools[schoolIdx]),
      historyEntry: histEntry,
      auditLog,
    });
  });

  app.patch('/api/super-admin/schools/:id/subscription/action', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const { id } = req.params;
    const schoolIdx = db.schools.findIndex((s) => s.id === id);
    if (schoolIdx === -1) {
      return res.status(404).json({ success: false, error: 'School not found.' });
    }
    const school = db.schools[schoolIdx];
    const sub = findOrCreateSchoolSubscription(school);
    const { action, notes, amountPaid = 0, expiredAccessPolicy, gracePeriodDays } = req.body || {};
    const today = toIsoDate(new Date());
    const prevExpiry = sub.expiryDate;

    let histAction: SubscriptionHistoryAction = 'policy_updated';
    if (action === 'activate') {
      sub.status = sub.isTrial ? 'trial' : 'active';
      db.schools[schoolIdx] = { ...school, status: 'active', suspensionReason: undefined };
      histAction = 'activated';
    } else if (action === 'pause') {
      sub.status = 'suspended';
      db.schools[schoolIdx] = {
        ...school,
        status: 'suspended',
        suspensionReason: notes || 'Subscription paused by Super Admin',
      };
      histAction = 'paused';
    } else if (action === 'cancel') {
      sub.status = 'cancelled';
      sub.autoRenew = false;
      histAction = 'cancelled';
    } else if (action === 'renew') {
      const anchor = sub.expiryDate >= today ? sub.expiryDate : today;
      sub.expiryDate =
        sub.billingCycle === 'annual' ? addYearsToDate(anchor, 1) : addMonthsToDate(anchor, 1);
      sub.isTrial = false;
      if (sub.billingCycle === 'trial') sub.billingCycle = 'monthly';
      sub.status = 'active';
      if (Number(amountPaid) > 0) sub.amountPaid = (sub.amountPaid || 0) + Number(amountPaid);
      db.schools[schoolIdx] = { ...school, status: 'active', suspensionReason: undefined };
      histAction = 'renewed';
    }

    if (expiredAccessPolicy) {
      sub.expiredAccessPolicy = expiredAccessPolicy;
    }
    if (gracePeriodDays !== undefined) {
      sub.gracePeriodDays = Math.max(0, Number(gracePeriodDays));
    }
    sub.updatedAt = today;

    const histEntry: SubscriptionHistoryEntry = {
      id: `hist-${Date.now()}`,
      schoolId: id,
      subscriptionId: sub.id,
      action: histAction,
      previousPlan: sub.planName,
      newPlan: sub.planName,
      previousExpiry: prevExpiry,
      newExpiry: sub.expiryDate,
      amountRecorded: Number(amountPaid) > 0 ? Number(amountPaid) : undefined,
      actorName: req.ctx!.userName,
      actorRole: 'super-admin',
      notes: notes?.trim() || `Subscription action "${action}" applied.`,
      timestamp: nowTimestamp(),
    };
    db.subscriptionHistory.unshift(histEntry);

    const auditLog = appendAuditLog({
      actorName: req.ctx!.userName,
      actorRole: 'Super Admin',
      action: `Subscription ${action} executed for ${school.name}`,
      module: 'Subscription Management',
      ipAddress: req.ctx!.ip,
      status: action === 'pause' || action === 'cancel' ? 'warning' : 'success',
      schoolId: school.id,
      schoolName: school.name,
      targetType: 'subscription',
      targetId: sub.id,
    });
    saveDb();

    return res.json({
      success: true,
      school: db.schools[schoolIdx],
      subscription: enrichSubscription(sub, db.schools[schoolIdx]),
      historyEntry: histEntry,
      auditLog,
    });
  });

  // ================= SUPER ADMIN PLANS CRUD =================
  app.post('/api/super-admin/plans', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const body = req.body || {};
    const name = String(body.name || '').trim();
    const code = String(body.code || name.toUpperCase().replace(/[^A-Z0-9]+/g, '-')).trim();

    if (!name) {
      return res.status(400).json({ success: false, error: 'Plan name is required.' });
    }
    if (db.plans.some((p) => p.name.toLowerCase() === name.toLowerCase() || p.code === code)) {
      return res.status(409).json({
        success: false,
        error: `Subscription plan "${name}" (${code}) already exists.`,
      });
    }

    const today = toIsoDate(new Date());
    const newPlan: SubscriptionPlan = {
      id: `plan-${Date.now()}`,
      name,
      code,
      description: String(body.description || '').trim(),
      monthlyPrice: Math.max(0, Number(body.monthlyPrice || 0)),
      annualPrice: Math.max(0, Number(body.annualPrice || 0)),
      currency: String(body.currency || 'PKR'),
      maxStudents: Math.max(1, Number(body.maxStudents || 100)),
      maxTeachers: Math.max(1, Number(body.maxTeachers || 15)),
      maxBranches: Math.max(1, Number(body.maxBranches || 1)),
      storageLimitMb: Math.max(100, Number(body.storageLimitMb || 1024)),
      trialDays: Math.max(0, Number(body.trialDays || 14)),
      enabledModules: Array.isArray(body.enabledModules) ? body.enabledModules : ['students', 'attendance'],
      customRestrictions: String(body.customRestrictions || '').trim(),
      isActive: body.isActive ?? true,
      createdAt: today,
      updatedAt: today,
    };

    db.plans.push(newPlan);
    const auditLog = appendAuditLog({
      actorName: req.ctx!.userName,
      actorRole: 'Super Admin',
      action: `Created subscription plan "${newPlan.name}" (Max ${newPlan.maxStudents} students, ${newPlan.maxTeachers} teachers)`,
      module: 'Subscription Plans',
      ipAddress: req.ctx!.ip,
      status: 'success',
      targetType: 'plan',
      targetId: newPlan.id,
    });
    saveDb();

    return res.status(201).json({ success: true, plan: newPlan, auditLog });
  });

  app.patch('/api/super-admin/plans/:id', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const { id } = req.params;
    const idx = db.plans.findIndex((p) => p.id === id);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: 'Subscription plan not found.' });
    }
    const existing = db.plans[idx];
    const body = req.body || {};
    const updated: SubscriptionPlan = {
      ...existing,
      ...body,
      id: existing.id,
      maxStudents: body.maxStudents !== undefined ? Math.max(1, Number(body.maxStudents)) : existing.maxStudents,
      maxTeachers: body.maxTeachers !== undefined ? Math.max(1, Number(body.maxTeachers)) : existing.maxTeachers,
      maxBranches: body.maxBranches !== undefined ? Math.max(1, Number(body.maxBranches)) : existing.maxBranches,
      storageLimitMb:
        body.storageLimitMb !== undefined ? Math.max(100, Number(body.storageLimitMb)) : existing.storageLimitMb,
      monthlyPrice: body.monthlyPrice !== undefined ? Math.max(0, Number(body.monthlyPrice)) : existing.monthlyPrice,
      annualPrice: body.annualPrice !== undefined ? Math.max(0, Number(body.annualPrice)) : existing.annualPrice,
      updatedAt: toIsoDate(new Date()),
    };
    db.plans[idx] = updated;

    // Keep linked school/subscription plan names synchronized
    if (updated.name !== existing.name) {
      db.subscriptions = db.subscriptions.map((sub) =>
        sub.planId === id ? { ...sub, planName: updated.name } : sub
      );
      db.schools = db.schools.map((sch) => {
        const sub = db.subscriptions.find((s) => s.schoolId === sch.id);
        return sub?.planId === id ? { ...sch, subscriptionPlan: updated.name } : sch;
      });
    }

    const auditLog = appendAuditLog({
      actorName: req.ctx!.userName,
      actorRole: 'Super Admin',
      action: `Updated subscription plan "${updated.name}" limits & features`,
      module: 'Subscription Plans',
      ipAddress: req.ctx!.ip,
      status: 'success',
      targetType: 'plan',
      targetId: updated.id,
    });
    saveDb();

    return res.json({ success: true, plan: updated, auditLog });
  });

  app.patch('/api/super-admin/settings', requireSuperAdmin, (req: AuthedRequest, res: Response) => {
    const updates = req.body || {};
    db.platformSettings = { ...db.platformSettings, ...updates };
    const auditLog = appendAuditLog({
      actorName: req.ctx!.userName,
      actorRole: 'Super Admin',
      action: `Updated SaaS platform expiry & trial policies (${db.platformSettings.defaultExpiredAccessPolicy})`,
      module: 'Platform Settings',
      ipAddress: req.ctx!.ip,
      status: 'success',
    });
    saveDb();
    return res.json({ success: true, platformSettings: db.platformSettings, auditLog });
  });

  // ================= BACKEND SUBSCRIPTION & LIMIT ENFORCEMENT FOR TENANT MUTATIONS =================
  app.post('/api/tenants/:schoolId/enforce', requireSchoolScope, (req: AuthedRequest, res: Response) => {
    const { schoolId } = req.params;
    const { operation, currentStudentsCount, currentTeachersCount, targetModule } = req.body || {};

    const school = db.schools.find((s) => s.id === schoolId);
    if (!school) {
      return res.status(404).json({ success: false, error: 'School tenant not found.' });
    }
    const sub = findOrCreateSchoolSubscription(school);
    const plan = getPlanLimitsForSchool(school, sub, db.plans);
    const access = evaluateSchoolPortalAccess(school, sub, db.platformSettings.expiryWarningDays);

    if (access.accessMode === 'blocked') {
      return res.status(403).json({
        success: false,
        code: 'PORTAL_BLOCKED',
        error: access.alertMessage,
      });
    }

    if (access.accessMode === 'read_only' && operation !== 'read') {
      return res.status(403).json({
        success: false,
        code: 'SUBSCRIPTION_READ_ONLY',
        error: 'Subscription expired (Read-Only Policy): Writing or modifying records is disabled until renewal.',
      });
    }

    if (targetModule && plan && !plan.enabledModules.includes(targetModule)) {
      return res.status(403).json({
        success: false,
        code: 'MODULE_NOT_IN_PLAN',
        error: `The "${targetModule}" module is not included in your ${plan.name} plan. Contact Super Admin to upgrade.`,
      });
    }

    if (operation === 'create_student' && plan) {
      const count = Number(currentStudentsCount ?? school.studentsCount);
      if (count >= plan.maxStudents) {
        appendAuditLog({
          actorName: req.ctx!.userName,
          actorRole: req.ctx!.role,
          action: `Blocked student creation: ${school.name} reached ${plan.name} limit (${plan.maxStudents} students)`,
          module: 'Plan Limit Enforcement',
          ipAddress: req.ctx!.ip,
          status: 'warning',
          schoolId,
          schoolName: school.name,
        });
        saveDb();
        return res.status(403).json({
          success: false,
          code: 'STUDENT_LIMIT_REACHED',
          error: `Student limit reached (${count}/${plan.maxStudents}) on ${plan.name} plan. Upgrade subscription to add more students.`,
        });
      }
    }

    if (operation === 'create_teacher' && plan) {
      const count = Number(currentTeachersCount ?? school.teachersCount);
      if (count >= plan.maxTeachers) {
        appendAuditLog({
          actorName: req.ctx!.userName,
          actorRole: req.ctx!.role,
          action: `Blocked teacher creation: ${school.name} reached ${plan.name} limit (${plan.maxTeachers} teachers)`,
          module: 'Plan Limit Enforcement',
          ipAddress: req.ctx!.ip,
          status: 'warning',
          schoolId,
          schoolName: school.name,
        });
        saveDb();
        return res.status(403).json({
          success: false,
          code: 'TEACHER_LIMIT_REACHED',
          error: `Faculty limit reached (${count}/${plan.maxTeachers}) on ${plan.name} plan. Upgrade subscription to add more staff.`,
        });
      }
    }

    return res.json({
      success: true,
      accessMode: access.accessMode,
      planName: plan?.name,
    });
  });

  app.patch('/api/tenants/:schoolId/settings', requireSchoolScope, (req: AuthedRequest, res: Response) => {
    const { schoolId } = req.params;
    const idx = db.schools.findIndex((s) => s.id === schoolId);
    if (idx === -1) {
      return res.status(404).json({ success: false, error: 'School not found.' });
    }
    const school = db.schools[idx];
    const sub = findOrCreateSchoolSubscription(school);
    const access = evaluateSchoolPortalAccess(school, sub, db.platformSettings.expiryWarningDays);
    if (req.ctx!.role !== 'super-admin' && (access.accessMode === 'blocked' || access.accessMode === 'read_only')) {
      return res.status(403).json({
        success: false,
        error: 'Portal settings cannot be modified while subscription is expired or restricted.',
      });
    }

    // Prevent tenant admins from overriding Super-Admin-only governance fields
    const {
      status: _ignoreStatus,
      subscriptionPlan: _ignorePlan,
      deletedAt: _ignoreDeleted,
      ...safeUpdates
    } = req.body || {};

    db.schools[idx] = { ...school, ...safeUpdates, id: school.id };
    appendAuditLog({
      actorName: req.ctx!.userName,
      actorRole: req.ctx!.role,
      action: `Updated institution settings & branding for ${school.name}`,
      module: 'School Settings',
      ipAddress: req.ctx!.ip,
      status: 'success',
      schoolId: school.id,
      schoolName: school.name,
    });
    saveDb();
    return res.json({ success: true, school: db.schools[idx] });
  });

  app.post('/api/tenants/:schoolId/audit', requireSchoolScope, (req: AuthedRequest, res: Response) => {
    const { schoolId } = req.params;
    const school = db.schools.find((s) => s.id === schoolId);
    const { action, module, status = 'success', targetType, targetId, details } = req.body || {};
    const log = appendAuditLog({
      actorName: req.ctx!.userName,
      actorRole: req.ctx!.role,
      action: String(action || 'Workspace activity'),
      module: String(module || 'School Operations'),
      ipAddress: req.ctx!.ip,
      status,
      schoolId,
      schoolName: school?.name,
      targetType,
      targetId,
      details,
    });
    saveDb();
    return res.status(201).json({ success: true, auditLog: log });
  });

  // Vite dev middleware or static dist serving
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Al Miftah Academy SaaS Server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SaaS server:', err);
  process.exit(1);
});
