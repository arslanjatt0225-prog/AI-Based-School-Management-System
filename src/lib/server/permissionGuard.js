import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import {
  getMongoDb,
  getMongoSchoolById,
  enforceMongoTenantOperation,
  appendMongoAuditLog,
  cleanDoc,
} from '@/lib/mongodb/repo';
import { requireAuth, isPrimaryMainAdminEmail, ROLE_LABELS } from '@/lib/server/auth';
import { safeString } from '@/lib/mongodb/tenantScope';
import {
  ALL_MODULE_KEYS,
  SYSTEM_MODULES,
  MODULE_MAP,
  SCHOOL_CONFIGURABLE_ROLES,
  buildDefaultRolePermissions,
  sanitizePermissionsMatrix,
  hasEffectivePermission,
  isRoleEligibleForModule,
} from '@/lib/permissions';

let permIndexesPromise = null;

export async function ensurePermissionIndexes() {
  if (permIndexesPromise) return permIndexesPromise;
  permIndexesPromise = (async () => {
    try {
      const db = await getMongoDb();
      await Promise.all([
        db.collection('school_feature_entitlements').createIndex(
          { schoolId: 1 },
          { unique: true, name: 'uniq_entitlement_school' }
        ),
        db.collection('role_permission_templates').createIndex(
          { schoolId: 1, role: 1, isDefault: 1 },
          { name: 'idx_perm_tpl_school_role' }
        ),
        db.collection('role_permission_templates').createIndex(
          { id: 1 },
          { unique: true, name: 'uniq_perm_tpl_id' }
        ),
        db.collection('user_permissions').createIndex(
          { schoolId: 1, userId: 1 },
          { unique: true, name: 'uniq_user_perm_school_user' }
        ),
        db.collection('permission_audit_logs').createIndex(
          { schoolId: 1, createdAt: -1 },
          { name: 'idx_perm_audit_school_date' }
        ),
      ]);
    } catch {
      permIndexesPromise = null;
    }
  })();
  return permIndexesPromise;
}

export async function getSchoolFeatureEntitlement(schoolId) {
  await ensurePermissionIndexes();
  if (!schoolId) {
    return {
      id: '',
      schoolId: '',
      enabledModules: [...ALL_MODULE_KEYS],
      disabledModules: [],
      moduleConfigs: {},
      hasExplicitConfig: false,
      updatedAt: null,
      updatedBy: '',
      updatedByName: '',
    };
  }
  const db = await getMongoDb();
  const doc = await db.collection('school_feature_entitlements').findOne({ schoolId });
  if (!doc) {
    return {
      id: `ent-${schoolId}`,
      schoolId,
      enabledModules: [...ALL_MODULE_KEYS],
      disabledModules: [],
      moduleConfigs: {},
      hasExplicitConfig: false,
      updatedAt: null,
      updatedBy: '',
      updatedByName: '',
    };
  }
  const validSet = new Set(ALL_MODULE_KEYS);
  const enabledSet = new Set(
    (Array.isArray(doc.enabledModules) ? doc.enabledModules : []).filter((k) => validSet.has(k))
  );
  const enabledModules = ALL_MODULE_KEYS.filter((k) => enabledSet.has(k));
  const disabledModules = ALL_MODULE_KEYS.filter((k) => !enabledSet.has(k));
  const cleaned = cleanDoc(doc);
  return {
    ...cleaned,
    schoolId,
    enabledModules,
    disabledModules,
    moduleConfigs: cleaned.moduleConfigs || {},
    hasExplicitConfig: true,
  };
}

export async function recordPermissionAudit({
  schoolId,
  schoolName = '',
  actorCtx,
  targetUserId = '',
  targetUserName = '',
  targetRole = '',
  changedModule,
  actionType,
  previousPermission = null,
  newPermission = null,
  summary = '',
}) {
  await ensurePermissionIndexes();
  const db = await getMongoDb();
  const now = new Date().toISOString();
  const id = `paud-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
  const doc = {
    id,
    schoolId: String(schoolId || 'platform'),
    schoolName: String(schoolName || ''),
    actorId: String(actorCtx?.userId || 'system'),
    actorName: String(actorCtx?.userName || actorCtx?.email || 'System'),
    actorRole: String(actorCtx?.role || 'system'),
    targetUserId: String(targetUserId || ''),
    targetUserName: String(targetUserName || ''),
    targetRole: String(targetRole || ''),
    changedModule: String(changedModule || 'all'),
    actionType: String(actionType || 'update'),
    previousPermission: previousPermission ?? null,
    newPermission: newPermission ?? null,
    summary: String(summary || ''),
    createdAt: now,
  };
  await db.collection('permission_audit_logs').insertOne(doc);

  await appendMongoAuditLog({
    schoolId: doc.schoolId,
    schoolName: doc.schoolName,
    actorId: doc.actorId,
    actorName: doc.actorName,
    actorRole: ROLE_LABELS[doc.actorRole] || doc.actorRole,
    action: doc.summary || `${doc.actionType} (${doc.changedModule})`,
    module: 'Permissions & Access',
    targetType: doc.targetUserId ? 'user_permission' : 'school_feature_entitlement',
    targetId: doc.targetUserId || doc.schoolId,
    details: doc.summary,
    ipAddress: actorCtx?.ip || '',
  });

  return cleanDoc(doc);
}

/**
 * Main Admin updates per-school feature availability.
 * IMPORTANT: Never overwrites or deletes existing UserPermission documents.
 */
export async function updateSchoolFeatureEntitlement({
  schoolId,
  schoolName = '',
  enabledModules,
  moduleConfigs = null,
  actorCtx,
}) {
  await ensurePermissionIndexes();
  const db = await getMongoDb();
  const prev = await getSchoolFeatureEntitlement(schoolId);
  const validSet = new Set(ALL_MODULE_KEYS);
  const nextEnabledSet = new Set(
    (Array.isArray(enabledModules) ? enabledModules : []).filter((k) => validSet.has(k))
  );
  const nextEnabled = ALL_MODULE_KEYS.filter((k) => nextEnabledSet.has(k));
  const nextDisabled = ALL_MODULE_KEYS.filter((k) => !nextEnabledSet.has(k));
  const now = new Date().toISOString();

  const updatedDoc = {
    id: prev.id || `ent-${schoolId}`,
    schoolId,
    enabledModules: nextEnabled,
    disabledModules: nextDisabled,
    moduleConfigs: moduleConfigs && typeof moduleConfigs === 'object' ? moduleConfigs : prev.moduleConfigs || {},
    updatedBy: String(actorCtx?.userId || ''),
    updatedByName: String(actorCtx?.userName || actorCtx?.email || ''),
    updatedAt: now,
  };

  await db.collection('school_feature_entitlements').updateOne(
    { schoolId },
    {
      $set: updatedDoc,
      $setOnInsert: { createdAt: now },
    },
    { upsert: true }
  );

  const prevSet = new Set(prev.enabledModules);
  const added = nextEnabled.filter((k) => !prevSet.has(k));
  const removed = prev.enabledModules.filter((k) => !nextEnabledSet.has(k));

  await recordPermissionAudit({
    schoolId,
    schoolName,
    actorCtx,
    changedModule: added.length + removed.length === 1 ? [...added, ...removed][0] : 'multiple',
    actionType: 'school_entitlement_update',
    previousPermission: { enabledModules: prev.enabledModules },
    newPermission: { enabledModules: nextEnabled },
    summary: `Main Admin updated school modules (${nextEnabled.length}/${ALL_MODULE_KEYS.length} enabled; +${added.length} enabled, -${removed.length} disabled)`,
  });

  return {
    ...updatedDoc,
    hasExplicitConfig: true,
  };
}

export async function ensureSchoolDefaultRoleTemplates(schoolId) {
  await ensurePermissionIndexes();
  const db = await getMongoDb();
  const existing = await db.collection('role_permission_templates').find({ schoolId }).toArray();
  const existingDefaultRoles = new Set(existing.filter((t) => t.isDefault).map((t) => t.role));
  const now = new Date().toISOString();

  const toInsert = [];
  for (const role of SCHOOL_CONFIGURABLE_ROLES) {
    if (!existingDefaultRoles.has(role)) {
      toInsert.push({
        id: `ptpl-${schoolId}-${role}-default`,
        schoolId,
        name: `Default ${ROLE_LABELS[role] || role}`,
        role,
        description: `Standard school default permission template for ${ROLE_LABELS[role] || role}`,
        permissions: buildDefaultRolePermissions(role),
        isDefault: true,
        updatedBy: 'system',
        createdAt: now,
        updatedAt: now,
      });
    }
  }
  if (toInsert.length > 0) {
    try {
      await db.collection('role_permission_templates').insertMany(toInsert, { ordered: false });
    } catch {
      // Ignore concurrent seed race
    }
    return (await db.collection('role_permission_templates').find({ schoolId }).toArray()).map(cleanDoc);
  }
  return existing.map(cleanDoc);
}

/**
 * Resolve linked student IDs for a parent account strictly inside their school.
 */
export async function resolveParentLinkedStudentIds(db, schoolId, userDoc, fallbackEmail = '') {
  if (!schoolId || !userDoc) return [];
  const ids = new Set();
  if (Array.isArray(userDoc.linkedStudentIds)) {
    for (const sid of userDoc.linkedStudentIds) {
      if (sid && typeof sid === 'string') ids.add(sid.trim());
    }
  }
  if (userDoc.linkedEntityId && typeof userDoc.linkedEntityId === 'string') {
    ids.add(userDoc.linkedEntityId.trim());
  }
  const email = String(userDoc.email || fallbackEmail || '').trim().toLowerCase();
  const queryOr = [];
  if (ids.size > 0) queryOr.push({ id: { $in: Array.from(ids) } });
  if (email) {
    queryOr.push({ guardianEmail: email });
    queryOr.push({ fatherEmail: email });
    queryOr.push({ parentEmail: email });
  }
  if (queryOr.length === 0) return [];
  const matchedStudents = await db
    .collection('students')
    .find({ schoolId, $or: queryOr }, { projection: { id: 1 } })
    .toArray();
  const finalIds = new Set(matchedStudents.map((s) => s.id));
  // Keep explicit linkedStudentIds if they exist in that school
  return Array.from(finalIds);
}

/**
 * Compute authoritative effective permissions for any user from MongoDB on every request.
 */
export async function getEffectiveUserPermissions({ userId, role, schoolId, userDoc = null }) {
  await ensurePermissionIndexes();
  const db = await getMongoDb();

  if (role === 'super-admin') {
    return {
      schoolEnabledModules: [...ALL_MODULE_KEYS],
      schoolDisabledModules: [],
      effectivePermissions: buildDefaultRolePermissions('super-admin'),
      rawUserPermissions: null,
      templateId: '',
      restricted: false,
      hasExplicitUserOverride: false,
      linkedStudentIds: [],
    };
  }

  const [entitlement, userPermDoc, templates, resolvedUserDoc] = await Promise.all([
    getSchoolFeatureEntitlement(schoolId),
    userId ? db.collection('user_permissions').findOne({ schoolId, userId }) : null,
    db.collection('role_permission_templates').find({ schoolId, role }).toArray(),
    userDoc || (userId ? db.collection('users').findOne({ id: userId }, { projection: { passwordHash: 0 } }) : null),
  ]);

  const schoolEnabledModules = entitlement.enabledModules;
  const schoolDisabledModules = entitlement.disabledModules;

  // Determine user's base permission matrix:
  // 1) Explicit UserPermission doc
  // 2) Referenced template or school default template for role
  // 3) System conservative role default
  let basePermissions = null;
  let templateId = userPermDoc?.templateId || resolvedUserDoc?.permissionTemplateId || '';

  if (userPermDoc?.permissions && typeof userPermDoc.permissions === 'object') {
    basePermissions = userPermDoc.permissions;
  } else {
    const matchedTpl =
      (templateId && templates.find((t) => t.id === templateId)) ||
      templates.find((t) => t.isDefault) ||
      null;
    if (matchedTpl?.permissions) {
      basePermissions = matchedTpl.permissions;
      templateId = matchedTpl.id;
    } else {
      basePermissions = buildDefaultRolePermissions(role);
    }
  }

  // Intersect strictly with Gate 1 (schoolEnabledModules) & Gate 2 (role eligibility)
  const effectivePermissions = sanitizePermissionsMatrix(
    basePermissions,
    role,
    schoolEnabledModules
  );

  let linkedStudentIds = [];
  if (role === 'parent' && resolvedUserDoc) {
    linkedStudentIds = await resolveParentLinkedStudentIds(db, schoolId, resolvedUserDoc);
  }

  // Count whether user is restricted compared to role default on enabled modules
  const roleDefaultOnSchool = sanitizePermissionsMatrix(
    buildDefaultRolePermissions(role),
    role,
    schoolEnabledModules
  );
  let restricted = Boolean(userPermDoc?.restricted);
  if (!restricted) {
    for (const modKey of schoolEnabledModules) {
      if (!isRoleEligibleForModule(role, modKey)) continue;
      if (roleDefaultOnSchool[modKey]?.view && !effectivePermissions[modKey]?.view) {
        restricted = true;
        break;
      }
    }
  }

  return {
    schoolEnabledModules,
    schoolDisabledModules,
    effectivePermissions,
    rawUserPermissions: userPermDoc ? cleanDoc(userPermDoc) : null,
    templateId,
    restricted,
    hasExplicitUserOverride: Boolean(userPermDoc),
    linkedStudentIds,
  };
}

/**
 * Primary server-side 4-Gate RBAC + Feature Entitlement + Tenant Isolation Guard.
 */
export async function requireModulePermission(
  request,
  {
    moduleKey,
    action = 'view',
    targetSchoolId = null,
    tenantOp = 'read',
    allowSelfRoles = null,
  } = {}
) {
  const { ctx, errorResponse } = requireAuth(request);
  if (errorResponse) return { errorResponse };

  const db = await getMongoDb();
  const userDoc = await db.collection('users').findOne(
    { id: ctx.userId },
    { projection: { passwordHash: 0 } }
  );
  if (!userDoc || userDoc.isActive === false) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: 'Account is inactive or not found.' },
        { status: 403 }
      ),
    };
  }

  const liveRole = userDoc.role || ctx.role;
  const liveSchoolId = userDoc.schoolId || ctx.schoolId;

  const isVerifiedMainAdmin =
    liveRole === 'super-admin' &&
    isPrimaryMainAdminEmail(userDoc.email || ctx.email) &&
    ctx.authMode !== 'preview';

  if (liveRole === 'super-admin' && !isVerifiedMainAdmin) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: 'Forbidden: Unauthorized Main Admin session.' },
        { status: 403 }
      ),
    };
  }

  const reqSchoolId = targetSchoolId ? safeString(targetSchoolId, 64) : '';
  if (!isVerifiedMainAdmin && reqSchoolId && reqSchoolId !== liveSchoolId) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: 'Cross-tenant access denied. You can only access your own school workspace.' },
        { status: 403 }
      ),
    };
  }

  const authoritativeSchoolId = isVerifiedMainAdmin ? reqSchoolId || null : liveSchoolId;

  if (!isVerifiedMainAdmin) {
    if (!authoritativeSchoolId || authoritativeSchoolId === 'platform') {
      return {
        errorResponse: NextResponse.json(
          { success: false, error: 'No school tenant is assigned to your account.' },
          { status: 403 }
        ),
      };
    }
    const accessCheck = await enforceMongoTenantOperation(authoritativeSchoolId, tenantOp, liveRole);
    if (!accessCheck.allowed) {
      return {
        errorResponse: NextResponse.json(
          {
            success: false,
            code: accessCheck.code,
            error: accessCheck.error,
            contactPhone: accessCheck.contactPhone,
            whatsappUrl: accessCheck.whatsappUrl,
          },
          { status: accessCheck.status || 403 }
        ),
      };
    }
  } else if (authoritativeSchoolId && authoritativeSchoolId !== 'platform') {
    const school = await getMongoSchoolById(authoritativeSchoolId);
    if (!school || school.status === 'deleted') {
      return {
        errorResponse: NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 }),
      };
    }
  }

  const permState = await getEffectiveUserPermissions({
    userId: userDoc.id,
    role: liveRole,
    schoolId: authoritativeSchoolId || 'platform',
    userDoc,
  });

  if (!isVerifiedMainAdmin && moduleKey) {
    // Gate 1: Main Admin school entitlement
    if (!permState.schoolEnabledModules.includes(moduleKey)) {
      const modLabel = MODULE_MAP[moduleKey]?.label || moduleKey;
      return {
        errorResponse: NextResponse.json(
          {
            success: false,
            code: 'MODULE_DISABLED_FOR_SCHOOL',
            moduleKey,
            action,
            error: `Access blocked: "${modLabel}" has been disabled for your school by the Main Admin.`,
          },
          { status: 403 }
        ),
      };
    }

    // Gate 2 & 3: Role eligibility + School Admin user permission
    const allowedByPerm = hasEffectivePermission(
      permState.effectivePermissions,
      moduleKey,
      action,
      liveRole
    );
    const allowedSelfFallback = Array.isArray(allowSelfRoles) && allowSelfRoles.includes(liveRole);
    if (!allowedByPerm && !allowedSelfFallback) {
      const modLabel = MODULE_MAP[moduleKey]?.label || moduleKey;
      return {
        errorResponse: NextResponse.json(
          {
            success: false,
            code: 'PERMISSION_DENIED',
            moduleKey,
            action,
            error: `Permission denied: You do not have "${action}" access to "${modLabel}".`,
          },
          { status: 403 }
        ),
      };
    }
  }

  return {
    ctx: { ...ctx, role: liveRole, schoolId: liveSchoolId },
    schoolId: authoritativeSchoolId,
    isSuperAdmin: isVerifiedMainAdmin,
    userDoc: cleanDoc(userDoc),
    ...permState,
  };
}

/**
 * Filter a collection of records strictly to a parent's linked children.
 */
export function filterRecordsForParent(records, linkedStudentIds, { idField = 'studentId' } = {}) {
  const allowedSet = new Set(Array.isArray(linkedStudentIds) ? linkedStudentIds : []);
  if (allowedSet.size === 0) return [];
  return (Array.isArray(records) ? records : []).filter((r) => {
    const val = r?.[idField];
    return val && allowedSet.has(String(val));
  });
}
