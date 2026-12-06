import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import { getDb } from './db';

export const VALID_ROLES = [
  'super-admin',
  'school-admin',
  'teacher',
  'accountant',
  'receptionist',
  'student',
];

const SESSION_COOKIE_NAME = 'sp_session';

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, originalHex] = parts;
  const derivedBuf = crypto.scryptSync(String(password), salt, 64);
  const originalBuf = Buffer.from(originalHex, 'hex');
  if (derivedBuf.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, originalBuf);
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

export function getClientIp(request) {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return request.headers.get('x-real-ip') || '127.0.0.1';
}

export function isAdminPasswordConfigured(db = getDb()) {
  if (process.env.SUPER_ADMIN_PASSWORD?.trim() || process.env.ADMIN_PASSCODE?.trim()) {
    return true;
  }
  const row = db
    .prepare("SELECT COUNT(*) AS count FROM users WHERE role IN ('super-admin', 'school-admin') AND password_hash IS NOT NULL")
    .get();
  return Number(row?.count || 0) > 0;
}

export function createSession(user, { rememberMe = false, authMode = 'password' } = {}) {
  const db = getDb();
  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = hashToken(rawToken);
  const ttlMs = rememberMe ? 7 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000;
  const expiresAt = new Date(Date.now() + ttlMs).toISOString();
  const createdAt = new Date().toISOString();

  db.prepare(`
    INSERT INTO sessions (token_hash, user_id, role, school_id, user_name, email, auth_mode, expires_at, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    tokenHash,
    user.id,
    user.role,
    user.school_id || user.schoolId || 'sch-1',
    user.full_name || user.fullName || 'Portal User',
    user.email,
    authMode,
    expiresAt,
    createdAt
  );

  // Opportunistic expired session cleanup
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(createdAt);

  return { token: rawToken, expiresAt, maxAgeSeconds: Math.floor(ttlMs / 1000) };
}

export function revokeSession(rawToken) {
  if (!rawToken) return;
  const db = getDb();
  db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(rawToken));
}

export function extractBearerToken(request) {
  const auth = request.headers.get('authorization') || '';
  if (auth.startsWith('Bearer ')) {
    const token = auth.slice(7).trim();
    if (token) return { token, source: 'bearer' };
  }
  const cookieHeader = request.headers.get('cookie') || '';
  const match = cookieHeader
    .split(';')
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${SESSION_COOKIE_NAME}=`));
  if (match) {
    const token = decodeURIComponent(match.slice(SESSION_COOKIE_NAME.length + 1));
    if (token) return { token, source: 'cookie' };
  }
  return null;
}

function isCsrfSafeForCookie(request) {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;
  if (request.headers.get('x-requested-with')) return true;
  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  if (origin && host) {
    try {
      const parsed = new URL(origin);
      return parsed.host === host;
    } catch {
      return false;
    }
  }
  return false;
}

export function getAuthContext(request) {
  const db = getDb();
  const extracted = extractBearerToken(request);
  const ip = getClientIp(request);

  if (extracted) {
    if (extracted.source === 'cookie' && !isCsrfSafeForCookie(request)) {
      return { authenticated: false, csrfRejected: true, ip };
    }
    const row = db
      .prepare(`
        SELECT s.*, u.is_active
        FROM sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ?
      `)
      .get(hashToken(extracted.token));

    if (row && Number(row.is_active) === 1 && row.expires_at > new Date().toISOString()) {
      return {
        authenticated: true,
        token: extracted.token,
        source: extracted.source,
        userId: row.user_id,
        role: row.role,
        schoolId: row.school_id,
        userName: row.user_name,
        email: row.email,
        authMode: row.auth_mode,
        ip,
      };
    }
  }

  return { authenticated: false, ip };
}

export function requireAuth(request) {
  const ctx = getAuthContext(request);
  if (ctx.csrfRejected) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: 'Cross-site request blocked. Include X-Requested-With or Bearer token.' },
        { status: 403 }
      ),
    };
  }
  if (!ctx.authenticated) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: 'Authentication required. Please sign in to continue.' },
        { status: 401 }
      ),
    };
  }
  return { ctx };
}

export function requireRole(request, allowedRoles) {
  const { ctx, errorResponse } = requireAuth(request);
  if (errorResponse) return { errorResponse };
  if (!allowedRoles.includes(ctx.role)) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: `Forbidden: requires one of [${allowedRoles.join(', ')}].` },
        { status: 403 }
      ),
    };
  }
  return { ctx };
}

export function requireSuperAdmin(request) {
  return requireRole(request, ['super-admin']);
}

export function requireSchoolScope(request, targetSchoolId, allowedRoles = VALID_ROLES) {
  const { ctx, errorResponse } = requireRole(request, allowedRoles);
  if (errorResponse) return { errorResponse };
  if (ctx.role !== 'super-admin' && targetSchoolId && ctx.schoolId !== targetSchoolId) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: 'Cross-tenant access denied. You can only access your own school workspace.' },
        { status: 403 }
      ),
    };
  }
  return { ctx, schoolId: ctx.role === 'super-admin' ? targetSchoolId || ctx.schoolId : ctx.schoolId };
}

export function attachSessionCookie(response, request, token, maxAgeSeconds) {
  const proto = request.headers.get('x-forwarded-proto') || (request.url.startsWith('https://') ? 'https' : 'http');
  if (proto === 'https') {
    response.headers.append(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    response.headers.append(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; SameSite=Lax`
    );
  }
  return response;
}

export function clearSessionCookie(response, request) {
  const proto = request.headers.get('x-forwarded-proto') || (request.url.startsWith('https://') ? 'https' : 'http');
  if (proto === 'https') {
    response.headers.append(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
    );
  } else {
    response.headers.append(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax`
    );
  }
  return response;
}

export function sanitizeUrl(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/')) return trimmed;
  if (trimmed.startsWith('data:image/png;base64,') || trimmed.startsWith('data:image/jpeg;base64,') || trimmed.startsWith('data:image/webp;base64,') || trimmed.startsWith('data:image/svg+xml')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') return trimmed;
  } catch {
    return '';
  }
  return '';
}

export function publicUserDto(row) {
  return {
    id: row.id,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    schoolId: row.school_id,
    isActive: Number(row.is_active) === 1,
    isVerified: Number(row.is_verified) === 1,
    hasPassword: Boolean(row.password_hash),
  };
}
