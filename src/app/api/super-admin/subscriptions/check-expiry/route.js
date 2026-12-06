import { NextResponse } from 'next/server';
import { runPlatformExpirySweep, appendMongoAuditLog } from '@/lib/mongodb/repo';
import { requireSuperAdmin } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

export async function POST(request) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const summary = await runPlatformExpirySweep();
    await appendMongoAuditLog({
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: 'Super Admin',
      action: `Ran subscription expiry check: ${summary.checkedSchools} schools checked, ${summary.newlyExpired} newly expired, ${summary.totalExpired} total expired, ${summary.expiringSoon} expiring soon.`,
      module: 'Subscriptions',
      targetType: 'platform',
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, summary });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Expiry sweep failed' }, { status: 500 });
  }
}
