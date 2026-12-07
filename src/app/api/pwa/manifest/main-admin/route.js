import { NextResponse } from 'next/server';
import { createMainAdminManifestResponse } from '@/lib/server/pwaManifest';

export const dynamic = 'force-dynamic';

/**
 * GET /api/pwa/manifest/main-admin
 * Returns the dedicated, independent Web App Manifest for the Main Admin portal.
 * Completely isolated from every school tenant's manifest.
 */
export async function GET() {
  try {
    return await createMainAdminManifestResponse();
  } catch {
    return NextResponse.json(
      { success: false, error: 'Failed to generate Main Admin PWA manifest.' },
      { status: 500, headers: { 'Cache-Control': 'no-store' } }
    );
  }
}
