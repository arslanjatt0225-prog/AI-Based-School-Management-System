import { NextResponse } from 'next/server';
import { getDb, appendAuditLog } from '@/lib/server/db';
import { requireSuperAdmin, sanitizeUrl } from '@/lib/server/auth';
import { getSchoolById, saveSchool, enrichSubscription, findOrCreateSchoolSubscription } from '@/lib/server/saas';

export const dynamic = 'force-dynamic';

export async function GET(request, context) {
  const { errorResponse } = requireSuperAdmin(request);
  if (errorResponse) return errorResponse;

  const { id } = await context.params;
  const db = getDb();
  const school = getSchoolById(db, id);
  if (!school) return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });

  const subscription = enrichSubscription(db, findOrCreateSchoolSubscription(db, school), school);
  return NextResponse.json({ success: true, school, subscription });
}

export async function PATCH(request, context) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const db = getDb();
    const existing = getSchoolById(db, id);
    if (!existing) return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });

    const body = await request.json();
    const nextCode = body.code ? String(body.code).trim().toUpperCase() : existing.code;
    const nextEmail = body.contactEmail ? String(body.contactEmail).trim().toLowerCase() : existing.contactEmail;

    const dup = db
      .prepare('SELECT id FROM schools WHERE id != ? AND (UPPER(code) = ? OR LOWER(contact_email) = ?)')
      .get(id, nextCode, nextEmail);
    if (dup) {
      return NextResponse.json({ success: false, error: 'Another school already uses this code or contact email.' }, { status: 409 });
    }

    const updated = {
      ...existing,
      ...body,
      id: existing.id,
      code: nextCode,
      contactEmail: nextEmail,
    };
    if (body.logoUrl !== undefined) updated.logoUrl = sanitizeUrl(body.logoUrl);

    saveSchool(db, updated);
    const auditLog = appendAuditLog(db, {
      schoolId: id,
      schoolName: updated.name,
      actorName: ctx.userName,
      actorRole: 'Super Admin',
      action: `Updated school profile "${updated.name}" (${updated.code})`,
      module: 'Super Admin',
      targetType: 'school',
      targetId: id,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, school: updated, auditLog });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update school' }, { status: 500 });
  }
}

export async function DELETE(request, context) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const mode = searchParams.get('mode') || 'soft';
    const body = await request.json().catch(() => ({}));

    const db = getDb();
    const existing = getSchoolById(db, id);
    if (!existing) return NextResponse.json({ success: false, error: 'School not found.' }, { status: 404 });

    if (mode === 'permanent') {
      const confirmation = String(body.confirmationCode || searchParams.get('confirm') || '').trim().toUpperCase();
      if (confirmation && confirmation !== existing.code.toUpperCase()) {
        return NextResponse.json(
          { success: false, error: `Confirmation code mismatch. Expected "${existing.code}".` },
          { status: 400 }
        );
      }
      db.prepare('DELETE FROM schools WHERE id = ?').run(id);
      const auditLog = appendAuditLog(db, {
        schoolId: id,
        schoolName: existing.name,
        actorName: ctx.userName,
        actorRole: 'Super Admin',
        action: `Permanently deleted school "${existing.name}" (${existing.code})`,
        module: 'Super Admin',
        status: 'warning',
        targetType: 'school',
        targetId: id,
        ipAddress: ctx.ip,
      });
      return NextResponse.json({ success: true, mode: 'permanent', deletedId: id, auditLog });
    }

    const now = new Date().toISOString();
    const archived = {
      ...existing,
      previousStatus: existing.status,
      status: 'deleted',
      deletedAt: now,
      deletedBy: ctx.userName,
      deleteReason: String(body.reason || 'Archived by Super Admin'),
    };
    saveSchool(db, archived);

    const auditLog = appendAuditLog(db, {
      schoolId: id,
      schoolName: existing.name,
      actorName: ctx.userName,
      actorRole: 'Super Admin',
      action: `Soft-deleted (archived) school "${existing.name}" (${existing.code})`,
      module: 'Super Admin',
      status: 'warning',
      targetType: 'school',
      targetId: id,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, mode: 'soft', school: archived, auditLog });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to delete school' }, { status: 500 });
  }
}
