import { NextResponse } from 'next/server';
import { pingMongo } from '@/lib/mongodb/connection';
import { countDocs } from '@/lib/mongodb/repo';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const ping = await pingMongo();
    if (!ping.connected) {
      return NextResponse.json(
        {
          success: false,
          status: 'degraded',
          engine: 'mongodb',
          connected: false,
          error: ping.error || 'MongoDB Atlas unavailable',
        },
        { status: 503 }
      );
    }

    const [schools, students, teachers, classes, plans, users] = await Promise.all([
      countDocs('schools', { status: { $ne: 'deleted' } }),
      countDocs('students'),
      countDocs('teachers'),
      countDocs('classes'),
      countDocs('subscription_plans'),
      countDocs('users'),
    ]);

    return NextResponse.json({
      success: true,
      status: 'ok',
      engine: 'mongodb',
      database: ping.dbName || 'schoolpro',
      latencyMs: ping.latencyMs,
      timestamp: new Date().toISOString(),
      counts: { schools, students, teachers, classes, plans, users },
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, status: 'error', engine: 'mongodb', error: err?.message || 'Database unavailable' },
      { status: 500 }
    );
  }
}
