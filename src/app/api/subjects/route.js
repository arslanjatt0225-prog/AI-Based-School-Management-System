import { NextResponse } from 'next/server';
import {
  listCollection,
  upsertDoc,
  getMongoSchoolById,
  appendMongoAuditLog,
} from '@/lib/mongodb/repo';
import { requireModulePermission } from '@/lib/server/permissionGuard';
import { sortAndPaginate } from '@/lib/server/query';
import { sanitizePayload } from '@/lib/mongodb/tenantScope';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedSchoolId = searchParams.get('schoolId');
  const guard = await requireModulePermission(request, {
    moduleKey: 'classes',
    action: 'view',
    targetSchoolId: requestedSchoolId,
    tenantOp: 'read',
  });
  if (guard.errorResponse) return guard.errorResponse;
  const { schoolId, isSuperAdmin } = guard;

  const isAllSchools = isSuperAdmin && !requestedSchoolId;
  let items = await listCollection('subjects', isAllSchools ? {} : { schoolId }, { sort: { grade: 1, title: 1, name: 1 } });
  const q = String(searchParams.get('q') || '').trim().toLowerCase();
  const grade = String(searchParams.get('grade') || searchParams.get('class') || '').trim().toLowerCase();
  if (q) {
    items = items.filter((s) =>
      [s.title, s.name, s.code, s.grade, s.className, s.department]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }
  if (grade && grade !== 'all') {
    items = items.filter((s) => String(s.grade || s.className || '').toLowerCase() === grade);
  }
  const paged = sortAndPaginate(items, searchParams, {
    allowedSortFields: ['title', 'name', 'code', 'grade', 'credits', 'createdAt'],
  });
  return NextResponse.json({
    success: true,
    subjects: paged.items,
    total: paged.total,
    pagination: paged.pagination,
  });
}

export async function POST(request) {
  try {
    const body = sanitizePayload(await request.json()) || {};
    const guard = await requireModulePermission(request, {
      moduleKey: 'classes',
      action: 'create',
      targetSchoolId: body.schoolId || null,
      tenantOp: 'create_subject',
    });
    if (guard.errorResponse) return guard.errorResponse;
    const { ctx, schoolId } = guard;

    const title = String(body.title || body.name || '').trim();
    if (!title) {
      return NextResponse.json({ success: false, error: 'Subject name/title is required.' }, { status: 400 });
    }
    const now = new Date().toISOString();
    const id = body.id ? String(body.id) : `subj-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const subject = {
      ...body,
      id,
      schoolId,
      title,
      name: title,
      code: String(body.code || title.slice(0, 4).toUpperCase()).trim(),
      grade: String(body.grade || body.className || 'Grade 9').trim(),
      className: String(body.className || body.grade || 'Grade 9').trim(),
      credits: Number(body.credits ?? 3),
      status: body.status || 'Active',
      createdAt: body.createdAt || now,
      updatedAt: now,
    };
    await upsertDoc('subjects', { id, schoolId }, subject);
    const school = await getMongoSchoolById(schoolId);
    await appendMongoAuditLog({
      schoolId,
      schoolName: school?.name || 'School',
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: ctx.role,
      action: `Created subject "${title}" (${subject.code})`,
      module: 'Curriculum',
      targetType: 'subject',
      targetId: id,
      ipAddress: ctx.ip,
    });
    return NextResponse.json({ success: true, id, subject }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to create subject' }, { status: 500 });
  }
}

