import { NextResponse } from 'next/server';
import { getDb } from '@/lib/server/db';
import { requireSchoolScope } from '@/lib/server/auth';
import { enforceTenantOperation } from '@/lib/server/saas';

export async function POST(request, context) {
  const { schoolId } = await context.params;
  const { ctx, errorResponse } = requireSchoolScope(request, schoolId);
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => ({}));
  const operation = String(body.operation || 'write');
  const db = getDb();
  const result = enforceTenantOperation(db, schoolId, operation, ctx.role, {
    currentStudentsCount: body.currentStudentsCount,
    currentTeachersCount: body.currentTeachersCount,
  });

  if (!result.allowed) {
    return NextResponse.json(
      { success: false, allowed: false, code: result.code, error: result.error },
      { status: result.status || 403 }
    );
  }
  return NextResponse.json({ success: true, allowed: true, access: result.access || null });
}
