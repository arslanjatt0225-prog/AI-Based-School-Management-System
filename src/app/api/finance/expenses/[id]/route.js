import { NextResponse } from 'next/server';
import { getMongoDb, cleanDoc, appendMongoAuditLog } from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import {
  authorizeHrFinance,
  ensureExpenseCategories,
  isValidIsoDate,
  normalizePaymentMethod,
  validateReceiptImageInput,
  roundMoney,
} from '@/lib/server/hrFinanceEngine';

export const dynamic = 'force-dynamic';

export async function GET(request, context) {
  try {
    const { id } = await context.params;
    const safeId = safeString(id, 100);
    const { searchParams } = new URL(request.url);
    const auth = await authorizeHrFinance(request, 'expenses:read', searchParams.get('schoolId'), 'read');
    if (auth.errorResponse) return auth.errorResponse;

    const db = await getMongoDb();
    const exp = await db.collection('school_expenses').findOne({ schoolId: auth.schoolId, id: safeId });
    if (!exp) return NextResponse.json({ success: false, error: 'Expense not found.' }, { status: 404 });

    return NextResponse.json({ success: true, expense: cleanDoc(exp) });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load expense.' }, { status: 500 });
  }
}

export async function PATCH(request, context) {
  try {
    const { id } = await context.params;
    const safeId = safeString(id, 100);
    const body = sanitizePayload(await request.json().catch(() => null)) || {};
    const auth = await authorizeHrFinance(request, 'expenses:write', body.schoolId, 'write');
    if (auth.errorResponse) return auth.errorResponse;

    const db = await getMongoDb();
    const existing = await db.collection('school_expenses').findOne({ schoolId: auth.schoolId, id: safeId });
    if (!existing) return NextResponse.json({ success: false, error: 'Expense not found.' }, { status: 404 });
    if (existing.status === 'voided') {
      return NextResponse.json({ success: false, error: 'Cannot edit a voided expense record.' }, { status: 400 });
    }

    const patch = {};
    if (body.title !== undefined) {
      const t = safeString(String(body.title || ''), 180);
      if (!t) return NextResponse.json({ success: false, error: 'Expense Title cannot be empty.' }, { status: 400 });
      patch.title = t;
    }
    if (body.amount !== undefined) {
      const amt = roundMoney(Number(body.amount));
      if (!Number.isFinite(amt) || amt <= 0) {
        return NextResponse.json({ success: false, error: 'Expense Amount must be greater than zero.' }, { status: 400 });
      }
      patch.amount = amt;
    }
    if (body.expenseDate !== undefined) {
      const dt = String(body.expenseDate || '').trim();
      if (!isValidIsoDate(dt)) {
        return NextResponse.json({ success: false, error: 'Invalid date (YYYY-MM-DD).' }, { status: 400 });
      }
      const [y, m] = dt.split('-').map(Number);
      patch.expenseDate = dt;
      patch.month = m;
      patch.year = y;
    }
    if (body.paymentMethod !== undefined) {
      const pm = normalizePaymentMethod(body.paymentMethod);
      if (!pm) return NextResponse.json({ success: false, error: 'Invalid Payment Method.' }, { status: 400 });
      patch.paymentMethod = pm;
    }
    if (body.categoryId !== undefined) {
      const cats = await ensureExpenseCategories(auth.schoolId);
      const matched = cats.find((c) => c.id === String(body.categoryId));
      if (!matched) return NextResponse.json({ success: false, error: 'Invalid Expense Category.' }, { status: 400 });
      if (matched.isSalarySystemCategory && body.confirmManualSalaryEntry !== true) {
        return NextResponse.json(
          { success: false, error: 'Use the Monthly Payroll module for faculty salaries to prevent double-counting.' },
          { status: 400 }
        );
      }
      patch.categoryId = matched.id;
      patch.categoryName = matched.name;
      patch.isSalaryCategory = Boolean(matched.isSalarySystemCategory);
    }
    if (body.vendorName !== undefined) patch.vendorName = safeString(String(body.vendorName || ''), 140);
    if (body.invoiceNumber !== undefined) patch.invoiceNumber = safeString(String(body.invoiceNumber || ''), 100);
    if (body.description !== undefined) patch.description = safeString(String(body.description || ''), 600);
    if (body.remarks !== undefined) patch.remarks = safeString(String(body.remarks || ''), 400);

    if (body.receiptImageUrl !== undefined) {
      const check = validateReceiptImageInput(body.receiptImageUrl);
      if (!check.valid) {
        return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: 400 });
      }
      patch.receiptImageUrl = check.dataUrl;
      patch.receiptMeta = check.meta;
    }

    const now = new Date().toISOString();
    const auditEntry = {
      editedAt: now,
      editedBy: auth.ctx.userName || auth.ctx.email || '',
      previousAmount: existing.amount,
      newAmount: patch.amount ?? existing.amount,
      previousTitle: existing.title,
      newTitle: patch.title ?? existing.title,
      previousCategory: existing.categoryName,
      newCategory: patch.categoryName ?? existing.categoryName,
      reason: safeString(String(body.editReason || 'Updated expense details'), 300),
    };

    patch.updatedBy = auth.ctx.userName || auth.ctx.email || '';
    patch.updatedAt = now;
    patch.editHistory = [...(existing.editHistory || []).slice(-24), auditEntry];

    await db.collection('school_expenses').updateOne(
      { schoolId: auth.schoolId, id: safeId },
      { $set: patch }
    );

    const updated = await db.collection('school_expenses').findOne({ schoolId: auth.schoolId, id: safeId });
    await appendMongoAuditLog({
      schoolId: auth.schoolId,
      schoolName: auth.school.name,
      actorId: auth.ctx.userId,
      actorName: auth.ctx.userName,
      actorRole: auth.ctx.role,
      action: `Edited expense ${existing.voucherNumber}: "${updated.title}" (Prev: ${existing.amount} -> New: ${updated.amount})`,
      module: 'Expenses',
      targetType: 'school_expense',
      targetId: safeId,
      ipAddress: auth.ctx.ip,
    });

    return NextResponse.json({ success: true, expense: cleanDoc(updated) });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update expense.' }, { status: 500 });
  }
}

/**
 * DELETE /api/finance/expenses/[id]
 * Soft-voids the expense (never permanently erases financial transaction history).
 */
export async function DELETE(request, context) {
  try {
    const { id } = await context.params;
    const safeId = safeString(id, 100);
    const { searchParams } = new URL(request.url);
    const body = sanitizePayload(await request.json().catch(() => ({}))) || {};
    const auth = await authorizeHrFinance(request, 'expenses:void', body.schoolId || searchParams.get('schoolId'), 'write');
    if (auth.errorResponse) return auth.errorResponse;

    const db = await getMongoDb();
    const existing = await db.collection('school_expenses').findOne({ schoolId: auth.schoolId, id: safeId });
    if (!existing) return NextResponse.json({ success: false, error: 'Expense not found.' }, { status: 404 });
    if (existing.status === 'voided') {
      return NextResponse.json({ success: true, alreadyVoided: true, expense: cleanDoc(existing) });
    }

    const reason = safeString(String(body.reason || searchParams.get('reason') || 'Voided by administrator'), 400);
    const now = new Date().toISOString();
    const patch = {
      status: 'voided',
      voidedAt: now,
      voidedBy: auth.ctx.userName || auth.ctx.email || '',
      voidReason: reason,
      updatedBy: auth.ctx.userName || auth.ctx.email || '',
      updatedAt: now,
      editHistory: [
        ...(existing.editHistory || []).slice(-24),
        {
          editedAt: now,
          editedBy: auth.ctx.userName || auth.ctx.email || '',
          action: 'voided',
          reason,
        },
      ],
    };

    await db.collection('school_expenses').updateOne(
      { schoolId: auth.schoolId, id: safeId },
      { $set: patch }
    );

    await appendMongoAuditLog({
      schoolId: auth.schoolId,
      schoolName: auth.school.name,
      actorId: auth.ctx.userId,
      actorName: auth.ctx.userName,
      actorRole: auth.ctx.role,
      action: `Voided expense ${existing.voucherNumber}: "${existing.title}" (${existing.amount}) — ${reason}`,
      module: 'Expenses',
      severity: 'warning',
      targetType: 'school_expense',
      targetId: safeId,
      ipAddress: auth.ctx.ip,
    });

    return NextResponse.json({
      success: true,
      voided: true,
      expense: { ...cleanDoc(existing), ...patch },
    });
  } catch (err) {
    return NextResponse.json({ success: false, error: err?.message || 'Failed to void expense.' }, { status: 500 });
  }
}
