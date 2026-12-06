import { NextResponse } from 'next/server';
import { getDb } from '@/lib/server/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const db = getDb();
    const counts = {
      schools: Number(db.prepare('SELECT COUNT(*) AS c FROM schools').get()?.c || 0),
      students: Number(db.prepare('SELECT COUNT(*) AS c FROM students').get()?.c || 0),
      teachers: Number(db.prepare('SELECT COUNT(*) AS c FROM teachers').get()?.c || 0),
      classes: Number(db.prepare('SELECT COUNT(*) AS c FROM classes').get()?.c || 0),
      plans: Number(db.prepare('SELECT COUNT(*) AS c FROM subscription_plans').get()?.c || 0),
      users: Number(db.prepare('SELECT COUNT(*) AS c FROM users').get()?.c || 0),
    };
    return NextResponse.json({
      success: true,
      status: 'ok',
      engine: 'sqlite',
      timestamp: new Date().toISOString(),
      counts,
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, status: 'error', error: err?.message || 'Database unavailable' },
      { status: 500 }
    );
  }
}
