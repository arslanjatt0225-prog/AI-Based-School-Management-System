import { NextResponse } from 'next/server';
import { getAllMongoPlans } from '@/lib/mongodb/repo';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const plans = await getAllMongoPlans();
    return NextResponse.json({ success: true, plans });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load plans' }, { status: 500 });
  }
}
