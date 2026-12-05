import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileText,
  Loader2,
  Lock,
  Printer,
  ShieldCheck,
} from 'lucide-react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import {
  AttendanceEntry,
  ExamMarksRecord,
  FeeChallan,
  RoleType,
  School,
  SchoolClass,
  Student,
  StudentExamResult,
} from '../../types';
import { generateStudentProfilePDF } from '../../services/studentProfilePdf';
import { useSchoolData } from '../../context/SchoolDataContext';
import { sanitizeProfileFilename } from '../../lib/subscriptionUtils';

interface StudentProfilePdfModalProps {
  isOpen: boolean;
  onClose: () => void;
  student: Student;
  school: School;
  currentRole: RoleType;
  studentClass?: SchoolClass;
  inchargeName?: string;
  inchargePhone?: string;
  subjectsWithTeachers?: { subject: string; teacher: string }[];
  attendanceRecords: AttendanceEntry[];
  feeChallans: FeeChallan[];
  examResults: StudentExamResult[];
  marksRecords: ExamMarksRecord[];
}

export const StudentProfilePdfModal: React.FC<StudentProfilePdfModalProps> = ({
  isOpen,
  onClose,
  student,
  school,
  currentRole,
  studentClass,
  inchargeName,
  inchargePhone,
  subjectsWithTeachers = [],
  attendanceRecords,
  feeChallans,
  examResults,
  marksRecords,
}) => {
  const { showToast } = useSchoolData();

  // Sensitive/financial records are OFF by default and strictly gated by role permission
  const canExportFees = currentRole === 'school-admin' || currentRole === 'accountant';
  const canExportDocs = currentRole === 'school-admin' || currentRole === 'receptionist';

  const [includeAttendance, setIncludeAttendance] = useState(true);
  const [includeExams, setIncludeExams] = useState(true);
  const [includeFees, setIncludeFees] = useState(false);
  const [includeDocuments, setIncludeDocuments] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);

  const outputFilename = sanitizeProfileFilename(student.name, student.admissionNo);
  const resolvedCampus =
    student.campus ||
    (student.gender === 'Female'
      ? 'Girls Campus'
      : student.gender === 'Male'
      ? 'Boys Campus'
      : school.campusName);

  const handleDownloadPdf = async () => {
    setIsGenerating(true);
    try {
      const { doc, filename } = await generateStudentProfilePDF({
        student,
        school,
        studentClass,
        inchargeName,
        inchargePhone,
        subjectsWithTeachers,
        attendanceRecords,
        feeChallans,
        examResults,
        marksRecords,
        includeAttendance,
        includeExams,
        includeFees: canExportFees && includeFees,
        includeDocuments: canExportDocs && includeDocuments,
        generatedBy: currentRole.replace('-', ' ').toUpperCase(),
      });
      doc.save(filename);
      showToast({
        type: 'success',
        message: 'Student Profile PDF downloaded',
        description: `Saved official A4 document: ${filename}`,
      });
    } catch (err) {
      showToast({
        type: 'error',
        message: 'PDF export failed',
        description: err instanceof Error ? err.message : 'Unable to generate PDF.',
      });
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Download & Preview Official Student Profile (A4 PDF)"
      description={`File name: ${outputFilename}`}
      maxWidth="4xl"
    >
      <div className="space-y-4 text-xs">
        {/* Export Options Toolbar */}
        <div className="p-3.5 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-bold text-[#14182E] dark:text-[#F1F5F9] flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-[#4F46E5]" />
              <span>Included PDF Sections</span>
            </span>
            <span className="text-[11px] text-[#64748B] flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
              Sensitive financial/document records require explicit selection
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={includeAttendance}
                onChange={(e) => setIncludeAttendance(e.target.checked)}
                className="rounded"
              />
              <span>Attendance Summary</span>
            </label>

            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={includeExams}
                onChange={(e) => setIncludeExams(e.target.checked)}
                className="rounded"
              />
              <span>Examination & Marks</span>
            </label>

            {canExportFees ? (
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-amber-700 dark:text-amber-300 font-medium">
                <input
                  type="checkbox"
                  checked={includeFees}
                  onChange={(e) => setIncludeFees(e.target.checked)}
                  className="rounded"
                />
                <span>Include Fee Ledger (Financial)</span>
              </label>
            ) : (
              <span className="inline-flex items-center gap-1 text-[#94A3B8]">
                <Lock className="w-3 h-3" />
                Fee Ledger Restricted
              </span>
            )}

            {canExportDocs && (
              <label className="inline-flex items-center gap-1.5 cursor-pointer text-indigo-700 dark:text-indigo-300 font-medium">
                <input
                  type="checkbox"
                  checked={includeDocuments}
                  onChange={(e) => setIncludeDocuments(e.target.checked)}
                  className="rounded"
                />
                <span>Include Verified Documents</span>
              </label>
            )}
          </div>
        </div>

        {/* Live A4 Sheet Visual Preview */}
        <div className="bg-white text-[#14182E] border border-[#CBD5E1] rounded-xl p-5 sm:p-7 shadow-sm space-y-5 max-h-[54vh] overflow-y-auto printable-card">
          {/* Letterhead */}
          <div className="border-t-4 border-[#1E3A8A] pt-3 pb-3 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className="w-12 h-12 rounded-xl p-1.5 flex items-center justify-center shrink-0 border border-[#E2E8F0]"
                style={{ backgroundColor: school.secondaryColor || '#1E1B4B' }}
              >
                <img
                  src={school.logoUrl || '/logo/schoolpro-logo.svg'}
                  alt={school.name}
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <h2 className="text-base font-extrabold tracking-tight text-[#14182E]">
                  {school.name.toUpperCase()}
                </h2>
                <p className="text-[11px] text-[#64748B]">
                  {school.campusName} · {school.board}
                </p>
                <p className="text-[10px] text-[#64748B]">
                  {school.address} · {school.contactPhone} · {school.contactEmail}
                </p>
              </div>
            </div>
            <div className="sm:text-right">
              <span className="text-[11px] font-extrabold text-[#1E3A8A] uppercase block">
                Official Student Profile
              </span>
              <span className="text-[10px] font-mono text-[#64748B] block">
                Session: {student.academicSession || school.academicSession}
              </span>
            </div>
          </div>

          {/* Identity Hero */}
          <div className="p-4 rounded-xl bg-[#F8FAFC] border border-[#E2E8F0] flex items-center gap-4">
            <div className="w-20 h-24 rounded-lg overflow-hidden border border-[#CBD5E1] bg-white flex items-center justify-center shrink-0">
              {student.photoUrl ? (
                <img src={student.photoUrl} alt={student.name} className="w-full h-full object-cover" />
              ) : (
                <span className="text-xl font-extrabold text-[#1E3A8A]">
                  {student.name.split(' ').map((n) => n[0]).slice(0, 2).join('')}
                </span>
              )}
            </div>
            <div className="flex-1 min-w-0 space-y-1">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-extrabold text-[#14182E]">{student.name}</h3>
                <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-bold text-[10px] uppercase">
                  {student.status}
                </span>
              </div>
              <p className="text-[11px] text-[#475569]">
                Admission No: <strong className="font-mono">{student.admissionNo}</strong> · Roll No:{' '}
                <strong className="font-mono">{student.rollNo}</strong> · Class:{' '}
                <strong>{student.class} ({student.section})</strong>
              </p>
              <p className="text-[11px] text-[#475569]">
                Campus: <strong>{resolvedCampus}</strong> · Admission Date:{' '}
                <span className="font-mono">{student.admissionDate || '—'}</span>
              </p>
              <p className="text-[11px] text-[#475569]">
                Father / Guardian: <strong>{student.fatherName}</strong> ·{' '}
                <span className="font-mono">{student.fatherPhone || student.contact}</span>
              </p>
            </div>
          </div>

          {/* Personal & Parent Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <p className="font-bold text-[11px] uppercase text-[#1E3A8A] border-b border-[#E2E8F0] pb-1">
                Personal & Address Details
              </p>
              <p><span className="text-[#64748B]">Gender / DOB:</span> <strong>{student.gender} · {student.dob}</strong></p>
              <p><span className="text-[#64748B]">B-Form / CNIC:</span> <strong className="font-mono">{student.bForm}</strong></p>
              <p><span className="text-[#64748B]">Blood Group:</span> <strong>{student.bloodGroup || 'Not recorded'}</strong></p>
              <p><span className="text-[#64748B]">Current Address:</span> <strong>{student.currentAddress}</strong></p>
            </div>
            <div className="space-y-1.5">
              <p className="font-bold text-[11px] uppercase text-[#1E3A8A] border-b border-[#E2E8F0] pb-1">
                Parent & Academic Details
              </p>
              <p><span className="text-[#64748B]">Father CNIC:</span> <strong className="font-mono">{student.fatherCnic}</strong></p>
              <p><span className="text-[#64748B]">WhatsApp:</span> <strong className="font-mono">{student.fatherWhatsapp}</strong></p>
              <p><span className="text-[#64748B]">Class Incharge:</span> <strong>{inchargeName || 'Not assigned'}</strong></p>
              <p><span className="text-[#64748B]">Subjects:</span> <strong>{subjectsWithTeachers.length > 0 ? subjectsWithTeachers.map((s) => s.subject).join(', ') : 'Standard Class Curriculum'}</strong></p>
            </div>
          </div>

          {includeAttendance && (
            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
              <p className="font-bold text-[11px] uppercase text-[#1E3A8A] mb-1">Attendance Summary</p>
              <p className="text-[11px]">
                Rate: <strong>{student.attendanceRate}%</strong> · Recorded log entries:{' '}
                <strong>{attendanceRecords.length}</strong>
              </p>
            </div>
          )}

          {includeExams && (
            <div className="p-3 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
              <p className="font-bold text-[11px] uppercase text-[#1E3A8A] mb-1">Examination Results</p>
              <p className="text-[11px]">
                {marksRecords.length > 0 || examResults.length > 0
                  ? `${marksRecords.length} live subject marks entries · ${examResults.length} term grade sheets included.`
                  : 'No published examination marks records available yet.'}
              </p>
            </div>
          )}

          {canExportFees && includeFees && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200">
              <p className="font-bold text-[11px] uppercase text-amber-800 mb-1">
                Fee Summary (Authorized Export)
              </p>
              <p className="text-[11px] text-amber-900">
                Monthly Tuition: <strong>Rs. {(student.monthlyTuitionFee || 0).toLocaleString()}</strong> · Outstanding Balance:{' '}
                <strong>Rs. {(student.outstandingBalance || 0).toLocaleString()}</strong> · {feeChallans.length} challan record(s)
              </p>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0] dark:border-[#262C47]">
          <span className="text-[11px] text-[#64748B] flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            Ready to export formatted A4 document
          </span>
          <div className="flex items-center gap-2">
            <Button size="sm" variant="outline" onClick={onClose}>
              Close
            </Button>
            <Button
              size="sm"
              variant="outline"
              icon={<Printer className="w-3.5 h-3.5" />}
              onClick={() => window.print()}
            >
              Print Profile
            </Button>
            <Button
              size="sm"
              icon={isGenerating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              onClick={handleDownloadPdf}
              disabled={isGenerating}
            >
              {isGenerating ? 'Generating PDF...' : 'Download A4 PDF'}
            </Button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
