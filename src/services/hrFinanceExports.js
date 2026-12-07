import { jsPDF } from 'jspdf';

export const MONTH_OPTIONS = [
  { value: 1, label: 'January' },
  { value: 2, label: 'February' },
  { value: 3, label: 'March' },
  { value: 4, label: 'April' },
  { value: 5, label: 'May' },
  { value: 6, label: 'June' },
  { value: 7, label: 'July' },
  { value: 8, label: 'August' },
  { value: 9, label: 'September' },
  { value: 10, label: 'October' },
  { value: 11, label: 'November' },
  { value: 12, label: 'December' },
];

export const PAYMENT_METHOD_OPTIONS = [
  'Cash',
  'Bank Transfer',
  'JazzCash',
  'EasyPaisa',
  'Cheque',
  'Other',
];

export const DESIGNATION_OPTIONS = [
  'Teacher',
  'Senior Teacher',
  'Subject Specialist',
  'Principal',
  'Vice Principal',
  'Coordinator',
  'Accountant',
  'Receptionist',
  'Office Staff',
  'Librarian',
  'Lab Assistant',
  'IT Administrator',
  'Support Staff',
  'Security Guard',
  'Driver',
];

export function formatMoney(amount, symbol = 'Rs.') {
  const n = Number(amount) || 0;
  const formatted = n.toLocaleString('en-PK', {
    minimumFractionDigits: n % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `${symbol} ${formatted}`;
}

export function getMonthName(m) {
  return MONTH_OPTIONS.find((x) => x.value === Number(m))?.label || String(m);
}

/**
 * Neutralize spreadsheet formula injection (=, +, -, @, tab, CR) before exporting to CSV/Excel.
 */
function safeSpreadsheetCell(val) {
  const raw = val === null || val === undefined ? '' : String(val);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

/**
 * Download UTF-8 BOM CSV file that opens cleanly in Microsoft Excel & Google Sheets.
 */
export function downloadExcelCsv(filename, headers, rows) {
  const lines = [
    headers.map(safeSpreadsheetCell).join(','),
    ...rows.map((row) => row.map(safeSpreadsheetCell).join(',')),
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.csv') ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function tryAddLogo(doc, logoUrl, x, y, w, h) {
  if (!logoUrl || typeof logoUrl !== 'string') return;
  if (!logoUrl.startsWith('data:image/')) return;
  try {
    const fmt = logoUrl.includes('image/png')
      ? 'PNG'
      : logoUrl.includes('image/webp')
        ? 'WEBP'
        : 'JPEG';
    doc.addImage(logoUrl, fmt, x, y, w, h);
  } catch {
    // Ignore unsupported logo format in PDF
  }
}

function drawPdfHeader(doc, school, title, subtitle) {
  const pageW = doc.internal.pageSize.getWidth();
  doc.setFillColor(30, 40, 91);
  doc.rect(0, 0, pageW, 28, 'F');

  const hasLogo = school?.logoUrl && school.logoUrl.startsWith('data:image/');
  if (hasLogo) {
    tryAddLogo(doc, school.logoUrl, 12, 5, 18, 18);
  }
  const textX = hasLogo ? 35 : 14;
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(String(school?.name || 'SchoolPro'), textX, 12);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const sub = [school?.campusName, school?.contactPhone, school?.address].filter(Boolean).join(' • ');
  if (sub) doc.text(sub.slice(0, 95), textX, 18);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(title, pageW - 14, 12, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.text(subtitle, pageW - 14, 18, { align: 'right' });
  doc.setTextColor(20, 24, 46);
}

/**
 * Generate & download a professional tabular PDF report using jsPDF.
 */
export function exportTablePdf({
  filename,
  school,
  title,
  subtitle,
  summaryCards = [],
  headers = [],
  rows = [],
  footerNote = '',
  landscape = false,
}) {
  const doc = new jsPDF({ orientation: landscape ? 'landscape' : 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 12;
  const usableW = pageW - margin * 2;

  drawPdfHeader(doc, school, title, subtitle);

  let y = 35;

  if (summaryCards.length > 0) {
    const gap = 3;
    const cardW = (usableW - gap * (summaryCards.length - 1)) / summaryCards.length;
    summaryCards.forEach((c, idx) => {
      const cx = margin + idx * (cardW + gap);
      doc.setFillColor(244, 246, 252);
      doc.setDrawColor(214, 220, 236);
      doc.roundedRect(cx, y, cardW, 15, 2, 2, 'FD');
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7);
      doc.setTextColor(90, 100, 120);
      doc.text(String(c.label || '').slice(0, 28), cx + 3, y + 5.5);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(20, 24, 46);
      doc.text(String(c.value || '').slice(0, 26), cx + 3, y + 11.8);
    });
    y += 21;
  }

  const colCount = Math.max(1, headers.length);
  const colW = usableW / colCount;
  const drawTableHeader = (currY) => {
    doc.setFillColor(232, 236, 248);
    doc.rect(margin, currY, usableW, 7.5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(30, 40, 91);
    headers.forEach((h, i) => {
      doc.text(String(h).slice(0, 22), margin + i * colW + 2, currY + 5);
    });
    return currY + 7.5;
  };

  y = drawTableHeader(y);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);

  rows.forEach((row, rIdx) => {
    if (y > pageH - 22) {
      doc.addPage();
      drawPdfHeader(doc, school, title, `${subtitle} (cont.)`);
      y = drawTableHeader(34);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(7.5);
    }
    if (rIdx % 2 === 1) {
      doc.setFillColor(249, 250, 253);
      doc.rect(margin, y, usableW, 6.8, 'F');
    }
    doc.setDrawColor(232, 236, 244);
    doc.line(margin, y + 6.8, margin + usableW, y + 6.8);
    doc.setTextColor(30, 41, 59);
    row.forEach((cell, i) => {
      doc.text(String(cell ?? '').slice(0, 28), margin + i * colW + 2, y + 4.6);
    });
    y += 6.8;
  });

  if (footerNote) {
    if (y > pageH - 18) {
      doc.addPage();
      y = 20;
    }
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(footerNote.slice(0, 140), margin, y + 8);
  }

  doc.setFontSize(7);
  doc.setTextColor(130, 140, 160);
  doc.text(`Generated on ${new Date().toLocaleString()}`, margin, pageH - 8);
  doc.text('System-verified record from MongoDB', pageW - margin, pageH - 8, { align: 'right' });

  doc.save(filename.endsWith('.pdf') ? filename : `${filename}.pdf`);
}

/**
 * Generate & download a professional printable Salary Slip PDF.
 */
export function exportSalarySlipPdf(payroll, school, currencySymbol = 'Rs.') {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 14;
  const usableW = pageW - margin * 2;
  const periodLabel = `${getMonthName(payroll.month)} ${payroll.year}`;

  drawPdfHeader(doc, school, 'SALARY PAYSLIP', `${periodLabel} • ${payroll.slipNumber || payroll.id}`);

  let y = 36;
  // Employee info box
  doc.setFillColor(246, 248, 253);
  doc.setDrawColor(214, 220, 236);
  doc.roundedRect(margin, y, usableW, 28, 2.5, 2.5, 'FD');

  doc.setFontSize(8.5);
  const leftFields = [
    ['Employee Name', payroll.employeeName],
    ['Employee ID', payroll.employeeCode || payroll.employeeId],
    ['Designation', payroll.designation || 'Teacher'],
    ['Department', payroll.department || 'General'],
  ];
  const rightFields = [
    ['Salary Period', periodLabel],
    ['Salary Mode', payroll.salaryType === 'per_day' ? 'Per-Day Rate' : 'Fixed Monthly'],
    ['Approval Status', String(payroll.approvalStatus || 'draft').toUpperCase()],
    ['Payment Status', String(payroll.paymentStatus || 'unpaid').replace('_', ' ').toUpperCase()],
  ];

  leftFields.forEach(([k, v], i) => {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text(`${k}:`, margin + 4, y + 6.5 + i * 5.8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(String(v || '—'), margin + 36, y + 6.5 + i * 5.8);
  });
  rightFields.forEach(([k, v], i) => {
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text(`${k}:`, margin + usableW / 2 + 4, y + 6.5 + i * 5.8);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(15, 23, 42);
    doc.text(String(v || '—'), margin + usableW / 2 + 36, y + 6.5 + i * 5.8);
  });

  y += 35;

  // Attendance summary bar
  const att = payroll.attendanceSummary || {};
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(30, 40, 91);
  doc.text('Attendance Summary', margin, y);
  y += 3;
  doc.setFillColor(248, 250, 252);
  doc.rect(margin, y, usableW, 11, 'FD');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(30, 41, 59);
  doc.text(
    `Working Days: ${att.totalWorkingDays ?? 0}   |   Present: ${att.presentDays ?? 0}   |   Late: ${att.lateDays ?? 0}   |   Half Day: ${att.halfDays ?? 0}   |   Absent: ${att.absentDays ?? 0}   |   Leave: ${att.approvedLeaveDays ?? 0}   |   Rate: ${att.attendancePercentage ?? 0}%`,
    margin + 4,
    y + 6.8
  );

  y += 19;

  // Earnings vs Deductions table
  const halfW = (usableW - 6) / 2;
  doc.setFillColor(232, 245, 238);
  doc.rect(margin, y, halfW, 7.5, 'F');
  doc.setFillColor(254, 236, 236);
  doc.rect(margin + halfW + 6, y, halfW, 7.5, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(6, 95, 70);
  doc.text('EARNINGS', margin + 3, y + 5);
  doc.text('AMOUNT', margin + halfW - 3, y + 5, { align: 'right' });

  doc.setTextColor(153, 27, 27);
  doc.text('DEDUCTIONS & ADJUSTMENTS', margin + halfW + 9, y + 5);
  doc.text('AMOUNT', margin + usableW - 3, y + 5, { align: 'right' });

  const earnings = [
    ['Basic Monthly Salary', payroll.basicSalary],
    ['Allowances', payroll.allowances],
    ['Bonuses', payroll.bonuses],
    ['Overtime', payroll.overtime],
    ['Other Adjustment (+/-)', payroll.otherAdjustment || 0],
  ];
  const deductions = [
    ['Attendance Deduction', payroll.attendanceDeduction || 0],
    ['Standard Deductions', payroll.deductions || 0],
    ['Advance Salary Adjustment', payroll.advanceAdjustment || 0],
  ];

  y += 7.5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  const maxRows = Math.max(earnings.length, deductions.length);
  for (let i = 0; i < maxRows; i++) {
    doc.setDrawColor(226, 232, 240);
    doc.rect(margin, y, halfW, 7);
    doc.rect(margin + halfW + 6, y, halfW, 7);
    if (earnings[i]) {
      doc.text(earnings[i][0], margin + 3, y + 4.8);
      doc.text(formatMoney(earnings[i][1], currencySymbol), margin + halfW - 3, y + 4.8, { align: 'right' });
    }
    if (deductions[i]) {
      doc.text(deductions[i][0], margin + halfW + 9, y + 4.8);
      doc.text(formatMoney(deductions[i][1], currencySymbol), margin + usableW - 3, y + 4.8, { align: 'right' });
    }
    y += 7;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFillColor(241, 245, 249);
  doc.rect(margin, y, halfW, 7.5, 'FD');
  doc.rect(margin + halfW + 6, y, halfW, 7.5, 'FD');
  doc.text('Gross Salary', margin + 3, y + 5);
  doc.text(formatMoney(payroll.grossSalary, currencySymbol), margin + halfW - 3, y + 5, { align: 'right' });
  doc.text('Total Deductions', margin + halfW + 9, y + 5);
  doc.text(formatMoney(payroll.totalDeductions, currencySymbol), margin + usableW - 3, y + 5, { align: 'right' });

  y += 14;

  // Net / Paid / Balance summary strip
  const boxW = (usableW - 8) / 3;
  const kpis = [
    ['NET PAYABLE SALARY', formatMoney(payroll.netPayableSalary, currencySymbol), [30, 40, 91]],
    ['TOTAL AMOUNT PAID', formatMoney(payroll.amountPaid, currencySymbol), [6, 95, 70]],
    ['REMAINING BALANCE', formatMoney(payroll.remainingBalance, currencySymbol), payroll.remainingBalance > 0 ? [180, 83, 9] : [6, 95, 70]],
  ];
  kpis.forEach(([label, val, rgb], idx) => {
    const bx = margin + idx * (boxW + 4);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(...rgb);
    doc.roundedRect(bx, y, boxW, 17, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(...rgb);
    doc.text(label, bx + 3.5, y + 5.8);
    doc.setFontSize(11);
    doc.text(val, bx + 3.5, y + 13);
  });

  y += 25;

  // Payment Transactions History
  const txs = payroll.transactions || [];
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(30, 40, 91);
  doc.text(`Payment Transaction History (${txs.length})`, margin, y);
  y += 3;

  const tHeaders = ['Receipt #', 'Date', 'Type', 'Method', 'Reference', 'Amount'];
  const tWidths = [30, 24, 18, 28, 50, usableW - 150];
  doc.setFillColor(232, 236, 248);
  doc.rect(margin, y, usableW, 7, 'F');
  doc.setFontSize(7.5);
  let txX = margin;
  tHeaders.forEach((h, i) => {
    doc.text(h, txX + 2, y + 4.8);
    txX += tWidths[i];
  });
  y += 7;

  doc.setFont('helvetica', 'normal');
  if (txs.length === 0) {
    doc.rect(margin, y, usableW, 8);
    doc.setTextColor(100, 116, 139);
    doc.text('No payment transactions recorded yet for this period.', margin + 3, y + 5.2);
    y += 8;
  } else {
    txs.forEach((t) => {
      doc.setDrawColor(226, 232, 240);
      doc.rect(margin, y, usableW, 6.8);
      doc.setTextColor(t.type === 'reversal' ? 185 : 30, t.type === 'reversal' ? 28 : 41, t.type === 'reversal' ? 28 : 59);
      const vals = [
        t.receiptNumber || t.id.slice(-8),
        t.paymentDate || '',
        t.type === 'reversal' ? 'Reversal' : 'Payment',
        t.paymentMethod || '',
        (t.transactionReference || t.remarks || '—').slice(0, 26),
        formatMoney(t.amount, currencySymbol),
      ];
      let cx = margin;
      vals.forEach((v, i) => {
        doc.text(String(v), cx + 2, y + 4.6);
        cx += tWidths[i];
      });
      y += 6.8;
    });
  }

  if (payroll.adjustmentRemarks) {
    y += 7;
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(`Remarks: ${String(payroll.adjustmentRemarks).slice(0, 120)}`, margin, y);
  }

  // Signature area
  const sigY = Math.max(y + 26, 248);
  doc.setDrawColor(148, 163, 184);
  doc.line(margin, sigY, margin + 52, sigY);
  doc.line(pageW / 2 - 26, sigY, pageW / 2 + 26, sigY);
  doc.line(pageW - margin - 52, sigY, pageW - margin, sigY);

  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Employee Signature', margin + 26, sigY + 5, { align: 'center' });
  doc.text('Accountant / Prepared By', pageW / 2, sigY + 5, { align: 'center' });
  doc.text('Principal / Authorized Sign', pageW - margin - 26, sigY + 5, { align: 'center' });

  doc.setFontSize(7);
  doc.setTextColor(148, 163, 184);
  doc.text(`Printed ${new Date().toLocaleString()} • SchoolPro Payroll`, margin, 286);

  const safeEmp = String(payroll.employeeName || 'employee').replace(/[^a-zA-Z0-9]+/g, '_');
  doc.save(`Payslip_${safeEmp}_${payroll.year}_${String(payroll.month).padStart(2, '0')}.pdf`);
}

/**
 * Generate & download a printable Expense Voucher PDF.
 */
export function exportExpenseVoucherPdf(expense, school, currencySymbol = 'Rs.') {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const margin = 14;
  const usableW = pageW - margin * 2;

  drawPdfHeader(
    doc,
    school,
    expense.status === 'voided' ? 'EXPENSE VOUCHER (VOIDED)' : 'EXPENSE PAYMENT VOUCHER',
    `${expense.voucherNumber} • ${expense.expenseDate}`
  );

  let y = 38;
  doc.setFillColor(246, 248, 253);
  doc.setDrawColor(214, 220, 236);
  doc.roundedRect(margin, y, usableW, 66, 2.5, 2.5, 'FD');

  const rows = [
    ['Voucher Number', expense.voucherNumber],
    ['Expense Title', expense.title],
    ['Category', expense.categoryName],
    ['Expense Date', expense.expenseDate],
    ['Amount Paid', formatMoney(expense.amount, currencySymbol)],
    ['Payment Method', expense.paymentMethod],
    ['Paid To / Vendor', expense.vendorName || '—'],
    ['Invoice / Receipt #', expense.invoiceNumber || '—'],
    ['Recorded By', expense.recordedBy || '—'],
    ['Status', String(expense.status || 'active').toUpperCase()],
  ];

  rows.forEach(([k, v], i) => {
    const ry = y + 7 + i * 6;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text(`${k}:`, margin + 5, ry);
    doc.setFont('helvetica', k === 'Amount Paid' ? 'bold' : 'normal');
    doc.setTextColor(k === 'Amount Paid' ? 30 : 15, k === 'Amount Paid' ? 40 : 23, k === 'Amount Paid' ? 91 : 42);
    doc.text(String(v || '—').slice(0, 75), margin + 48, ry);
  });

  y += 74;
  if (expense.description || expense.remarks) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 40, 91);
    doc.text('Description & Remarks', margin, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(51, 65, 85);
    const wrapped = doc.splitTextToSize(
      [expense.description, expense.remarks ? `Remarks: ${expense.remarks}` : ''].filter(Boolean).join('\n'),
      usableW
    );
    doc.text(wrapped, margin, y);
    y += wrapped.length * 4.8 + 8;
  }

  if (expense.receiptImageUrl && expense.receiptImageUrl.startsWith('data:image/')) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 40, 91);
    doc.text('Attached Bill / Receipt Image', margin, y);
    y += 4;
    tryAddLogo(doc, expense.receiptImageUrl, margin, y, 75, 55);
    y += 62;
  }

  const sigY = Math.max(y + 22, 235);
  doc.setDrawColor(148, 163, 184);
  doc.line(margin, sigY, margin + 52, sigY);
  doc.line(pageW / 2 - 26, sigY, pageW / 2 + 26, sigY);
  doc.line(pageW - margin - 52, sigY, pageW - margin, sigY);
  doc.setFontSize(8);
  doc.setTextColor(71, 85, 105);
  doc.text('Received By (Vendor)', margin + 26, sigY + 5, { align: 'center' });
  doc.text('Prepared By', pageW / 2, sigY + 5, { align: 'center' });
  doc.text('Approved By', pageW - margin - 26, sigY + 5, { align: 'center' });

  doc.save(`Voucher_${expense.voucherNumber || expense.id}.pdf`);
}
