import type { RoleType } from '../types';

export interface SessionHeaderContext {
  role: RoleType;
  userId: string;
  userName: string;
  schoolId: string;
}

let activeSessionContext: SessionHeaderContext = {
  role: 'school-admin',
  userId: 'usr-admin-1',
  userName: 'Dr. Shahida Parveen',
  schoolId: 'sch-1',
};

export function setApiSessionContext(ctx: SessionHeaderContext) {
  activeSessionContext = { ...ctx };
}

export function getApiSessionContext(): SessionHeaderContext {
  return activeSessionContext;
}

export async function apiRequest<T = any>(
  url: string,
  options: RequestInit = {},
  overrideCtx?: Partial<SessionHeaderContext>
): Promise<{ ok: boolean; status: number; data?: T; error?: string }> {
  const ctx = { ...activeSessionContext, ...overrideCtx };
  try {
    const res = await fetch(url, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        'x-user-role': ctx.role,
        'x-user-id': ctx.userId,
        'x-user-name': ctx.userName,
        'x-school-id': ctx.schoolId,
        ...(options.headers || {}),
      },
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        status: res.status,
        data: json,
        error: json?.error || `Request failed (${res.status})`,
      };
    }
    return { ok: true, status: res.status, data: json as T };
  } catch (err) {
    return {
      ok: false,
      status: 0,
      error: err instanceof Error ? err.message : 'Network connection error',
    };
  }
}
