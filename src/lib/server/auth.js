import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { NextResponse } from 'next/server';
import { connectMongo } from '../mongodb/connection';
import { isMongoConfigured } from '../mongodb/config';

export const VALID_ROLES = [
  'super-admin',
  'school-admin',
  'principal',
  'teacher',
  'parent',
];

export const SCHOOL_ADMIN_MANAGEABLE_ROLES = ['principal', 'teacher', 'parent'];

export const ROLE_LABELS = {
  'super-admin': 'Main Admin',
  'school-admin': 'School Admin',
  principal: 'Principal',
  teacher: 'Teacher',
  parent: 'Parent',
};

export const PRIMARY_MAIN_ADMIN_EMAIL = 'arslanjatt0225@gmail.com';

export function getPrimaryMainAdminEmail() {
  return String(process.env.MAIN_ADMIN_EMAIL || PRIMARY_MAIN_ADMIN_EMAIL).trim().toLowerCase();
}

export function isPrimaryMainAdminEmail(email) {
  const normalized = String(email || '').trim().toLowerCase();
  return Boolean(normalized) && normalized === getPrimaryMainAdminEmail();
}

const SESSION_COOKIE_NAME = 'sp_session';
const BCRYPT_ROUNDS = 12;

let ephemeralJwtSecret = null;

function getJwtSecret() {
  const configured = String(process.env.JWT_SECRET || '').trim();
  if (configured.length >= 16) return configured;
  if (!ephemeralJwtSecret) {
    ephemeralJwtSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralJwtSecret;
}

// In-memory revocation set for instant logout even on stateless JWTs
const revokedJtis = globalThis.__schoolproRevokedJtis || new Set();
if (!globalThis.__schoolproRevokedJtis) {
  globalThis.__schoolproRevokedJtis = revokedJtis;
}

export function hashPassword(password) {
  const pwd = String(password || '');
  return bcrypt.hashSync(pwd, BCRYPT_ROUNDS);
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || typeof storedHash !== 'string') return false;
  if (storedHash.startsWith('$2a$') || storedHash.startsWith('$2b$') || storedHash.startsWith('$2y$')) {
    return bcrypt.compareSync(String(password), storedHash);
  }
  // Backward compatibility with legacy scrypt hashes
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

export function isAdminPasswordConfigured(db) {
  if (
    process.env.MAIN_ADMIN_INITIAL_PASSWORD?.trim() ||
    process.env.SUPER_ADMIN_PASSWORD?.trim() ||
    process.env.ADMIN_PASSCODE?.trim()
  ) {
    return true;
  }
  if (db && typeof db.prepare === 'function') {
    const row = db
      .prepare("SELECT COUNT(*) AS count FROM users WHERE role IN ('super-admin', 'school-admin') AND password_hash IS NOT NULL")
      .get();
    return Number(row?.count || 0) > 0;
  }
  return false;
}

/**
 * Issues a signed HS256 JWT (for HTTP-only cookie + Bearer transport)
 * and persists the hashed session record in MongoDB Atlas.
 */
export function createSession(user, { rememberMe = false, authMode = 'password', _skipPersist = false } = {}) {
  const ttlMs = rememberMe ? 30 * 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000;
  const maxAgeSeconds = Math.floor(ttlMs / 1000);
  const expiresAtDate = new Date(Date.now() + ttlMs);
  const expiresAt = expiresAtDate.toISOString();
  const createdAt = new Date().toISOString();
  const jti = crypto.randomUUID();
  const schoolId = user.schoolId || user.school_id || 'sch-1';
  const userName = user.fullName || user.full_name || user.name || 'Portal User';

  const token = jwt.sign(
    {
      sub: String(user.id),
      role: String(user.role),
      schoolId: String(schoolId),
      userName: String(userName),
      email: String(user.email || ''),
      authMode: String(authMode || 'password'),
      jti,
    },
    getJwtSecret(),
    {
      algorithm: 'HS256',
      expiresIn: maxAgeSeconds,
      issuer: 'schoolpro-saas',
    }
  );

  // Persist hashed session asynchronously to MongoDB Atlas (TTL auto-expires)
  if (!_skipPersist && isMongoConfigured()) {
    const tokenHash = hashToken(token);
    connectMongo()
      .then((conn) =>
        conn.connection.db.collection('sessions').updateOne(
          { tokenHash },
          {
            $set: {
              id: jti,
              tokenHash,
              userId: String(user.id),
              schoolId: String(schoolId),
              role: String(user.role),
              userName: String(userName),
              email: String(user.email || ''),
              authMode: String(authMode || 'password'),
              expiresAt: expiresAtDate,
              revokedAt: null,
              createdAt,
            },
          },
          { upsert: true }
        )
      )
      .catch(() => {});
  }

  return { token, jti, expiresAt, maxAgeSeconds };
}

export async function createSessionMongo(user, opts = {}) {
  const res = createSession(user, { ...opts, _skipPersist: true });
  if (isMongoConfigured()) {
    const conn = await connectMongo();
    const tokenHash = hashToken(res.token);
    await conn.connection.db.collection('sessions').updateOne(
      { tokenHash },
      {
        $set: {
          id: res.jti,
          tokenHash,
          userId: String(user.id),
          schoolId: String(user.schoolId || user.school_id || 'sch-1'),
          role: String(user.role),
          userName: String(user.fullName || user.full_name || user.name || 'Portal User'),
          email: String(user.email || ''),
          authMode: String(opts.authMode || 'password'),
          expiresAt: new Date(res.expiresAt),
          revokedAt: null,
          createdAt: new Date().toISOString(),
        },
      },
      { upsert: true }
    );
  }
  return res;
}

export function revokeSession(rawToken) {
  if (!rawToken) return;
  try {
    const decoded = jwt.verify(rawToken, getJwtSecret(), {
      algorithms: ['HS256'],
      issuer: 'schoolpro-saas',
      ignoreExpiration: true,
    });
    if (decoded?.jti) revokedJtis.add(decoded.jti);
  } catch {
    // ignore invalid token
  }
  if (isMongoConfigured()) {
    const tokenHash = hashToken(rawToken);
    connectMongo()
      .then((conn) => conn.connection.db.collection('sessions').deleteOne({ tokenHash }))
      .catch(() => {});
  }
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

export function verifySessionCookieValue(rawToken) {
  const token = String(rawToken || '').trim();
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ['HS256'],
      issuer: 'schoolpro-saas',
    });
    if (!decoded || typeof decoded !== 'object') return null;
    if (decoded.jti && revokedJtis.has(decoded.jti)) return null;
    return {
      authenticated: true,
      userId: String(decoded.sub || ''),
      role: String(decoded.role || ''),
      schoolId: String(decoded.schoolId || ''),
    };
  } catch {
    return null;
  }
}

export function getAuthContext(request) {
  const extracted = extractBearerToken(request);
  const ip = getClientIp(request);

  if (extracted) {
    if (extracted.source === 'cookie' && !isCsrfSafeForCookie(request)) {
      return { authenticated: false, csrfRejected: true, ip };
    }
    try {
      const decoded = jwt.verify(extracted.token, getJwtSecret(), {
        algorithms: ['HS256'],
        issuer: 'schoolpro-saas',
      });
      if (decoded && decoded.sub && decoded.role && !revokedJtis.has(decoded.jti)) {
        return {
          authenticated: true,
          token: extracted.token,
          jti: decoded.jti,
          source: extracted.source,
          userId: String(decoded.sub),
          role: String(decoded.role),
          schoolId: String(decoded.schoolId || 'sch-1'),
          userName: String(decoded.userName || 'Portal User'),
          email: String(decoded.email || ''),
          authMode: String(decoded.authMode || 'jwt'),
          ip,
        };
      }
    } catch {
      // Invalid or expired JWT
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
  const { ctx, errorResponse } = requireAuth(request);
  if (errorResponse) return { errorResponse };
  if (ctx.role !== 'super-admin' || !isPrimaryMainAdminEmail(ctx.email) || ctx.authMode === 'preview') {
    return {
      errorResponse: NextResponse.json(
        {
          success: false,
          error: 'Forbidden: Only the authenticated primary Main Admin account can perform this operation.',
        },
        { status: 403 }
      ),
    };
  }
  return { ctx };
}

export function requireSchoolScope(request, targetSchoolId, allowedRoles = VALID_ROLES) {
  const { ctx, errorResponse } = requireRole(request, allowedRoles);
  if (errorResponse) return { errorResponse };
  const isVerifiedMainAdmin =
    ctx.role === 'super-admin' && isPrimaryMainAdminEmail(ctx.email) && ctx.authMode !== 'preview';
  if (ctx.role === 'super-admin' && !isVerifiedMainAdmin) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: 'Forbidden: Unauthorized Main Admin session.' },
        { status: 403 }
      ),
    };
  }
  if (!isVerifiedMainAdmin && targetSchoolId && ctx.schoolId !== targetSchoolId) {
    return {
      errorResponse: NextResponse.json(
        { success: false, error: 'Cross-tenant access denied. You can only access your own school workspace.' },
        { status: 403 }
      ),
    };
  }
  return { ctx, schoolId: isVerifiedMainAdmin ? targetSchoolId || ctx.schoolId : ctx.schoolId };
}

export function attachSessionCookie(response, request, token, maxAgeSeconds) {
  const proto = request.headers.get('x-forwarded-proto') || (request.url.startsWith('https://') ? 'https' : 'http');
  if (proto.toLowerCase().includes('https')) {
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
  if (proto.toLowerCase().includes('https')) {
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
  if (
    trimmed.startsWith('data:image/png;base64,') ||
    trimmed.startsWith('data:image/jpeg;base64,') ||
    trimmed.startsWith('data:image/webp;base64,') ||
    trimmed.startsWith('data:image/svg+xml')
  ) {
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
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    fullName: row.fullName || row.full_name || row.name || 'Portal User',
    role: row.role,
    schoolId: row.schoolId || row.school_id || 'sch-1',
    isActive: row.isActive !== undefined ? Boolean(row.isActive) : Number(row.is_active) === 1,
    isVerified: row.isVerified !== undefined ? Boolean(row.isVerified) : Number(row.is_verified ?? 1) === 1,
    isPrimaryOwner: Boolean(row.isPrimaryOwner || (row.role === 'super-admin' && isPrimaryMainAdminEmail(row.email))),
    mustChangePassword: Boolean(row.mustChangePassword),
    hasPassword: Boolean(row.passwordHash || row.password_hash),
  };
}
