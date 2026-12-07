import { NextResponse } from 'next/server';
import { getMongoDb, cleanDoc, appendMongoAuditLog } from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import { authorizeHrFinance, ensureExpenseCategories } from '@/lib/server/hrFinanceEngine';

export const dynamic = 'force-dynamic';

/**
 * GET /api/finance/categories?schoolId=
 * Seeds predefined 20 school expense categories automatically on first load for the school.
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const auth = await authorizeHrFinance(request, 'expenses:read', searchParams.get('schoolId'), 'read');
    if (auth.errorResponse) return auth.errorResponse;

    const categories = await ensureExpenseCategories(auth.schoolId);
    return NextResponse.json(
      { success: true, categories },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load expense categories.' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/finance/categories
 * Adds a custom expense category for the school.
 */
export async function POST(request) {
  try {
    const body = sanitizePayload(await request.json().catch(() => null)) || {};
    const auth = await authorizeHrFinance(request, 'expenses:write', body.schoolId, 'write');
    if (auth.errorResponse) return auth.errorResponse;

    const name = safeString(String(body.name || ''), 100);
    if (!name) {
      return NextResponse.json({ success: false, error: 'Category name is required.' }, { status: 400 });
    }

    await ensureExpenseCategories(auth.schoolId);
    const db = await getMongoDb();
    const exists = await db.collection('expense_categories').findOne({
      schoolId: auth.schoolId,
      name: { $regex: `^${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, $options: 'i' },
    });
    if (exists) {
      return NextResponse.json(
        { success: false, error: `Expense category "${name}" already exists.` },
        { status: 409 }
      );
    }

    const colorRaw = String(body.color || '#4F46E5').trim();
    const color = /^#[0-9A-Fa-f]{6}$/.test(colorRaw) ? colorRaw : '#4F46E5';
    const code =
      safeString(String(body.code || ''), 16).toUpperCase() ||
      name.replace(/[^A-Za-z0-9]/g, '').slice(0, 5).toUpperCase() ||
      'CUST';

    const now = new Date().toISOString();
    const doc = {
      id: `ecat-${auth.schoolId}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      schoolId: auth.schoolId,
      name,
      code,
      color,
      isDefault: false,
      isSalarySystemCategory: false,
      isActive: true,
      description: safeString(String(body.description || ''), 300),
      createdAt: now,
      updatedAt: now,
    };

    await db.collection('expense_categories').insertOne(doc);

    await appendMongoAuditLog({
      schoolId: auth.schoolId,
      schoolName: auth.school.name,
      actorId: auth.ctx.userId,
      actorName: auth.ctx.userName,
      actorRole: auth.ctx.role,
      action: `Created custom expense category "${name}"`,
      module: 'Expenses',
      targetType: 'expense_category',
      targetId: doc.id,
      ipAddress: auth.ctx.ip,
    });

    return NextResponse.json({ success: true, category: cleanDoc(doc) }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to create expense category.' },
      { status: 500 }
    );
  }
}
