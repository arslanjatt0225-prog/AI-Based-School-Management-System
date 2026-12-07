import { getAuthContext } from '@/lib/server/auth';
import {
  createMainAdminManifestResponse,
  createTenantManifestResponse,
} from '@/lib/server/pwaManifest';

export const dynamic = 'force-dynamic';

const SAFE_SCHOOL_ID = /^[a-zA-Z0-9_-]{1,64}$/;

function extractScopeFromReferer(request) {
  const referer = request.headers.get('referer');
  if (!referer) return { portal: '', schoolId: '' };
  try {
    const reqUrl = new URL(request.url);
    const refUrl = new URL(referer);
    const allowedHosts = new Set(
      [
        reqUrl.host,
        request.headers.get('host') || '',
        ...(request.headers.get('x-forwarded-host') || '').split(','),
      ]
        .map((h) => h.trim().toLowerCase())
        .filter(Boolean)
    );
    if (!allowedHosts.has(refUrl.host.toLowerCase())) return { portal: '', schoolId: '' };
    const portal = String(refUrl.searchParams.get('portal') || '').trim().toLowerCase();
    const rawSid = String(refUrl.searchParams.get('schoolId') || '').trim();
    const schoolId = SAFE_SCHOOL_ID.test(rawSid) ? rawSid : '';
    return { portal, schoolId };
  } catch {
    return { portal: '', schoolId: '' };
  }
}

/**
 * GET /api/manifest?portal=main-admin | ?schoolId=<id>
 * Auto-resolves Main Admin vs School tenant manifest from:
 *   1. Explicit query params (?portal=main-admin | ?schoolId=<id>)
 *   2. Authenticated HTTP-only session cookie
 *   3. Same-origin Referer query params (fallback when browser omits cookies/params)
 * Never mixes Main Admin and school branding, and never leaks any school on plain unauthenticated `/`.
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const portal = String(searchParams.get('portal') || '').trim().toLowerCase();
    if (portal === 'main-admin') {
      return await createMainAdminManifestResponse();
    }

    let schoolId = String(searchParams.get('schoolId') || '').trim();
    if (!schoolId) {
      const session = getAuthContext(request);
      if (session?.authenticated) {
        if (session.role === 'super-admin') {
          return await createMainAdminManifestResponse();
        }
        if (session.schoolId) {
          schoolId = String(session.schoolId);
        }
      }
    }

    if (!schoolId) {
      const ref = extractScopeFromReferer(request);
      if (ref.portal === 'main-admin') {
        return await createMainAdminManifestResponse();
      }
      if (ref.schoolId) {
        schoolId = ref.schoolId;
      }
    }

    return await createTenantManifestResponse(schoolId, { strictNotFound: false });
  } catch {
    return await createTenantManifestResponse('', { strictNotFound: false });
  }
}
