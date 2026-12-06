import { NextResponse } from 'next/server';
import { getAllMongoSchools } from '@/lib/mongodb/repo';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const schools = (await getAllMongoSchools({ includeDeleted: false })).map((s) => ({
      id: s.id,
      code: s.code,
      name: s.name,
      campusName: s.campusName || 'Main Campus',
      logoUrl: s.logoUrl || '',
      primaryColor: s.primaryColor || '#4F46E5',
      secondaryColor: s.secondaryColor || '#141A3B',
      accentColor: s.accentColor || '#7C3AED',
      status: s.status || 'active',
    }));
    return NextResponse.json({ success: true, schools, tenants: schools });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load schools' }, { status: 500 });
  }
}
