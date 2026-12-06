/**
 * Multi-tenant isolation, RBAC, NoSQL operator sanitization, and pagination helpers.
 * Guarantees every non-super-admin query is strictly bound to actor.schoolId.
 */

export function escapeRegex(value) {
  return String(value ?? '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Recursively strips keys beginning with `$` or containing `.` to block
 * NoSQL operator injection (e.g. { "$gt": "" }, { "$ne": null }).
 */
export function sanitizePayload(input) {
  if (input === null || input === undefined) return input;
  if (Array.isArray(input)) return input.map((item) => sanitizePayload(item));
  if (typeof input === 'object' && !(input instanceof Date)) {
    const clean = {};
    for (const [key, value] of Object.entries(input)) {
      if (key.startsWith('$') || key.includes('.') || key === '__proto__' || key === 'constructor' || key === 'prototype') {
        continue;
      }
      clean[key] = sanitizePayload(value);
    }
    return clean;
  }
  return input;
}

export function safeString(value, maxLen = 200) {
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return String(value).trim().slice(0, maxLen);
}

/**
 * Wraps any MongoDB filter with strict tenant schoolId isolation.
 * Non-super-admin users can NEVER override schoolId via query params or body.
 */
export function withSchoolScope(actor, baseFilter = {}, requestedSchoolId = '') {
  if (!actor || !actor.role) {
    throw new Error('Unauthorized: missing authenticated actor');
  }

  const sanitized = sanitizePayload(baseFilter) || {};
  delete sanitized.schoolId;

  if (actor.role === 'super-admin') {
    const targetSchool = safeString(requestedSchoolId, 64);
    if (targetSchool && targetSchool !== 'all') {
      return { ...sanitized, schoolId: targetSchool };
    }
    return sanitized;
  }

  const tenantId = safeString(actor.schoolId, 64);
  if (!tenantId) {
    throw new Error('Forbidden: actor has no assigned schoolId');
  }

  return { ...sanitized, schoolId: tenantId };
}

export function resolveWriteSchoolId(actor, requestedSchoolId = '') {
  if (!actor || !actor.role) {
    throw new Error('Unauthorized: missing authenticated actor');
  }
  if (actor.role === 'super-admin') {
    const target = safeString(requestedSchoolId || actor.schoolId, 64);
    if (!target) throw new Error('schoolId is required');
    return target;
  }
  const tenantId = safeString(actor.schoolId, 64);
  if (!tenantId) throw new Error('Forbidden: actor has no assigned schoolId');
  return tenantId;
}

export function hasAllowedRole(actor, allowedRoles = []) {
  if (!actor || !actor.role) return false;
  if (!Array.isArray(allowedRoles) || allowedRoles.length === 0) return true;
  return allowedRoles.includes(actor.role);
}

/**
 * Builds safe pagination & allow-listed Mongoose sort options from URLSearchParams.
 */
export function buildMongoPagination(searchParams, allowedSortFields = ['createdAt'], defaultSort = 'createdAt') {
  const rawPage = Number.parseInt(searchParams.get('page') || '1', 10);
  const rawLimit = Number.parseInt(searchParams.get('limit') || '50', 10);
  const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit > 0 ? Math.min(rawLimit, 200) : 50;
  const skip = (page - 1) * limit;

  const requestedSort = safeString(searchParams.get('sortBy') || defaultSort, 64);
  const sortField = allowedSortFields.includes(requestedSort) ? requestedSort : defaultSort;
  const dir = String(searchParams.get('sortDir') || 'desc').toLowerCase() === 'asc' ? 1 : -1;

  return {
    page,
    limit,
    skip,
    sort: { [sortField]: dir },
  };
}
