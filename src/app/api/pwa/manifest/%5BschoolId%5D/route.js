import { NextResponse } from 'next/server';
import { createTenantManifestResponse } from '@/lib/server/pwaManifest';

export const dynamic = 'force-dynamic';

/**
 * GET /api/pwa/manifest/[schoolId]
 * Returns a unique, tenant-isolated Web App Manifest for the specified school.
 * Always serves fresh non-cached responses (with versioned icon URLs) so
 * updated logos, shapes, and school abbreviations propagate cleanly.
 */
export async function GET(_request, context) {
  try {
    const { schoolId } = await context.params;
    return await createTenantManifestResponse(schoolId, { strictNotFound: true });
  } catch {
    return NextResponse.json(
      { success: false, error: 'Failed to generate school PWA manifest.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
