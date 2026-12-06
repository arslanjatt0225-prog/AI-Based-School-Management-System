import { NextResponse } from 'next/server';
import {
  listCollection,
  upsertDoc,
  enforceMongoTenantOperation,
  getMongoSchoolById,
  appendMongoAuditLog,
} from '@/lib/mongodb/repo';
import { requireSchoolScope } from '@/lib/server/auth';
import { sortAndPaginate } from '@/lib/server/query';
import { sanitizePayload } from '@/lib/mongodb/tenantScope';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedSchoolId = searchParams.get('schoolId');
  const { ctx, schoolId, errorResponse } = requireSchoolScope(request, requestedSchoolId);
  if (errorResponse) return errorResponse;

  const accessCheck = await enforceMongoTenantOperation(schoolId, 'read', ctx.role);
  if (!accessCheck.allowed) {
    return NextResponse.json({ success: false, code: accessCheck.code, error: accessCheck.error, contactPhone: accessCheck.contactPhone, whatsappUrl: accessCheck.whatsappUrl }, { status: accessCheck.status || 403 });
  }

  const isAllSchools = ctx.role === 'super-admin' && !requestedSchoolId;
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
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, body.schoolId || null, [
      'super-admin',
      'school-admin',
      'teacher',
    ]);
    if (errorResponse) return errorResponse;

    const check = await enforceMongoTenantOperation(schoolId, 'create_subject', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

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
