import { NextResponse } from 'next/server';
import { getMongoDb, cleanDoc, appendMongoAuditLog } from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import {
  authorizeHrFinance,
  isValidIsoDate,
  parseMonthYear,
  normalizeAttendanceStatus,
  inferStaffCategory,
  computeEmployeeAttendanceSummary,
  getWorkingDaysInfo,
} from '@/lib/server/hrFinanceEngine';

export const dynamic = 'force-dynamic';

/**
 * GET /api/hr/attendance?date=YYYY-MM-DD | month=&year=&employeeId=&department=&staffCategory=&schoolId=
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const auth = await authorizeHrFinance(request, 'attendance:read', searchParams.get('schoolId'), 'read');
    if (auth.errorResponse) return auth.errorResponse;

    const db = await getMongoDb();
    const dateParam = String(searchParams.get('date') || '').trim();
    const department = String(searchParams.get('department') || '').trim().toLowerCase();
    const staffCategory = String(searchParams.get('staffCategory') || '').trim().toLowerCase();
    let employeeId = String(searchParams.get('employeeId') || '').trim();

    if (auth.selfOnly) {
      if (!auth.linkedEmployee) {
        return NextResponse.json({
          success: true,
          selfOnly: true,
          linkedEmployee: null,
          records: [],
          staff: [],
          summary: null,
          message: 'Your teacher account is not linked to a faculty profile yet. Contact your School Admin.',
        });
      }
      employeeId = auth.linkedEmployee.id;
    }

    const filter = { schoolId: auth.schoolId };
    if (employeeId) filter.employeeId = employeeId;

    if (dateParam) {
      if (!isValidIsoDate(dateParam)) {
        return NextResponse.json({ success: false, error: 'Invalid date format (expected YYYY-MM-DD).' }, { status: 400 });
      }
      filter.date = dateParam;
    } else {
      const ym = parseMonthYear(searchParams.get('month'), searchParams.get('year'));
      if (!ym) {
        return NextResponse.json({ success: false, error: 'Invalid month or year.' }, { status: 400 });
      }
      filter.month = ym.month;
      filter.year = ym.year;
    }

    const [recordsRaw, staffRaw] = await Promise.all([
      db.collection('faculty_attendance').find(filter).sort({ date: -1, employeeName: 1 }).toArray(),
      auth.selfOnly
        ? Promise.resolve(auth.linkedEmployee ? [auth.linkedEmployee] : [])
        : db.collection('teachers').find({ schoolId: auth.schoolId }).sort({ name: 1 }).toArray(),
    ]);

    let staff = staffRaw.map((doc) => {
      const s = cleanDoc(doc);
      return {
        id: s.id,
        employeeId: s.employeeId || s.employeeCode || '',
        name: s.name,
        designation: s.designation || 'Teacher',
        department: s.department || 'General',
        staffCategory: inferStaffCategory(s.designation, s.staffCategory),
        status: s.status || 'Active',
        photoUrl: s.photoUrl || '',
      };
    });

    if (!auth.selfOnly) {
      if (department && department !== 'all') {
        staff = staff.filter((s) => String(s.department || '').toLowerCase() === department);
      }
      if (staffCategory && staffCategory !== 'all') {
        staff = staff.filter((s) => String(s.staffCategory || '').toLowerCase() === staffCategory);
      }
    }

    const allowedIds = new Set(staff.map((s) => s.id));
    const records = recordsRaw
      .map(cleanDoc)
      .filter((r) => (employeeId ? r.employeeId === employeeId : !department && !staffCategory ? true : allowedIds.has(r.employeeId)));

    // Check if selected date is a weekend or configured school holiday
    let dateInfo = null;
    if (dateParam) {
      const [y, m, d] = dateParam.split('-').map(Number);
      const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
      const workingSet = new Set(auth.settings.workingDaysOfWeek || [1, 2, 3, 4, 5, 6]);
      const holiday = (auth.settings.holidays || []).find((h) => h.date === dateParam);
      dateInfo = {
        date: dateParam,
        dayOfWeek: dow,
        isWeekend: !workingSet.has(dow),
        isHoliday: Boolean(holiday),
        holidayTitle: holiday?.title || '',
      };
    }

    let summary = null;
    if (auth.selfOnly && auth.linkedEmployee && !dateParam) {
      const ym = parseMonthYear(searchParams.get('month'), searchParams.get('year'));
      summary = computeEmployeeAttendanceSummary(records, ym.year, ym.month, auth.settings);
    } else if (!dateParam) {
      const ym = parseMonthYear(searchParams.get('month'), searchParams.get('year'));
      summary = getWorkingDaysInfo(ym.year, ym.month, auth.settings);
    }

    return NextResponse.json(
      {
        success: true,
        selfOnly: auth.selfOnly,
        dateInfo,
        staff,
        records,
        summary,
        workingDaysOfWeek: auth.settings.workingDaysOfWeek,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load faculty attendance.' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/hr/attendance
 * Marks or updates daily attendance for one or many employees on a specific date.
 * Upserts on unique key (schoolId, employeeId, date) — prevents duplicate records strictly.
 * Body: { date: 'YYYY-MM-DD', entries: [{ employeeId, status, isApprovedLeave, remarks, checkInTime, checkOutTime }] }
 */
export async function POST(request) {
  try {
    const body = sanitizePayload(await request.json().catch(() => null)) || {};
    const auth = await authorizeHrFinance(request, 'attendance:write', body.schoolId, 'write');
    if (auth.errorResponse) return auth.errorResponse;

    const date = String(body.date || '').trim();
    if (!isValidIsoDate(date)) {
      return NextResponse.json(
        { success: false, error: 'A valid attendance date (YYYY-MM-DD) is required.' },
        { status: 400 }
      );
    }

    const entries = Array.isArray(body.entries)
      ? body.entries
      : body.employeeId
        ? [body]
        : [];

    if (entries.length === 0) {
      return NextResponse.json(
        { success: false, error: 'At least one attendance entry is required.' },
        { status: 400 }
      );
    }

    const [year, month] = date.split('-').map(Number);
    const db = await getMongoDb();
    const staffDocs = await db.collection('teachers').find({ schoolId: auth.schoolId }).toArray();
    const staffMap = new Map(staffDocs.map((s) => [s.id, cleanDoc(s)]));

    const now = new Date().toISOString();
    const bulkOps = [];
    const seenIds = new Set();

    for (const raw of entries) {
      const empId = safeString(String(raw.employeeId || ''), 64);
      if (!empId || seenIds.has(empId)) continue;
      seenIds.add(empId);

      const emp = staffMap.get(empId);
      if (!emp) {
        return NextResponse.json(
          { success: false, error: `Employee "${empId}" not found in this school.` },
          { status: 400 }
        );
      }

      const status = normalizeAttendanceStatus(raw.status);
      if (!status) {
        return NextResponse.json(
          { success: false, error: `Invalid attendance status "${raw.status}" for ${emp.name}.` },
          { status: 400 }
        );
      }

      const isApprovedLeave = status === 'leave' ? raw.isApprovedLeave !== false : false;
      const docId = `fatt-${auth.schoolId}-${empId}-${date}`;

      bulkOps.push({
        updateOne: {
          filter: { schoolId: auth.schoolId, employeeId: empId, date },
          update: {
            $set: {
              schoolId: auth.schoolId,
              employeeId: empId,
              employeeCode: emp.employeeId || emp.employeeCode || '',
              employeeName: emp.name,
              designation: emp.designation || 'Teacher',
              department: emp.department || 'General',
              staffCategory: inferStaffCategory(emp.designation, emp.staffCategory),
              date,
              month,
              year,
              status,
              isApprovedLeave,
              checkInTime: safeString(String(raw.checkInTime || ''), 20),
              checkOutTime: safeString(String(raw.checkOutTime || ''), 20),
              remarks: safeString(String(raw.remarks || ''), 400),
              updatedBy: auth.ctx.userName || auth.ctx.email || '',
              updatedAt: now,
            },
            $setOnInsert: {
              id: docId,
              markedBy: auth.ctx.userName || auth.ctx.email || '',
              markedById: auth.ctx.userId || '',
              createdAt: now,
            },
          },
          upsert: true,
        },
      });
    }

    if (bulkOps.length === 0) {
      return NextResponse.json({ success: false, error: 'No valid entries to save.' }, { status: 400 });
    }

    const result = await db.collection('faculty_attendance').bulkWrite(bulkOps, { ordered: false });

    const saved = await db
      .collection('faculty_attendance')
      .find({ schoolId: auth.schoolId, date })
      .sort({ employeeName: 1 })
      .toArray();

    await appendMongoAuditLog({
      schoolId: auth.schoolId,
      schoolName: auth.school.name,
      actorId: auth.ctx.userId,
      actorName: auth.ctx.userName,
      actorRole: auth.ctx.role,
      action: `Saved faculty attendance for ${date} (${bulkOps.length} staff member${bulkOps.length === 1 ? '' : 's'})`,
      module: 'Faculty Attendance',
      targetType: 'faculty_attendance',
      targetId: date,
      ipAddress: auth.ctx.ip,
    });

    return NextResponse.json({
      success: true,
      date,
      savedCount: bulkOps.length,
      insertedCount: result.upsertedCount || 0,
      modifiedCount: result.modifiedCount || 0,
      records: saved.map(cleanDoc),
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to save faculty attendance.' },
      { status: 500 }
    );
  }
}
