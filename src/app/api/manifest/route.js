import { getAuthContext } from '@/lib/server/auth';
import { createTenantManifestResponse } from '@/lib/server/pwaManifest';

export const dynamic = 'force-dynamic';

/**
 * GET /api/manifest?schoolId=<id>
 * Resolves schoolId from explicit query param or the authenticated HTTP-only session cookie.
 * Returns a neutral platform manifest when unauthenticated with no schoolId.
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    let schoolId = String(searchParams.get('schoolId') || '').trim();

    if (!schoolId) {
      const session = getAuthContext(request);
      if (session?.authenticated && session.schoolId && session.role !== 'super-admin') {
        schoolId = String(session.schoolId);
      }
    }

    return await createTenantManifestResponse(schoolId, { strictNotFound: false });
  } catch {
    return await createTenantManifestResponse('', { strictNotFound: false });
  }
}
