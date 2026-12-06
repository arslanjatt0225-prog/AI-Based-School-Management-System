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
  let items = await listCollection('classes', isAllSchools ? {} : { schoolId }, { sort: { name: 1, section: 1 } });

  const q = String(searchParams.get('q') || '').trim().toLowerCase();
  if (q) {
    items = items.filter((c) =>
      [c.name, c.section, c.roomNo, c.inchargeName, c.gradeLevel]
        .filter(Boolean)
        .some((v) => String(v).toLowerCase().includes(q))
    );
  }

  const paged = sortAndPaginate(items, searchParams, {
    allowedSortFields: ['name', 'section', 'capacity', 'createdAt'],
  });

  return NextResponse.json({
    success: true,
    classes: paged.items,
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
    ]);
    if (errorResponse) return errorResponse;

    const check = await enforceMongoTenantOperation(schoolId, 'create_class', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    const name = String(body.name || '').trim();
    if (!name) {
      return NextResponse.json({ success: false, error: 'Class name is required.' }, { status: 400 });
    }

    const now = new Date().toISOString();
    const id = body.id ? String(body.id) : `cls-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const schoolClass = {
      ...body,
      id,
      schoolId,
      name,
      section: String(body.section || 'A').trim(),
      capacity: Number(body.capacity || 40),
      status: body.status || 'Active',
      createdAt: body.createdAt || now,
      updatedAt: now,
    };

    await upsertDoc('classes', { id, schoolId }, schoolClass);

    const school = await getMongoSchoolById(schoolId);
    await appendMongoAuditLog({
      schoolId,
      schoolName: school?.name || 'School',
      actorId: ctx.userId,
      actorName: ctx.userName,
      actorRole: ctx.role,
      action: `Created class "${schoolClass.name}-${schoolClass.section}"`,
      module: 'Classes',
      targetType: 'class',
      targetId: id,
      ipAddress: ctx.ip,
    });

    return NextResponse.json({ success: true, class: schoolClass, schoolClass }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to create class' }, { status: 500 });
  }
}
