import { NextResponse } from 'next/server';
import { getDb } from '@/lib/server/db';
import { getAllPlans } from '@/lib/server/saas';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const db = getDb();
    const plans = getAllPlans(db).filter((p) => p.isActive !== false);
    return NextResponse.json({ success: true, plans });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load plans' }, { status: 500 });
  }
}
