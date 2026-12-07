import { NextResponse } from 'next/server';
import { getMongoDb, cleanDoc, appendMongoAuditLog } from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import { sanitizeUrl } from '@/lib/server/auth';
import {
  authorizeHrFinance,
  generateNextEmployeeId,
  inferStaffCategory,
  parseNonNegativeMoney,
  isValidIsoDate,
} from '@/lib/server/hrFinanceEngine';

export const dynamic = 'force-dynamic';

/**
 * GET /api/hr/staff?schoolId=&q=&department=&staffCategory=&status=
 * Returns all faculty & non-teaching staff for the school, enriched with salary structure.
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const auth = await authorizeHrFinance(request, 'staff:read', searchParams.get('schoolId'), 'read');
    if (auth.errorResponse) return auth.errorResponse;

    const db = await getMongoDb();
    const [rawStaff, rawStructures] = await Promise.all([
      db.collection('teachers').find({ schoolId: auth.schoolId }).sort({ createdAt: -1 }).toArray(),
      db.collection('salary_structures').find({ schoolId: auth.schoolId }).toArray(),
    ]);

    const structMap = new Map(rawStructures.map((s) => [s.employeeId, cleanDoc(s)]));

    let staff = rawStaff.map((doc) => {
      const s = cleanDoc(doc);
      const st = structMap.get(s.id) || null;
      const empCode = s.employeeId || s.employeeCode || '';
      const category = inferStaffCategory(s.designation, s.staffCategory);
      const basicSalary = st ? Number(st.basicSalary) || 0 : Number(s.salary) || 0;
      const normalizedStatus = String(s.status || 'Active').toLowerCase() === 'inactive'
        ? 'Inactive'
        : String(s.status || 'Active');
      return {
        ...s,
        employeeId: empCode,
        employeeCode: empCode,
        staffCategory: category,
        salary: basicSalary,
        status: normalizedStatus,
        salaryStructure: st,
      };
    });

    const q = String(searchParams.get('q') || '').trim().toLowerCase();
    const department = String(searchParams.get('department') || '').trim().toLowerCase();
    const staffCategory = String(searchParams.get('staffCategory') || '').trim().toLowerCase();
    const status = String(searchParams.get('status') || '').trim().toLowerCase();

    if (q) {
      staff = staff.filter((s) =>
        [s.name, s.employeeId, s.fatherOrHusbandName, s.cnic, s.phone, s.email, s.designation, s.department]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q))
      );
    }
    if (department && department !== 'all') {
      staff = staff.filter((s) => String(s.department || '').toLowerCase() === department);
    }
    if (staffCategory && staffCategory !== 'all') {
      staff = staff.filter((s) => String(s.staffCategory || '').toLowerCase() === staffCategory);
    }
    if (status && status !== 'all') {
      staff = staff.filter((s) => String(s.status || '').toLowerCase() === status);
    }

    const departments = Array.from(
      new Set(rawStaff.map((r) => String(r.department || '').trim()).filter(Boolean))
    ).sort();

    return NextResponse.json(
      {
        success: true,
        staff,
        total: staff.length,
        departments,
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load faculty & staff directory.' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/hr/staff
 * Creates a teaching or non-teaching staff member with auto-generated unique Employee ID
 * and initializes their SalaryStructure record.
 */
export async function POST(request) {
  try {
    const body = sanitizePayload(await request.json().catch(() => null)) || {};
    const auth = await authorizeHrFinance(request, 'staff:write', body.schoolId, 'create_teacher');
    if (auth.errorResponse) return auth.errorResponse;

    const name = safeString(String(body.name || ''), 140);
    if (!name) {
      return NextResponse.json({ success: false, error: 'Full Name is required.' }, { status: 400 });
    }

    const monthlySalary = parseNonNegativeMoney(body.salary ?? body.basicSalary, 0);
    if (monthlySalary === null) {
      return NextResponse.json({ success: false, error: 'Monthly Salary must be a valid non-negative number.' }, { status: 400 });
    }

    const joiningDate = String(body.joiningDate || '').trim();
    if (joiningDate && !isValidIsoDate(joiningDate)) {
      return NextResponse.json({ success: false, error: 'Joining Date must be in YYYY-MM-DD format.' }, { status: 400 });
    }

    const email = safeString(String(body.email || ''), 160).toLowerCase();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ success: false, error: 'Please provide a valid email address.' }, { status: 400 });
    }

    const db = await getMongoDb();
    const autoEmpId = await generateNextEmployeeId(auth.schoolId);
    const requestedEmpId = safeString(String(body.employeeId || ''), 32).toUpperCase();
    const employeeId = requestedEmpId || autoEmpId;

    // Guarantee uniqueness within school
    const dupEmp = await db.collection('teachers').findOne({
      schoolId: auth.schoolId,
      $or: [{ employeeId }, { employeeCode: employeeId }],
    });
    if (dupEmp) {
      return NextResponse.json(
        { success: false, error: `Employee ID "${employeeId}" already exists in this school.` },
        { status: 409 }
      );
    }

    const designation = safeString(String(body.designation || 'Teacher'), 80) || 'Teacher';
    const department = safeString(String(body.department || 'General'), 80) || 'General';
    const staffCategory = inferStaffCategory(designation, body.staffCategory);
    const subjects = Array.isArray(body.subjects)
      ? body.subjects.map((v) => safeString(String(v), 80)).filter(Boolean)
      : String(body.subjects || '')
          .split(',')
          .map((v) => safeString(v, 80))
          .filter(Boolean);
    const assignedClasses = Array.isArray(body.assignedClasses)
      ? body.assignedClasses.map((v) => safeString(String(v), 80)).filter(Boolean)
      : String(body.assignedClasses || '')
          .split(',')
          .map((v) => safeString(v, 80))
          .filter(Boolean);

    const statusRaw = String(body.status || 'Active').trim().toLowerCase();
    const status = statusRaw === 'inactive' ? 'Inactive' : 'Active';

    let photoUrl = '';
    if (typeof body.photoUrl === 'string' && body.photoUrl.trim()) {
      const raw = body.photoUrl.trim();
      if (raw.startsWith('data:image/')) {
        if (raw.length <= 280000) photoUrl = raw;
      } else {
        photoUrl = sanitizeUrl(raw);
      }
    }

    const now = new Date().toISOString();
    const id = `tch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const staffDoc = {
      id,
      schoolId: auth.schoolId,
      employeeId,
      employeeCode: employeeId,
      name,
      fatherOrHusbandName: safeString(String(body.fatherOrHusbandName || ''), 140),
      cnic: safeString(String(body.cnic || ''), 40),
      phone: safeString(String(body.phone || ''), 40),
      email,
      designation,
      department,
      staffCategory,
      qualification: safeString(String(body.qualification || ''), 120),
      experienceYears: Math.max(0, Number(body.experienceYears) || 0),
      subjects,
      assignedClasses,
      joiningDate: joiningDate || now.slice(0, 10),
      salary: monthlySalary,
      status,
      address: safeString(String(body.address || ''), 300),
      notes: safeString(String(body.notes || ''), 600),
      photoUrl,
      createdAt: now,
      updatedAt: now,
    };

    const salaryStructDoc = {
      id: `salst-${id}`,
      schoolId: auth.schoolId,
      employeeId: id,
      employeeCode: employeeId,
      employeeName: name,
      salaryType: body.salaryType === 'per_day' ? 'per_day' : auth.settings.salaryPolicy.defaultCalculationMode || 'fixed_monthly',
      basicSalary: monthlySalary,
      allowances: parseNonNegativeMoney(body.allowances, 0) || 0,
      allowanceBreakdown: [],
      defaultBonus: parseNonNegativeMoney(body.defaultBonus, 0) || 0,
      defaultOvertimeRate: parseNonNegativeMoney(body.defaultOvertimeRate, 0) || 0,
      defaultDeductions: parseNonNegativeMoney(body.defaultDeductions, 0) || 0,
      deductionBreakdown: [],
      advanceBalance: parseNonNegativeMoney(body.advanceBalance, 0) || 0,
      defaultAdvanceDeduction: parseNonNegativeMoney(body.defaultAdvanceDeduction, 0) || 0,
      preferredPaymentMethod: 'Cash',
      effectiveFrom: staffDoc.joiningDate,
      notes: '',
      updatedBy: auth.ctx.userName || auth.ctx.email || '',
      createdAt: now,
      updatedAt: now,
    };

    await Promise.all([
      db.collection('teachers').insertOne(staffDoc),
      db.collection('salary_structures').updateOne(
        { schoolId: auth.schoolId, employeeId: id },
        { $set: salaryStructDoc },
        { upsert: true }
      ),
    ]);

    await appendMongoAuditLog({
      schoolId: auth.schoolId,
      schoolName: auth.school.name,
      actorId: auth.ctx.userId,
      actorName: auth.ctx.userName,
      actorRole: auth.ctx.role,
      action: `Added ${staffCategory} staff "${name}" (${employeeId}, ${designation})`,
      module: 'Faculty & Staff',
      targetType: 'teacher',
      targetId: id,
      ipAddress: auth.ctx.ip,
    });

    return NextResponse.json(
      { success: true, staff: { ...cleanDoc(staffDoc), salaryStructure: cleanDoc(salaryStructDoc) } },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to add faculty/staff member.' },
      { status: 500 }
    );
  }
}
