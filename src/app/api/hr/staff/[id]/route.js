import { NextResponse } from 'next/server';
import { getMongoDb, cleanDoc, appendMongoAuditLog } from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import { sanitizeUrl } from '@/lib/server/auth';
import {
  authorizeHrFinance,
  inferStaffCategory,
  parseNonNegativeMoney,
  isValidIsoDate,
} from '@/lib/server/hrFinanceEngine';

export const dynamic = 'force-dynamic';

export async function GET(request, context) {
  try {
    const { id } = await context.params;
    const safeId = safeString(id, 64);
    const { searchParams } = new URL(request.url);
    const auth = await authorizeHrFinance(request, 'staff:read', searchParams.get('schoolId'), 'read');
    if (auth.errorResponse) return auth.errorResponse;

    const db = await getMongoDb();
    const emp = await db.collection('teachers').findOne({ schoolId: auth.schoolId, id: safeId });
    if (!emp) {
      return NextResponse.json({ success: false, error: 'Staff member not found.' }, { status: 404 });
    }
    const struct = await db.collection('salary_structures').findOne({ schoolId: auth.schoolId, employeeId: safeId });
    return NextResponse.json({
      success: true,
      staff: { ...cleanDoc(emp), salaryStructure: struct ? cleanDoc(struct) : null },
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load staff member.' }, { status: 500 });
  }
}

export async function PATCH(request, context) {
  try {
    const { id } = await context.params;
    const safeId = safeString(id, 64);
    const body = sanitizePayload(await request.json().catch(() => null)) || {};
    const auth = await authorizeHrFinance(request, 'staff:write', body.schoolId, 'write');
    if (auth.errorResponse) return auth.errorResponse;

    const db = await getMongoDb();
    const existing = await db.collection('teachers').findOne({ schoolId: auth.schoolId, id: safeId });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Staff member not found.' }, { status: 404 });
    }

    const patch = {};
    const strFields = [
      ['name', 140],
      ['fatherOrHusbandName', 140],
      ['cnic', 40],
      ['phone', 40],
      ['designation', 80],
      ['department', 80],
      ['qualification', 120],
      ['address', 300],
      ['notes', 600],
    ];
    for (const [k, max] of strFields) {
      if (body[k] !== undefined) patch[k] = safeString(String(body[k] ?? ''), max);
    }

    if (body.email !== undefined) {
      const email = safeString(String(body.email || ''), 160).toLowerCase();
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return NextResponse.json({ success: false, error: 'Invalid email address.' }, { status: 400 });
      }
      patch.email = email;
    }

    if (body.employeeId !== undefined) {
      const empId = safeString(String(body.employeeId || ''), 32).toUpperCase();
      if (empId && empId !== (existing.employeeId || existing.employeeCode)) {
        const dup = await db.collection('teachers').findOne({
          schoolId: auth.schoolId,
          id: { $ne: safeId },
          $or: [{ employeeId: empId }, { employeeCode: empId }],
        });
        if (dup) {
          return NextResponse.json({ success: false, error: `Employee ID "${empId}" is already in use.` }, { status: 409 });
        }
        patch.employeeId = empId;
        patch.employeeCode = empId;
      }
    }

    if (body.joiningDate !== undefined) {
      const jd = String(body.joiningDate || '').trim();
      if (jd && !isValidIsoDate(jd)) {
        return NextResponse.json({ success: false, error: 'Joining Date must be YYYY-MM-DD.' }, { status: 400 });
      }
      patch.joiningDate = jd;
    }

    if (body.staffCategory !== undefined || body.designation !== undefined) {
      patch.staffCategory = inferStaffCategory(
        patch.designation || existing.designation,
        body.staffCategory || existing.staffCategory
      );
    }

    if (body.subjects !== undefined) {
      patch.subjects = Array.isArray(body.subjects)
        ? body.subjects.map((v) => safeString(String(v), 80)).filter(Boolean)
        : String(body.subjects || '').split(',').map((v) => safeString(v, 80)).filter(Boolean);
    }
    if (body.assignedClasses !== undefined) {
      patch.assignedClasses = Array.isArray(body.assignedClasses)
        ? body.assignedClasses.map((v) => safeString(String(v), 80)).filter(Boolean)
        : String(body.assignedClasses || '').split(',').map((v) => safeString(v, 80)).filter(Boolean);
    }

    if (body.status !== undefined) {
      const s = String(body.status).trim().toLowerCase();
      patch.status = s === 'inactive' ? 'Inactive' : 'Active';
    }

    if (body.photoUrl !== undefined) {
      const raw = String(body.photoUrl || '').trim();
      if (!raw) patch.photoUrl = '';
      else if (raw.startsWith('data:image/') && raw.length <= 280000) patch.photoUrl = raw;
      else if (!raw.startsWith('data:')) patch.photoUrl = sanitizeUrl(raw);
    }

    let nextSalary = null;
    if (body.salary !== undefined || body.basicSalary !== undefined) {
      const val = parseNonNegativeMoney(body.salary ?? body.basicSalary, 0);
      if (val === null) {
        return NextResponse.json({ success: false, error: 'Salary must be a valid non-negative number.' }, { status: 400 });
      }
      patch.salary = val;
      nextSalary = val;
    }

    const now = new Date().toISOString();
    patch.updatedAt = now;

    await db.collection('teachers').updateOne({ schoolId: auth.schoolId, id: safeId }, { $set: patch });

    if (nextSalary !== null || patch.name || patch.employeeId) {
      await db.collection('salary_structures').updateOne(
        { schoolId: auth.schoolId, employeeId: safeId },
        {
          $set: {
            ...(nextSalary !== null ? { basicSalary: nextSalary } : {}),
            ...(patch.name ? { employeeName: patch.name } : {}),
            ...(patch.employeeId ? { employeeCode: patch.employeeId } : {}),
            updatedAt: now,
          },
          $setOnInsert: {
            id: `salst-${safeId}`,
            schoolId: auth.schoolId,
            employeeId: safeId,
            salaryType: 'fixed_monthly',
            allowances: 0,
            defaultBonus: 0,
            defaultDeductions: 0,
            advanceBalance: 0,
            defaultAdvanceDeduction: 0,
            preferredPaymentMethod: 'Cash',
            createdAt: now,
          },
        },
        { upsert: true }
      );
    }

    const updated = await db.collection('teachers').findOne({ schoolId: auth.schoolId, id: safeId });
    await appendMongoAuditLog({
      schoolId: auth.schoolId,
      schoolName: auth.school.name,
      actorId: auth.ctx.userId,
      actorName: auth.ctx.userName,
      actorRole: auth.ctx.role,
      action: `Updated staff profile for "${updated.name}" (${updated.employeeId || updated.employeeCode || safeId})`,
      module: 'Faculty & Staff',
      targetType: 'teacher',
      targetId: safeId,
      ipAddress: auth.ctx.ip,
    });

    return NextResponse.json({ success: true, staff: cleanDoc(updated) });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update staff member.' }, { status: 500 });
  }
}

export async function DELETE(request, context) {
  try {
    const { id } = await context.params;
    const safeId = safeString(id, 64);
    const { searchParams } = new URL(request.url);
    const auth = await authorizeHrFinance(request, 'staff:write', searchParams.get('schoolId'), 'write');
    if (auth.errorResponse) return auth.errorResponse;

    const db = await getMongoDb();
    const existing = await db.collection('teachers').findOne({ schoolId: auth.schoolId, id: safeId });
    if (!existing) {
      return NextResponse.json({ success: false, error: 'Staff member not found.' }, { status: 404 });
    }

    // Preserve financial history: deactivate if payroll or payment transactions exist
    const hasPayroll = await db.collection('monthly_payroll').countDocuments({ schoolId: auth.schoolId, employeeId: safeId });
    if (hasPayroll > 0) {
      const now = new Date().toISOString();
      await db.collection('teachers').updateOne(
        { schoolId: auth.schoolId, id: safeId },
        { $set: { status: 'Inactive', updatedAt: now } }
      );
      await appendMongoAuditLog({
        schoolId: auth.schoolId,
        schoolName: auth.school.name,
        actorId: auth.ctx.userId,
        actorName: auth.ctx.userName,
        actorRole: auth.ctx.role,
        action: `Deactivated staff "${existing.name}" (preserved ${hasPayroll} payroll history record(s))`,
        module: 'Faculty & Staff',
        severity: 'warning',
        targetType: 'teacher',
        targetId: safeId,
        ipAddress: auth.ctx.ip,
      });
      return NextResponse.json({
        success: true,
        deactivated: true,
        message: 'Staff member has payroll history and was marked Inactive to preserve financial records.',
      });
    }

    await Promise.all([
      db.collection('teachers').deleteOne({ schoolId: auth.schoolId, id: safeId }),
      db.collection('salary_structures').deleteOne({ schoolId: auth.schoolId, employeeId: safeId }),
    ]);

    await appendMongoAuditLog({
      schoolId: auth.schoolId,
      schoolName: auth.school.name,
      actorId: auth.ctx.userId,
      actorName: auth.ctx.userName,
      actorRole: auth.ctx.role,
      action: `Removed staff member "${existing.name}"`,
      module: 'Faculty & Staff',
      severity: 'warning',
      targetType: 'teacher',
      targetId: safeId,
      ipAddress: auth.ctx.ip,
    });

    return NextResponse.json({ success: true, deleted: true });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to remove staff member.' }, { status: 500 });
  }
}
