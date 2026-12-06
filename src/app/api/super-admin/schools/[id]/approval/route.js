import { NextResponse } from 'next/server';
import {
  getMongoSchoolById,
  patchDoc,
  findOrCreateMongoSubscription,
  enrichMongoSubscription,
  appendMongoAuditLog,
  ensureSubscriptionNotification,
} from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import { requireSuperAdmin } from '@/lib/server/auth';

export const dynamic = 'force-dynamic';

/**
 * Dedicated Main Admin approval workflow endpoint.
 * IMPORTANT: School Approval Status is strictly independent from Subscription Status.
 * Approving a school NEVER activates an unpaid/pending_payment/expired subscription.
 */
export async function POST(request, context) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const safeId = safeString(id, 64);
    const school = await getMongoSchoolById(safeId);
    if (!school || school.status === 'deleted') {
      return NextResponse.json({ success: false, error: 'School account not found.' }, { status: 404 });
    }

    const body = sanitizePayload(await request.json()) || {};
    const action = safeString(body.action || '', 32).toLowerCase();
    const reason = safeString(body.reason || '', 400);
    const now = new Date().toISOString();

    let patch = { updatedAt: now };
    let auditAction = '';
    let severity = 'info';

    if (action === 'approve') {
      patch = {
        ...patch,
        approvalStatus: 'approved',
        approvedBy: ctx.userName || ctx.email,
        approvedById: ctx.userId,
        approvedByEmail: ctx.email,
        approvedAt: now,
        rejectionReason: '',
        rejectedAt: null,
        rejectedBy: null,
      };
      auditAction = `Approved school account "${school.name}" (${school.code}). Subscription status left unchanged.`;
    } else if (action === 'reject') {
      patch = {
        ...patch,
        approvalStatus: 'rejected',
        rejectedBy: ctx.userName || ctx.email,
        rejectedById: ctx.userId,
        rejectedByEmail: ctx.email,
        rejectedAt: now,
        rejectionReason: reason || 'Declined by Main Admin.',
      };
      auditAction = `Rejected school account "${school.name}" (${school.code})${reason ? `: ${reason}` : ''}`;
      severity = 'warning';
    } else if (action === 'pending') {
      patch = {
        ...patch,
        approvalStatus: 'pending',
      };
      auditAction = `Moved school account "${school.name}" (${school.code}) back to Pending Approval`;
      severity = 'warning';
    } else if (action === 'suspend') {
      patch = {
        ...patch,
        status: 'suspended',
        suspensionReason: reason || 'Suspended by Main Admin.',
        suspendedAt: now,
        suspendedBy: ctx.userName || ctx.email,
      };
      auditAction = `Suspended school account "${school.name}" (${school.code})${reason ? `: ${reason}` : ''}`;
      severity = 'warning';
    } else if (action === 'reactivate') {
      patch = {
        ...patch,
        status: 'active',
        suspensionReason: '',
        reactivatedAt: now,
        reactivatedBy: ctx.userName || ctx.email,
      };
      auditAction = `Reactivated school account "${school.name}" (${school.code}). Approval status remains ${school.approvalStatus || 'pending'}.`;
    } else {
      return NextResponse.json(
        { success: false, error: 'Invalid approval action. Use approve, reject, pending, suspend, or reactivate.' },
        { status: 400 }
      );
    }

    const updatedSchool = await patchDoc('schools', { id: safeId }, patch);
    const sub = await findOrCreateMongoSubscription(updatedSchool);
    const enrichedSub = await enrichMongoSubscription(sub, updatedSchool);

    const auditLog = await appendMongoAuditLog({
      schoolId: safeId,
      schoolName: updatedSchool.name,
      actorId: ctx.userId,
      actorName: ctx.userName || ctx.email,
      actorRole: 'Main Admin',
      action: auditAction,
      module: 'School Approval',
      severity,
      targetType: 'school',
      targetId: safeId,
      ipAddress: ctx.ip,
    });

    if (action === 'approve' || action === 'reject') {
      await ensureSubscriptionNotification({
        schoolId: safeId,
        schoolName: updatedSchool.name,
        type: action === 'approve' ? 'school_approved' : 'school_rejected',
        severity: action === 'approve' ? 'info' : 'danger',
        title: action === 'approve' ? 'School Account Approved' : 'School Account Approval Declined',
        message:
          action === 'approve'
            ? `Your school account (${updatedSchool.name}) has been approved by the Main Admin.`
            : `Your school account approval was declined${reason ? `: ${reason}` : '.'}`,
        uniqueKey: `approval-${safeId}-${action}-${now.slice(0, 16)}`,
      }).catch(() => {});
    }

    return NextResponse.json({
      success: true,
      school: updatedSchool,
      subscription: enrichedSub,
      auditLog,
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update approval status' }, { status: 500 });
  }
}
