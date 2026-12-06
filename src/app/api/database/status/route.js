import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/server/auth';
import { getDatabaseReadinessSummary } from '@/lib/server/dataProvider';
import { pingMongo } from '@/lib/mongodb/connection';

/**
 * Super Admin diagnostics endpoint reporting MongoDB Atlas, JWT & Cloudinary readiness.
 * Never returns connection strings, passwords, JWT secrets, or API keys.
 */
export async function GET(request) {
  const { ctx, errorResponse } = requireAuth(request);
  if (errorResponse) return errorResponse;

  if (ctx.role !== 'super-admin') {
    return NextResponse.json(
      { success: false, error: 'Forbidden: Super Admin access required.' },
      { status: 403 }
    );
  }

  const summary = getDatabaseReadinessSummary();
  const { searchParams } = new URL(request.url);
  const shouldPing = searchParams.get('ping') === '1';

  let health = null;
  if (shouldPing) {
    health = await pingMongo();
  }

  return NextResponse.json({
    success: true,
    ...summary,
    ...(health ? { ping: health } : {}),
  });
}
