import { getAuthContext } from '@/lib/server/auth';
import {
  createMainAdminManifestResponse,
  createTenantManifestResponse,
} from '@/lib/server/pwaManifest';

export const dynamic = 'force-dynamic';

/**
 * GET /api/manifest?portal=main-admin | ?schoolId=<id>
 * Auto-resolves Main Admin vs School tenant manifest from query params or
 * authenticated HTTP-only session cookie. Never mixes Main Admin and school branding.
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

    return await createTenantManifestResponse(schoolId, { strictNotFound: false });
  } catch {
    return await createTenantManifestResponse('', { strictNotFound: false });
  }
}
