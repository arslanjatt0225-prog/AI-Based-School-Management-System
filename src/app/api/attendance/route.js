import { NextResponse } from 'next/server';
import { getDb, parsePayload } from '@/lib/server/db';
import { requireSchoolScope } from '@/lib/server/auth';
import { enforceTenantOperation } from '@/lib/server/saas';
import { sortAndPaginate } from '@/lib/server/query';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const requestedSchoolId = searchParams.get('schoolId');
  const date = searchParams.get('date');
  const { ctx, schoolId, errorResponse } = requireSchoolScope(request, requestedSchoolId);
  if (errorResponse) return errorResponse;

  const db = getDb();
  let rows;
  if (ctx.role === 'super-admin' && !requestedSchoolId) {
    rows = date
      ? db.prepare('SELECT payload FROM attendance WHERE date = ? ORDER BY updated_at DESC').all(date)
      : db.prepare('SELECT payload FROM attendance ORDER BY date DESC, updated_at DESC').all();
  } else {
    rows = date
      ? db.prepare('SELECT payload FROM attendance WHERE school_id = ? AND date = ? ORDER BY updated_at DESC').all(schoolId, date)
      : db.prepare('SELECT payload FROM attendance WHERE school_id = ? ORDER BY date DESC, updated_at DESC').all(schoolId);
  }
  let items = rows.map(parsePayload).filter(Boolean);
  const className = String(searchParams.get('class') || '').trim().toLowerCase();
  const section = String(searchParams.get('section') || '').trim().toLowerCase();
  const status = String(searchParams.get('status') || '').trim().toLowerCase();
  if (className && className !== 'all') {
    items = items.filter((r) => String(r.class || r.className || '').toLowerCase() === className);
  }
  if (section && section !== 'all') {
    items = items.filter((r) => String(r.section || '').toLowerCase() === section);
  }
  if (status && status !== 'all') {
    items = items.filter((r) => String(r.status || '').toLowerCase() === status);
  }
  const paged = sortAndPaginate(items, searchParams, {
    allowedSortFields: ['studentName', 'rollNo', 'class', 'section', 'date', 'status'],
  });
  return NextResponse.json({
    success: true,
    records: paged.items,
    total: paged.total,
    pagination: paged.pagination,
  });
}

export async function POST(request) {
  try {
    const body = await request.json();
    const items = Array.isArray(body.records) ? body.records : [body];
    const targetSchoolId = body.schoolId || items[0]?.schoolId || null;
    const { ctx, schoolId, errorResponse } = requireSchoolScope(request, targetSchoolId, [
      'super-admin',
      'school-admin',
      'teacher',
      'receptionist',
    ]);
    if (errorResponse) return errorResponse;

    const db = getDb();
    const check = enforceTenantOperation(db, schoolId, 'write', ctx.role);
    if (!check.allowed) {
      return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: check.status || 403 });
    }

    const now = new Date().toISOString();
    const stmt = db.prepare(`
      INSERT OR REPLACE INTO attendance (id, school_id, student_id, date, class_name, section, status, payload, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const saved = [];
    for (const item of items) {
      const id = item.id ? String(item.id) : `att-${schoolId}-${item.studentId}-${item.date || now.slice(0, 10)}`;
      const rec = {
        ...item,
        id,
        schoolId,
        studentId: String(item.studentId || ''),
        date: String(item.date || now.slice(0, 10)),
        className: item.className || item.class || '',
        section: item.section || '',
        status: item.status || 'present',
        updatedAt: now,
      };
      stmt.run(rec.id, schoolId, rec.studentId, rec.date, rec.className, rec.section, rec.status, JSON.stringify(rec), now);
      saved.push(rec);
    }

    return NextResponse.json({ success: true, records: saved, record: saved[0] }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to save attendance' }, { status: 500 });
  }
}
