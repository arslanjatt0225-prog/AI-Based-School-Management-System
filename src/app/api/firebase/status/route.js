import { NextResponse } from 'next/server';
import { requireSuperAdmin } from '@/lib/server/auth';
import { getFirebaseReadinessSummary } from '@/lib/server/dataProvider';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { errorResponse } = requireSuperAdmin(request);
  if (errorResponse) return errorResponse;

  return NextResponse.json({
    success: true,
    ...getFirebaseReadinessSummary(),
  });
}
