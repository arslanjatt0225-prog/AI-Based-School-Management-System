import { NextResponse } from 'next/server';
import { getMongoDb, cleanDoc, appendMongoAuditLog } from '@/lib/mongodb/repo';
import { sanitizePayload, safeString } from '@/lib/mongodb/tenantScope';
import {
  authorizeHrFinance,
  ensureExpenseCategories,
  isValidIsoDate,
  parseMonthYear,
  normalizePaymentMethod,
  validateReceiptImageInput,
  roundMoney,
} from '@/lib/server/hrFinanceEngine';

export const dynamic = 'force-dynamic';

/**
 * GET /api/finance/expenses?period=daily|monthly|yearly|range|all&date=&month=&year=&from=&to=&categoryId=&vendor=&paymentMethod=&q=&includeVoided=false&schoolId=
 */
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const auth = await authorizeHrFinance(request, 'expenses:read', searchParams.get('schoolId'), 'read');
    if (auth.errorResponse) return auth.errorResponse;

    const db = await getMongoDb();
    const categories = await ensureExpenseCategories(auth.schoolId);

    const period = String(searchParams.get('period') || 'monthly').toLowerCase();
    const includeVoided = searchParams.get('includeVoided') === 'true';
    const filter = { schoolId: auth.schoolId };
    if (!includeVoided) filter.status = 'active';

    const todayIso = new Date().toISOString().slice(0, 10);

    if (period === 'daily') {
      const date = String(searchParams.get('date') || todayIso).trim();
      if (!isValidIsoDate(date)) {
        return NextResponse.json({ success: false, error: 'Invalid date (YYYY-MM-DD).' }, { status: 400 });
      }
      filter.expenseDate = date;
    } else if (period === 'monthly') {
      const ym = parseMonthYear(searchParams.get('month'), searchParams.get('year'));
      if (!ym) return NextResponse.json({ success: false, error: 'Invalid month or year.' }, { status: 400 });
      filter.month = ym.month;
      filter.year = ym.year;
    } else if (period === 'yearly') {
      const year = Number(searchParams.get('year') || new Date().getUTCFullYear());
      if (!Number.isInteger(year) || year < 2000 || year > 2100) {
        return NextResponse.json({ success: false, error: 'Invalid year.' }, { status: 400 });
      }
      filter.year = year;
    } else if (period === 'range') {
      const from = String(searchParams.get('from') || '').trim();
      const to = String(searchParams.get('to') || '').trim();
      if (isValidIsoDate(from) && isValidIsoDate(to)) {
        filter.expenseDate = { $gte: from, $lte: to };
      }
    }

    const categoryId = String(searchParams.get('categoryId') || '').trim();
    const paymentMethod = String(searchParams.get('paymentMethod') || '').trim();
    const vendor = String(searchParams.get('vendor') || '').trim().toLowerCase();
    const q = String(searchParams.get('q') || '').trim().toLowerCase();

    if (categoryId && categoryId !== 'all') filter.categoryId = categoryId;
    if (paymentMethod && paymentMethod !== 'all') {
      const norm = normalizePaymentMethod(paymentMethod);
      if (norm) filter.paymentMethod = norm;
    }

    let items = (
      await db
        .collection('school_expenses')
        .find(filter)
        .sort({ expenseDate: -1, createdAt: -1 })
        .toArray()
    ).map(cleanDoc);

    if (vendor && vendor !== 'all') {
      items = items.filter((e) => String(e.vendorName || '').toLowerCase() === vendor);
    }
    if (q) {
      items = items.filter((e) =>
        [e.title, e.voucherNumber, e.categoryName, e.vendorName, e.invoiceNumber, e.description, e.remarks]
          .filter(Boolean)
          .some((v) => String(v).toLowerCase().includes(q))
      );
    }

    const activeItems = items.filter((e) => e.status === 'active');
    const totalAmount = roundMoney(activeItems.reduce((s, e) => s + (Number(e.amount) || 0), 0));

    // Rollups by category, vendor, and payment method
    const byCategoryMap = new Map();
    const byVendorMap = new Map();
    const byMethodMap = new Map();

    for (const e of activeItems) {
      const amt = Number(e.amount) || 0;
      const ck = e.categoryId || e.categoryName;
      const cPrev = byCategoryMap.get(ck) || { categoryId: e.categoryId, categoryName: e.categoryName, amount: 0, count: 0 };
      cPrev.amount = roundMoney(cPrev.amount + amt);
      cPrev.count += 1;
      byCategoryMap.set(ck, cPrev);

      const vk = e.vendorName || 'Unspecified Vendor';
      const vPrev = byVendorMap.get(vk) || { vendorName: vk, amount: 0, count: 0 };
      vPrev.amount = roundMoney(vPrev.amount + amt);
      vPrev.count += 1;
      byVendorMap.set(vk, vPrev);

      const mk = e.paymentMethod || 'Other';
      const mPrev = byMethodMap.get(mk) || { paymentMethod: mk, amount: 0, count: 0 };
      mPrev.amount = roundMoney(mPrev.amount + amt);
      mPrev.count += 1;
      byMethodMap.set(mk, mPrev);
    }

    return NextResponse.json(
      {
        success: true,
        expenses: items,
        categories,
        totals: {
          count: activeItems.length,
          totalAmount,
          voidedCount: items.length - activeItems.length,
        },
        byCategory: Array.from(byCategoryMap.values()).sort((a, b) => b.amount - a.amount),
        byVendor: Array.from(byVendorMap.values()).sort((a, b) => b.amount - a.amount),
        byMethod: Array.from(byMethodMap.values()).sort((a, b) => b.amount - a.amount),
        currencySymbol: auth.settings.currencySymbol || 'Rs.',
      },
      { headers: { 'Cache-Control': 'no-store' } }
    );
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load expenses.' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/finance/expenses
 * Records a new school expense with strict validation, receipt image verification,
 * and accidental duplicate submission protection (idempotencyKey + 2-minute content check).
 */
export async function POST(request) {
  try {
    const body = sanitizePayload(await request.json().catch(() => null)) || {};
    const auth = await authorizeHrFinance(request, 'expenses:write', body.schoolId, 'write');
    if (auth.errorResponse) return auth.errorResponse;

    const title = safeString(String(body.title || ''), 180);
    if (!title) {
      return NextResponse.json({ success: false, error: 'Expense Title is required.' }, { status: 400 });
    }

    const amount = roundMoney(Number(body.amount));
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ success: false, error: 'Expense Amount must be greater than zero.' }, { status: 400 });
    }

    const expenseDate = String(body.expenseDate || '').trim();
    if (!isValidIsoDate(expenseDate)) {
      return NextResponse.json({ success: false, error: 'Expense Date must be a valid date (YYYY-MM-DD).' }, { status: 400 });
    }

    const paymentMethod = normalizePaymentMethod(body.paymentMethod);
    if (!paymentMethod) {
      return NextResponse.json({ success: false, error: 'Invalid Payment Method.' }, { status: 400 });
    }

    const categories = await ensureExpenseCategories(auth.schoolId);
    const catId = safeString(String(body.categoryId || ''), 100);
    const catNameInput = safeString(String(body.categoryName || ''), 100);
    const matchedCat =
      categories.find((c) => c.id === catId) ||
      categories.find((c) => c.name.toLowerCase() === catNameInput.toLowerCase());

    if (!matchedCat) {
      return NextResponse.json({ success: false, error: 'Please select a valid Expense Category.' }, { status: 400 });
    }

    // Prevent accidental double-counting if user tries to enter Faculty Salaries manually without confirming
    if (matchedCat.isSalarySystemCategory && body.confirmManualSalaryEntry !== true) {
      return NextResponse.json(
        {
          success: false,
          code: 'USE_PAYROLL_MODULE',
          error:
            'Faculty salaries are automatically recognized when you approve Monthly Payroll. Record salary payments in the Payroll module to avoid double-counting.',
        },
        { status: 400 }
      );
    }

    let receiptImageUrl = '';
    let receiptMeta = null;
    if (body.receiptImageUrl) {
      const check = validateReceiptImageInput(body.receiptImageUrl);
      if (!check.valid) {
        return NextResponse.json({ success: false, code: check.code, error: check.error }, { status: 400 });
      }
      receiptImageUrl = check.dataUrl;
      receiptMeta = check.meta;
    }

    const db = await getMongoDb();
    const idempotencyKey = safeString(String(body.idempotencyKey || ''), 100);
    if (idempotencyKey) {
      const dupKey = await db.collection('school_expenses').findOne({
        schoolId: auth.schoolId,
        idempotencyKey,
      });
      if (dupKey) {
        return NextResponse.json(
          {
            success: false,
            code: 'DUPLICATE_SUBMISSION',
            error: 'This expense submission was already recorded.',
            expense: cleanDoc(dupKey),
          },
          { status: 409 }
        );
      }
    }

    const invoiceNumber = safeString(String(body.invoiceNumber || ''), 100);
    const vendorName = safeString(String(body.vendorName || ''), 140);

    // Recent accidental double-click guard (same title + amount + date + vendor within 120 seconds)
    if (!body.allowDuplicate) {
      const twoMinAgo = new Date(Date.now() - 120 * 1000).toISOString();
      const recentDup = await db.collection('school_expenses').findOne({
        schoolId: auth.schoolId,
        status: 'active',
        title,
        amount,
        expenseDate,
        vendorName,
        createdAt: { $gte: twoMinAgo },
      });
      if (recentDup) {
        return NextResponse.json(
          {
            success: false,
            code: 'DUPLICATE_SUBMISSION',
            error: 'An identical expense was just recorded moments ago. Duplicate submission blocked.',
            expense: cleanDoc(recentDup),
          },
          { status: 409 }
        );
      }
    }

    const [year, month] = expenseDate.split('-').map(Number);
    const now = new Date().toISOString();
    const id = `exp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const seqCount = (await db.collection('school_expenses').countDocuments({ schoolId: auth.schoolId, year })) + 1;
    const voucherNumber = `EXP-${year}${String(month).padStart(2, '0')}-${String(seqCount).padStart(4, '0')}`;

    const doc = {
      id,
      schoolId: auth.schoolId,
      voucherNumber,
      title,
      categoryId: matchedCat.id,
      categoryName: matchedCat.name,
      isSalaryCategory: Boolean(matchedCat.isSalarySystemCategory),
      amount,
      expenseDate,
      month,
      year,
      paymentMethod,
      vendorName,
      invoiceNumber,
      description: safeString(String(body.description || ''), 600),
      remarks: safeString(String(body.remarks || ''), 400),
      receiptImageUrl,
      receiptMeta,
      idempotencyKey,
      status: 'active',
      voidedAt: '',
      voidedBy: '',
      voidReason: '',
      recordedBy: auth.ctx.userName || auth.ctx.email || '',
      recordedById: auth.ctx.userId || '',
      updatedBy: auth.ctx.userName || auth.ctx.email || '',
      editHistory: [],
      createdAt: now,
      updatedAt: now,
    };

    await db.collection('school_expenses').insertOne(doc);

    await appendMongoAuditLog({
      schoolId: auth.schoolId,
      schoolName: auth.school.name,
      actorId: auth.ctx.userId,
      actorName: auth.ctx.userName,
      actorRole: auth.ctx.role,
      action: `Recorded expense ${voucherNumber}: "${title}" (${matchedCat.name}) — ${amount} via ${paymentMethod}`,
      module: 'Expenses',
      targetType: 'school_expense',
      targetId: id,
      ipAddress: auth.ctx.ip,
    });

    return NextResponse.json({ success: true, expense: cleanDoc(doc) }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to record expense.' },
      { status: 500 }
    );
  }
}
