// Session auth token kept strictly in JavaScript memory (never in localStorage/sessionStorage)
let authToken = null;
let authUserState = null;
let adminConfiguredFlag = false;
let activeSessionContext = {
  role: 'school-admin',
  userId: 'usr-admin-1',
  userName: 'Dr. Shahida Parveen',
  schoolId: 'sch-1',
};

let pendingPreviewPromise = null;

export function setAuthToken(token, user = null) {
  authToken = token || null;
  if (user !== undefined) {
    authUserState = user;
  }
}

export function getAuthToken() {
  return authToken;
}

export function getAuthUser() {
  return authUserState;
}

export function clearAuthToken() {
  authToken = null;
  authUserState = null;
}

export function setAdminConfigured(val) {
  adminConfiguredFlag = Boolean(val);
}

export function getAdminConfigured() {
  return adminConfiguredFlag;
}

export function setApiSessionContext(ctx) {
  activeSessionContext = { ...activeSessionContext, ...ctx };
}

export function getApiSessionContext() {
  return activeSessionContext;
}

export async function ensurePreviewSession(role, schoolId, { forceRefresh = false } = {}) {
  const targetRole = role || activeSessionContext.role || 'school-admin';
  const targetSchoolId = schoolId || activeSessionContext.schoolId || 'sch-1';

  if (
    !forceRefresh &&
    authToken &&
    authUserState?.role === targetRole &&
    authUserState?.schoolId === targetSchoolId
  ) {
    return { ok: true, token: authToken, user: authUserState };
  }

  if (adminConfiguredFlag && authToken) {
    return { ok: true, token: authToken, user: authUserState };
  }

  if (pendingPreviewPromise && !forceRefresh) {
    return pendingPreviewPromise;
  }

  pendingPreviewPromise = (async () => {
    try {
      const res = await fetch('/api/auth/preview-session', {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ role: targetRole, schoolId: targetSchoolId }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.token) {
        authToken = json.token;
        authUserState = json.user || null;
        adminConfiguredFlag = false;
        return { ok: true, token: json.token, user: json.user };
      }
      if (res.status === 403) {
        adminConfiguredFlag = true;
      }
      return { ok: false, status: res.status, error: json.error || 'Preview session unavailable' };
    } catch (err) {
      return { ok: false, status: 0, error: err?.message || 'Network error' };
    } finally {
      pendingPreviewPromise = null;
    }
  })();

  return pendingPreviewPromise;
}

export async function apiRequest(url, options = {}, overrideCtx = {}) {
  const headers = {
    'Content-Type': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
    ...(options.headers || {}),
  };

  if (authToken && !headers.Authorization) {
    headers.Authorization = `Bearer ${authToken}`;
  }

  try {
    let res = await fetch(url, {
      ...options,
      credentials: 'same-origin',
      headers,
    });

    // If unauthenticated and not an auth endpoint, try one automatic first-run preview session
    if (
      res.status === 401 &&
      !url.startsWith('/api/auth/') &&
      !url.startsWith('/api/public/') &&
      !adminConfiguredFlag
    ) {
      const role = overrideCtx.role || activeSessionContext.role;
      const schoolId = overrideCtx.schoolId || activeSessionContext.schoolId;
      const preview = await ensurePreviewSession(role, schoolId, { forceRefresh: true });
      if (preview.ok && preview.token) {
        headers.Authorization = `Bearer ${preview.token}`;
        res = await fetch(url, {
          ...options,
          credentials: 'same-origin',
          headers,
        });
      }
    }

    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        data: json,
        error: json?.error || `Request failed (${res.status})`,
      };
    }
    return { ok: true, status: res.status, data: json };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: err instanceof Error ? err.message : 'Network connection error',
    };
  }
}
