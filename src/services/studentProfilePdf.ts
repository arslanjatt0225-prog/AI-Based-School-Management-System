import { jsPDF } from 'jspdf';
import {
  AttendanceEntry,
  ExamMarksRecord,
  FeeChallan,
  School,
  SchoolClass,
  Student,
  StudentExamResult,
} from '../types';
import { sanitizeProfileFilename } from '../lib/subscriptionUtils';

export interface StudentProfileExportOptions {
  student: Student;
  school: School;
  studentClass?: SchoolClass;
  inchargeName?: string;
  inchargePhone?: string;
  subjectsWithTeachers?: { subject: string; teacher: string }[];
  attendanceRecords: AttendanceEntry[];
  feeChallans: FeeChallan[];
  examResults: StudentExamResult[];
  marksRecords: ExamMarksRecord[];
  includeAttendance?: boolean;
  includeExams?: boolean;
  includeFees?: boolean;
  includeDocuments?: boolean;
  generatedBy?: string;
}

function hexToRgb(hex?: string): [number, number, number] {
  const clean = (hex || '#1E3A8A').replace('#', '');
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return Number.isNaN(r) ? [30, 58, 138] : [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return Number.isNaN(r) ? [30, 58, 138] : [r, g, b];
  }
  return [30, 58, 138];
}

async function loadImageAsJpegDataUrl(src?: string): Promise<string | null> {
  if (!src || typeof window === 'undefined') return null;
  if (src.startsWith('data:image/jpeg') || src.startsWith('data:image/jpg')) {
    return src;
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timeout = setTimeout(() => resolve(null), 3500);

    img.onload = () => {
      clearTimeout(timeout);
      try {
        const w = Math.max(img.naturalWidth || img.width || 160, 120);
        const h = Math.max(img.naturalHeight || img.height || 160, 120);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(null);
          return;
        }
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.92));
      } catch {
        resolve(null);
      }
    };

    img.onerror = () => {
      clearTimeout(timeout);
      resolve(null);
    };

    img.src = src;
  });
}

export async function generateStudentProfilePDF(
  options: StudentProfileExportOptions
): Promise<{ doc: jsPDF; filename: string }> {
  const {
    student,
    school,
    studentClass,
    inchargeName,
    inchargePhone,
    subjectsWithTeachers = [],
    attendanceRecords,
    feeChallans,
    examResults,
    marksRecords,
    includeAttendance = false,
    includeExams = false,
    includeFees = false,
    includeDocuments = false,
    generatedBy = 'School Administration',
  } = options;

  // Strict multi-tenant isolation guard
  if (student.schoolId && school.id && student.schoolId !== school.id) {
    throw new Error('Cross-school export prevented: student belongs to another institution.');
  }

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210
  const pageHeight = doc.internal.pageSize.getHeight(); // 297
  const margin = 14;
  const contentWidth = pageWidth - margin * 2;
  const primaryRgb = hexToRgb(school.primaryColor || '#1E3A8A');
  const darkSlate: [number, number, number] = [20, 24, 46];
  const mutedSlate: [number, number, number] = [100, 116, 139];
  const borderGray: [number, number, number] = [226, 232, 240];

  const [logoDataUrl, photoDataUrl] = await Promise.all([
    loadImageAsJpegDataUrl(school.logoUrl),
    loadImageAsJpegDataUrl(student.photoUrl),
  ]);

  let y = margin;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 18) {
      doc.addPage();
      y = margin;
      // Continuation mini header
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(...mutedSlate);
      doc.text(`${school.name} — Student Profile: ${student.name} (${student.admissionNo})`, margin, y);
      y += 3;
      doc.setDrawColor(...borderGray);
      doc.setLineWidth(0.25);
      doc.line(margin, y, pageWidth - margin, y);
      y += 6;
    }
  };

  // --- 1. INSTITUTIONAL LETTERHEAD ---
  doc.setFillColor(...primaryRgb);
  doc.rect(margin, y, contentWidth, 2.2, 'F');
  y += 4.5;

  const logoSize = 18;
  if (logoDataUrl) {
    try {
      doc.setDrawColor(...borderGray);
      doc.setLineWidth(0.3);
      doc.roundedRect(margin, y, logoSize, logoSize, 2, 2);
      doc.addImage(logoDataUrl, 'JPEG', margin + 1, y + 1, logoSize - 2, logoSize - 2);
    } catch {
      // Fallback box
    }
  } else {
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(margin, y, logoSize, logoSize, 2, 2, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...primaryRgb);
    doc.text(school.code.slice(0, 4), margin + logoSize / 2, y + logoSize / 2 + 1.5, { align: 'center' });
  }

  const textLeft = margin + logoSize + 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...darkSlate);
  doc.text(school.name.toUpperCase(), textLeft, y + 5.5);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...mutedSlate);
  doc.text(`${school.campusName} · ${school.board}`, textLeft, y + 10.5);
  doc.text(`${school.address} · Tel: ${school.contactPhone} · ${school.contactEmail}`, textLeft, y + 15);

  // Right document tag
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...primaryRgb);
  doc.text('OFFICIAL STUDENT PROFILE', pageWidth - margin, y + 5.5, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...mutedSlate);
  doc.text(`Session: ${student.academicSession || school.academicSession || '—'}`, pageWidth - margin, y + 10.5, { align: 'right' });
  doc.text(`Printed: ${new Date().toISOString().split('T')[0]}`, pageWidth - margin, y + 15, { align: 'right' });

  y += logoSize + 4;
  doc.setDrawColor(...borderGray);
  doc.setLineWidth(0.35);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  // --- 2. STUDENT IDENTITY HERO BLOCK ---
  const heroHeight = 36;
  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(...borderGray);
  doc.roundedRect(margin, y, contentWidth, heroHeight, 2.5, 2.5, 'FD');

  const photoW = 26;
  const photoH = 30;
  const photoX = margin + 3.5;
  const photoY = y + 3;

  if (photoDataUrl) {
    try {
      doc.setFillColor(255, 255, 255);
      doc.rect(photoX, photoY, photoW, photoH, 'F');
      doc.addImage(photoDataUrl, 'JPEG', photoX, photoY, photoW, photoH);
      doc.setDrawColor(...borderGray);
      doc.rect(photoX, photoY, photoW, photoH);
    } catch {
      // ignore fallback
    }
  } else {
    doc.setFillColor(...primaryRgb);
    doc.roundedRect(photoX, photoY, photoW, photoH, 2, 2, 'F');
    const initials = student.name
      .split(' ')
      .map((n) => n[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.setTextColor(255, 255, 255);
    doc.text(initials, photoX + photoW / 2, photoY + photoH / 2 + 2, { align: 'center' });
  }

  const infoX = photoX + photoW + 5;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...darkSlate);
  doc.text(student.name, infoX, y + 9);

  // Enrollment Status badge
  const statusUpper = (student.status || 'Active').toUpperCase();
  const isActive = student.status === 'Active';
  doc.setFillColor(isActive ? 220 : 254, isActive ? 252 : 226, isActive ? 231 : 226);
  doc.roundedRect(pageWidth - margin - 26, y + 4.5, 22, 6, 1.5, 1.5, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(isActive ? 21 : 185, isActive ? 128 : 28, isActive ? 61 : 28);
  doc.text(statusUpper, pageWidth - margin - 15, y + 8.6, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...mutedSlate);
  const resolvedCampus =
    student.campus ||
    (student.gender === 'Female'
      ? 'Girls Campus'
      : student.gender === 'Male'
      ? 'Boys Campus'
      : school.campusName);
  doc.text(
    `Admission No: ${student.admissionNo}   |   Roll No: ${student.rollNo}   |   Class: ${student.class} (${student.section})`,
    infoX,
    y + 15.5
  );
  doc.text(
    `Campus: ${resolvedCampus}   |   Admission Date: ${student.admissionDate || '—'}   |   Session: ${student.academicSession || '—'}`,
    infoX,
    y + 21
  );
  doc.text(
    `Father / Guardian: ${student.fatherName}   |   Contact: ${student.fatherPhone || student.contact || '—'}`,
    infoX,
    y + 26.5
  );

  y += heroHeight + 7;

  // Section helpers
  const drawSectionHeading = (title: string) => {
    ensureSpace(16);
    doc.setFillColor(...primaryRgb);
    doc.rect(margin, y, 2.2, 5, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...darkSlate);
    doc.text(title.toUpperCase(), margin + 4.5, y + 3.9);
    y += 7;
    doc.setDrawColor(...borderGray);
    doc.setLineWidth(0.25);
    doc.line(margin, y, pageWidth - margin, y);
    y += 4;
  };

  const drawKeyValueGrid = (rows: { label: string; value: string }[], cols: 2 | 3 = 2) => {
    const colW = contentWidth / cols;
    const rowStep = 10;
    for (let i = 0; i < rows.length; i += cols) {
      ensureSpace(rowStep + 2);
      for (let c = 0; c < cols; c++) {
        const item = rows[i + c];
        if (!item) continue;
        const x = margin + c * colW;
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(7.2);
        doc.setTextColor(...mutedSlate);
        doc.text(item.label.toUpperCase(), x, y + 3);

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.8);
        doc.setTextColor(...darkSlate);
        const valText = doc.splitTextToSize(item.value || '—', colW - 4);
        doc.text(valText[0] || '—', x, y + 7.5);
      }
      y += rowStep;
    }
    y += 2;
  };

  // --- 3. PERSONAL INFORMATION ---
  drawSectionHeading('Personal & Identity Information');
  drawKeyValueGrid(
    [
      { label: 'Full Name', value: student.name },
      { label: 'Gender & Date of Birth', value: `${student.gender} · ${student.dob || '—'}` },
      { label: 'NADRA B-Form / CNIC', value: student.bForm || '—' },
      { label: 'Blood Group & Religion', value: `${student.bloodGroup || 'Not recorded'} · ${student.religion || '—'}` },
      { label: 'Current Address', value: student.currentAddress || '—' },
      { label: 'Permanent Address', value: student.permanentAddress || '—' },
      { label: 'City / District', value: student.city || '—' },
      { label: 'Emergency Contact', value: student.emergencyContact || student.fatherPhone || '—' },
    ],
    2
  );

  // --- 4. PARENT / GUARDIAN INFORMATION ---
  drawSectionHeading('Parent & Guardian Information');
  drawKeyValueGrid(
    [
      { label: 'Father / Guardian Name', value: student.fatherName },
      { label: 'Father CNIC', value: student.fatherCnic || '—' },
      { label: 'Occupation', value: student.fatherOccupation || '—' },
      { label: 'Father Mobile', value: student.fatherPhone || '—' },
      { label: 'WhatsApp Number', value: student.fatherWhatsapp || student.fatherPhone || '—' },
      { label: 'Father Email', value: student.fatherEmail || 'Not recorded' },
      ...(student.motherName ? [{ label: "Mother's Name", value: student.motherName }] : []),
      ...(student.motherPhone ? [{ label: "Mother's Contact", value: student.motherPhone }] : []),
    ],
    2
  );

  // --- 5. ACADEMIC & ENROLLMENT INFORMATION ---
  drawSectionHeading('Academic & Enrollment Details');
  drawKeyValueGrid(
    [
      { label: 'Enrolled Class & Section', value: `${student.class} (${student.section})` },
      { label: 'Campus', value: resolvedCampus },
      { label: 'Academic Session', value: student.academicSession || school.academicSession || '—' },
      { label: 'Admission Date', value: student.admissionDate || '—' },
      { label: 'Class Incharge', value: inchargeName || studentClass?.classInchargeName || 'Not assigned' },
      { label: 'Incharge Contact', value: inchargePhone || studentClass?.classInchargePhone || '—' },
      { label: 'Attendance Summary', value: `${student.attendanceRate}%` },
      { label: 'Current Grade Standing', value: student.academicGrade || '—' },
      ...(student.previousSchool ? [{ label: 'Previous School', value: student.previousSchool }] : []),
      ...(student.previousClass ? [{ label: 'Previous Class', value: student.previousClass }] : []),
    ],
    2
  );

  if (subjectsWithTeachers.length > 0) {
    ensureSpace(22);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...mutedSlate);
    doc.text('PRESCRIBED CLASS SUBJECTS & FACULTY', margin, y + 2);
    y += 5;
    subjectsWithTeachers.forEach((sub, idx) => {
      ensureSpace(6);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.2);
      doc.setTextColor(...darkSlate);
      doc.text(`${idx + 1}. ${sub.subject}`, margin + 2, y + 3);
      doc.setTextColor(...mutedSlate);
      doc.text(sub.teacher || 'Assigned Faculty', pageWidth - margin, y + 3, { align: 'right' });
      y += 5;
    });
    y += 3;
  }

  // --- 6. OPTIONAL: ATTENDANCE RECORDS ---
  if (includeAttendance) {
    drawSectionHeading('Attendance Log Summary');
    const presentCount = attendanceRecords.filter((a) => a.status === 'present').length;
    const absentCount = attendanceRecords.filter((a) => a.status === 'absent').length;
    const lateCount = attendanceRecords.filter((a) => a.status === 'late').length;
    const leaveCount = attendanceRecords.filter((a) => a.status === 'leave').length;

    drawKeyValueGrid(
      [
        { label: 'Overall Attendance Rate', value: `${student.attendanceRate}%` },
        { label: 'Recorded Entries', value: `${attendanceRecords.length} log entries` },
        { label: 'Present / Late', value: `${presentCount} Present · ${lateCount} Late` },
        { label: 'Absent / Approved Leave', value: `${absentCount} Absent · ${leaveCount} Leave` },
      ],
      2
    );

    if (attendanceRecords.length > 0) {
      attendanceRecords.slice(0, 8).forEach((row) => {
        ensureSpace(6);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(...darkSlate);
        doc.text(`${row.date} — ${row.status.toUpperCase()}`, margin + 2, y + 3);
        doc.setTextColor(...mutedSlate);
        doc.text(row.remarks || row.lateReason || row.leaveReason || row.checkInTime || '—', pageWidth - margin, y + 3, {
          align: 'right',
        });
        y += 5.2;
      });
      y += 3;
    }
  }

  // --- 7. OPTIONAL: EXAMINATION & RESULTS ---
  if (includeExams) {
    drawSectionHeading('Examination & Academic Performance');
    if (marksRecords.length === 0 && examResults.length === 0) {
      ensureSpace(8);
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.5);
      doc.setTextColor(...mutedSlate);
      doc.text('No published examination marks records available yet for this student.', margin, y + 3);
      y += 8;
    } else {
      marksRecords.forEach((m) => {
        ensureSpace(6);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2);
        doc.setTextColor(...darkSlate);
        doc.text(`${m.subjectName}`, margin + 2, y + 3);
        doc.text(
          m.isAbsent ? 'Absent' : `${m.obtainedMarks}/${m.totalMarks} (${m.percentage}% · ${m.grade})`,
          pageWidth - margin,
          y + 3,
          { align: 'right' }
        );
        y += 5.5;
      });
      examResults.forEach((ex) => {
        ensureSpace(14);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(...primaryRgb);
        doc.text(
          `${ex.examName} (${ex.session}) — ${ex.obtainedMarks}/${ex.totalMarks} (${ex.percentage}% · Grade ${ex.grade})`,
          margin,
          y + 3.5
        );
        y += 6;
        ex.subjects.forEach((s) => {
          ensureSpace(5.5);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8);
          doc.setTextColor(...darkSlate);
          doc.text(`• ${s.subject}`, margin + 3, y + 3);
          doc.text(`${s.obtainedMarks}/${s.totalMarks} (${s.grade})`, pageWidth - margin, y + 3, { align: 'right' });
          y += 4.8;
        });
        y += 2;
      });
    }
  }

  // --- 8. OPTIONAL CONFIDENTIAL: FEE & FINANCIAL SUMMARY ---
  if (includeFees) {
    drawSectionHeading('Fee Ledger Summary (Authorized Financial Export)');
    const paidTotal = feeChallans
      .filter((c) => c.status === 'paid')
      .reduce((sum, c) => sum + c.amount, 0);
    drawKeyValueGrid(
      [
        { label: 'Monthly Tuition Fee', value: `Rs. ${(student.monthlyTuitionFee || 0).toLocaleString()}` },
        { label: 'Current Fee Status', value: (student.feeStatus || 'paid').toUpperCase() },
        { label: 'Verified Challans Paid', value: `Rs. ${paidTotal.toLocaleString()}` },
        { label: 'Outstanding Balance', value: `Rs. ${(student.outstandingBalance || 0).toLocaleString()}` },
      ],
      2
    );
    feeChallans.slice(0, 6).forEach((ch) => {
      ensureSpace(6);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(...darkSlate);
      doc.text(`${ch.challanNumber} (${ch.month})`, margin + 2, y + 3);
      doc.text(`Rs. ${ch.amount.toLocaleString()} · ${ch.status.toUpperCase()}`, pageWidth - margin, y + 3, {
        align: 'right',
      });
      y += 5.2;
    });
    y += 3;
  }

  // --- 9. OPTIONAL CONFIDENTIAL: VERIFIED DOCUMENTS ---
  if (includeDocuments) {
    drawSectionHeading('Registered Student Documents');
    const docs = student.documents || [];
    if (docs.length === 0) {
      ensureSpace(8);
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(8.5);
      doc.setTextColor(...mutedSlate);
      doc.text('No uploaded documents attached to this student profile.', margin, y + 3);
      y += 8;
    } else {
      docs.forEach((d) => {
        ensureSpace(6);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(8.2);
        doc.setTextColor(...darkSlate);
        doc.text(`• ${d.title} (${d.type})`, margin + 2, y + 3);
        doc.setTextColor(...mutedSlate);
        doc.text(`${d.status.toUpperCase()} · ${d.date}`, pageWidth - margin, y + 3, { align: 'right' });
        y += 5.2;
      });
    }
  }

  // --- PAGE FOOTERS ---
  const totalPages = doc.getNumberOfPages();
  const timestampStr = new Date().toISOString().replace('T', ' ').slice(0, 16);
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...borderGray);
    doc.setLineWidth(0.3);
    doc.line(margin, pageHeight - 13, pageWidth - margin, pageHeight - 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...mutedSlate);
    doc.text(
      `${school.name} · Generated by ${generatedBy} on ${timestampStr}`,
      margin,
      pageHeight - 8.5
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - margin, pageHeight - 8.5, { align: 'right' });
  }

  const filename = sanitizeProfileFilename(student.name, student.admissionNo);
  return { doc, filename };
}
