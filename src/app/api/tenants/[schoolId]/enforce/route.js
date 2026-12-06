import { NextResponse } from 'next/server';
import { enforceMongoTenantOperation } from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import { requireSchoolScope } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function POST(request, context) {
  try {
    const { schoolId: rawSchoolId } = await context.params;
    const schoolId = safeString(rawSchoolId, 64);
    const { ctx, errorResponse } = requireSchoolScope(request, schoolId);
    if (errorResponse) return errorResponse;

    const body = sanitizePayload(await request.json().catch(() => ({}))) || {};
    const operation = safeString(body.operation || 'write', 64);
    const result = await enforceMongoTenantOperation(schoolId, operation, ctx.role);

    if (!result.allowed) {
      return NextResponse.json(
        { success: false, allowed: false, code: result.code, error: result.error },
        { status: result.status || 403 }
      );
    }
    return NextResponse.json({
      success: true,
      allowed: true,
      access: result.subscription?.access || null,
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Enforcement check failed' }, { status: 500 });
  }
}
