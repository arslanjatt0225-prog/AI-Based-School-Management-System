/**
 * Secure JWT + HTTP-only cookie authentication helper for MongoDB Atlas mode.
 * - Uses bcryptjs (cost 12) for password hashing
 * - Signs HS256 JWTs using process.env.JWT_SECRET (ephemeral in-memory fallback in unconfigured dev)
 * - Issues HttpOnly; Secure; SameSite=None; Partitioned cookies over HTTPS/iframe
 * - Verifies Origin/Host or X-Requested-With on cookie-authenticated mutations
 */
import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

export const AUTH_COOKIE_NAME = 'schoolpro_token';
const BCRYPT_ROUNDS = 12;

let ephemeralDevSecret = null;

function getJwtSecret() {
  const configured = String(process.env.JWT_SECRET || '').trim();
  if (configured.length >= 16) return configured;

  if (!ephemeralDevSecret) {
    ephemeralDevSecret = crypto.randomBytes(32).toString('hex');
  }
  return ephemeralDevSecret;
}

export function getJwtExpiresIn(rememberMe = false) {
  if (rememberMe) return '30d';
  return String(process.env.JWT_EXPIRES_IN || '7d').trim() || '7d';
}

export function getCookieMaxAgeSeconds(rememberMe = false) {
  return rememberMe ? 60 * 60 * 24 * 30 : 60 * 60 * 24 * 7;
}

export async function hashPassword(plainPassword) {
  const pwd = String(plainPassword || '');
  if (pwd.length < 8) {
    throw new Error('Password must be at least 8 characters long.');
  }
  return bcrypt.hash(pwd, BCRYPT_ROUNDS);
}

export async function verifyPassword(plainPassword, passwordHash) {
  if (!plainPassword || !passwordHash) return false;
  return bcrypt.compare(String(plainPassword), String(passwordHash));
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}

export function signAccessToken(user, options = {}) {
  const rememberMe = Boolean(options.rememberMe);
  const jti = options.sessionId || crypto.randomUUID();

  const payload = {
    sub: String(user.id),
    schoolId: String(user.schoolId),
    role: String(user.role),
    email: String(user.email || ''),
    name: String(user.name || ''),
    jti,
  };

  return jwt.sign(payload, getJwtSecret(), {
    algorithm: 'HS256',
    expiresIn: getJwtExpiresIn(rememberMe),
    issuer: 'schoolpro-saas',
  });
}

export function verifyAccessToken(token) {
  if (!token || typeof token !== 'string') return null;
  try {
    const decoded = jwt.verify(token, getJwtSecret(), {
      algorithms: ['HS256'],
      issuer: 'schoolpro-saas',
    });
    if (!decoded || typeof decoded !== 'object' || !decoded.sub || !decoded.role) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

function isHttpsRequest(request) {
  const proto = request?.headers?.get('x-forwarded-proto') || '';
  if (proto.toLowerCase().includes('https')) return true;
  try {
    const url = new URL(request.url);
    return url.protocol === 'https:';
  } catch {
    return process.env.NODE_ENV === 'production';
  }
}

export function attachJwtCookie(response, request, token, rememberMe = false) {
  const maxAge = getCookieMaxAgeSeconds(rememberMe);
  const secure = isHttpsRequest(request);
  const parts = [
    `${AUTH_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAge}`,
    'HttpOnly',
  ];
  if (secure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  response.headers.append('Set-Cookie', parts.join('; '));
  return response;
}

export function clearJwtCookie(response, request) {
  const secure = isHttpsRequest(request);
  const parts = [
    `${AUTH_COOKIE_NAME}=`,
    'Path=/',
    'Max-Age=0',
    'HttpOnly',
  ];
  if (secure) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  response.headers.append('Set-Cookie', parts.join('; '));
  return response;
}

export function extractTokenFromRequest(request) {
  const authHeader = request.headers.get('authorization') || '';
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return { token, source: 'bearer' };
  }

  const cookieHeader = request.headers.get('cookie') || '';
  if (cookieHeader) {
    for (const pair of cookieHeader.split(';')) {
      const idx = pair.indexOf('=');
      if (idx === -1) continue;
      const key = pair.slice(0, idx).trim();
      if (key === AUTH_COOKIE_NAME) {
        const val = decodeURIComponent(pair.slice(idx + 1).trim());
        if (val) return { token: val, source: 'cookie' };
      }
    }
  }
  return { token: null, source: null };
}

/**
 * CSRF protection for cookie-authenticated mutating requests.
 * Requires matching Origin/Host or explicit X-Requested-With header.
 */
export function verifyMutationOrigin(request, tokenSource) {
  const method = String(request.method || 'GET').toUpperCase();
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return true;
  if (tokenSource === 'bearer') return true;

  if (request.headers.get('x-requested-with')) return true;

  const origin = request.headers.get('origin');
  const host = request.headers.get('x-forwarded-host') || request.headers.get('host');
  if (!origin || !host) return false;

  try {
    const originHost = new URL(origin).host;
    return originHost === host;
  } catch {
    return false;
  }
}
