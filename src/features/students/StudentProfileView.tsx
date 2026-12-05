import React, { useState, useMemo, useRef } from 'react';
import {
  ArrowLeft,
  Award,
  Building2,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Edit,
  ExternalLink,
  FileCheck,
  FileText,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Printer,
  ShieldCheck,
  User,
  UserCheck,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Student, School, RoleType } from '../../types';
import { useSchoolData } from '../../context/SchoolDataContext';
import { DirectoryAvatar, DirectoryStatusBadge } from '../../components/shared/DirectoryControls';
import { mockComplaints, mockStudentExamResults } from '../../services/mockData';
import { processAndCompressPhoto } from '../../lib/imageCompressor';
import { StudentProfilePdfModal } from './StudentProfilePdfModal';

interface StudentProfileViewProps {
  student: Student;
  school: School;
  currentRole?: RoleType;
  onBack: () => void;
  onEdit: (student: Student) => void;
}

export const StudentProfileView: React.FC<StudentProfileViewProps> = ({
  student,
  school,
  currentRole = 'school-admin',
  onBack,
  onEdit,
}) => {
  const {
    getClassInchargeForStudent,
    getClassForStudent,
    getAssignmentsForClass,
    activeSchool,
    attendanceRecords,
    feeChallans,
    marksRecords,
    updateStudent,
    showToast,
  } = useSchoolData();

  const incharge = getClassInchargeForStudent(student);
  const studentClass = getClassForStudent(student);
  const canEditStudent = currentRole === 'school-admin' || currentRole === 'receptionist';
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<
    | 'overview'
    | 'personal'
    | 'academic'
    | 'attendance'
    | 'fees'
    | 'complaints'
    | 'exams'
    | 'documents'
  >('overview');
  const [selectedMonth, setSelectedMonth] = useState<string>('All');

  const resolvedCampus =
    student.campus ||
    (student.gender === 'Female'
      ? 'Girls Campus'
      : student.gender === 'Male'
      ? 'Boys Campus'
      : school.campusName || activeSchool.campusName);

  // Strict student-scoped live records (zero fabricated rows)
  const studentComplaints = useMemo(
    () => mockComplaints.filter((c) => c.studentId === student.id && c.schoolId === student.schoolId),
    [student.id, student.schoolId]
  );

  const studentExams = useMemo(() => mockStudentExamResults[student.id] || [], [student.id]);

  const liveMarks = useMemo(
    () => marksRecords.filter((m) => m.studentId === student.id && m.schoolId === student.schoolId),
    [marksRecords, student.id, student.schoolId]
  );

  const studentAttendance = useMemo(
    () =>
      attendanceRecords.filter(
        (a) =>
          a.schoolId === student.schoolId &&
          (a.studentId === student.id ||
            (a.rollNo === student.rollNo &&
              a.class.toLowerCase() === student.class.toLowerCase()))
      ),
    [attendanceRecords, student.id, student.schoolId, student.rollNo, student.class]
  );

  const attendanceMonths = useMemo(() => {
    const months = new Set<string>();
    studentAttendance.forEach((a) => {
      if (a.date && a.date.length >= 7) {
        months.add(a.date.slice(0, 7));
      }
    });
    return Array.from(months).sort().reverse();
  }, [studentAttendance]);

  const filteredAttendance = useMemo(() => {
    if (selectedMonth === 'All') return studentAttendance;
    return studentAttendance.filter((a) => a.date?.startsWith(selectedMonth));
  }, [studentAttendance, selectedMonth]);

  const attendanceCounts = useMemo(() => {
    let present = 0;
    let absent = 0;
    let late = 0;
    let leave = 0;
    studentAttendance.forEach((a) => {
      if (a.status === 'present') present += 1;
      else if (a.status === 'absent') absent += 1;
      else if (a.status === 'late') late += 1;
      else if (a.status === 'leave') leave += 1;
    });
    return { total: studentAttendance.length, present, absent, late, leave };
  }, [studentAttendance]);

  const studentChallans = useMemo(
    () =>
      feeChallans.filter(
        (f) =>
          f.studentId === student.id ||
          (f.rollNo === student.rollNo &&
            f.studentName.toLowerCase() === student.name.toLowerCase())
      ),
    [feeChallans, student.id, student.rollNo, student.name]
  );

  const paidToDate = useMemo(
    () =>
      studentChallans
        .filter((c) => c.status === 'paid')
        .reduce((sum, c) => sum + c.amount, 0),
    [studentChallans]
  );

  // Real subjects & teachers assigned to student's class
  const subjectsWithTeachers = useMemo(() => {
    const assignments = studentClass ? getAssignmentsForClass(studentClass.id) : [];
    if (assignments.length > 0) {
      return assignments.map((a) => ({
        subject: a.subjectName,
        teacher: a.teacherName,
      }));
    }
    if (studentClass?.subjects && studentClass.subjects.length > 0) {
      return studentClass.subjects.map((sub) => ({
        subject: sub,
        teacher: studentClass.classInchargeName || 'Class Faculty',
      }));
    }
    return [];
  }, [studentClass, getAssignmentsForClass]);

  const latestExamSummary = useMemo(() => {
    if (studentExams.length > 0) {
      const latest = studentExams[0];
      return {
        title: latest.examName,
        scoreText: `${latest.percentage}% (Grade ${latest.grade})`,
        detail: `${latest.obtainedMarks}/${latest.totalMarks} marks${latest.position ? ` · Position: ${latest.position}` : ''}`,
      };
    }
    if (liveMarks.length > 0) {
      const tot = liveMarks.reduce((acc, m) => acc + m.totalMarks, 0);
      const obt = liveMarks.reduce((acc, m) => acc + (m.isAbsent ? 0 : m.obtainedMarks), 0);
      const pct = tot > 0 ? Math.round((obt / tot) * 1000) / 10 : 0;
      return {
        title: 'Published Subject Marks',
        scoreText: `${pct}% (${liveMarks[0].grade})`,
        detail: `${obt}/${tot} marks across ${liveMarks.length} subject assessment(s).`,
      };
    }
    return null;
  }, [studentExams, liveMarks]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingPhoto(true);
    const compressed = await processAndCompressPhoto(file);
    setIsUploadingPhoto(false);
    if (!compressed.success || !compressed.dataUrl) {
      showToast({
        type: 'error',
        message: 'Photo upload failed',
        description: compressed.error || 'Please pick a valid JPG or PNG image.',
      });
      return;
    }
    const res = updateStudent(student.id, { photoUrl: compressed.dataUrl });
    if (res.success) {
      showToast({
        type: 'success',
        message: 'Student photo updated',
        description: `Compressed to ${compressed.sizeKb} KB and saved to profile.`,
      });
    }
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b border-[#E2E8F0] dark:border-[#262C47] no-print">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-[#F1F5F9] transition cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Students Directory</span>
        </button>

        <div className="flex flex-wrap items-center gap-2">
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
            variant="primary"
            icon={<Download className="w-3.5 h-3.5" />}
            onClick={() => setIsPdfModalOpen(true)}
          >
            Download Profile
          </Button>
          {canEditStudent && (
            <Button
              size="sm"
              variant="outline"
              icon={<Edit className="w-3.5 h-3.5" />}
              onClick={() => onEdit(student)}
            >
              Edit Profile
            </Button>
          )}
        </div>
      </div>

      {/* Institutional ERP Profile Header Card */}
      <div className="relative overflow-hidden bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] rounded-2xl saas-card-shadow printable-card">
        {/* School Identity Letterhead Strip */}
        <div className="px-4 sm:px-6 py-3 bg-[#F8FAFC] dark:bg-[#1B2036] border-b border-[#E2E8F0] dark:border-[#262C47] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className="w-8 h-8 rounded-lg p-1 flex items-center justify-center shrink-0 border border-[#E2E8F0] dark:border-[#262C47]"
              style={{ backgroundColor: school.secondaryColor || '#1E1B4B' }}
            >
              <img
                src={school.logoUrl || '/logo/schoolpro-logo.svg'}
                alt={school.name}
                className="w-full h-full object-contain"
              />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[#14182E] dark:text-[#F1F5F9] truncate">
                {school.name}
              </p>
              <p className="text-[10.5px] text-[#64748B] dark:text-[#94A3B8] truncate">
                {school.campusName} · {school.board}
              </p>
            </div>
          </div>
          <div className="text-[11px] font-mono text-[#64748B] dark:text-[#94A3B8]">
            Admitted: <strong className="text-[#14182E] dark:text-[#F1F5F9]">{student.admissionDate || '—'}</strong>
          </div>
        </div>

        <div className="p-4 sm:p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-4 min-w-0">
              {/* Student Photo with Authorized Inline Upload Trigger */}
              <div className="relative shrink-0">
                <DirectoryAvatar
                  name={student.name}
                  photoUrl={student.photoUrl}
                  tone={student.gender === 'Female' ? 'pink' : 'blue'}
                  size="xl"
                />
                {canEditStudent && (
                  <>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={isUploadingPhoto}
                      title="Upload or change student photo"
                      aria-label="Upload or change student photo"
                      className="no-print absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#4F46E5] hover:bg-[#4338CA] text-white flex items-center justify-center shadow-md border-2 border-white dark:border-[#141729] cursor-pointer transition"
                    >
                      {isUploadingPhoto ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Camera className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={handlePhotoUpload}
                    />
                  </>
                )}
              </div>

              {/* Core Identification */}
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <h1 className="text-xl sm:text-2xl font-bold text-[#14182E] dark:text-[#F1F5F9] tracking-tight truncate">
                    {student.name}
                  </h1>
                  <DirectoryStatusBadge status={student.status} size="sm" />
                </div>

                <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
                  <span className="font-mono tabular-nums">
                    Student ID: <strong className="text-[#14182E] dark:text-[#F1F5F9]">{student.admissionNo}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    Roll #: <strong className="text-[#4F46E5] dark:text-indigo-400">{student.rollNo}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-[#14182E] dark:text-[#F1F5F9]">
                    {student.class} ({student.section})
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{resolvedCampus}</span>
                  <span aria-hidden="true">·</span>
                  <span>Session {student.academicSession || school.academicSession}</span>
                </div>

                <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-1.5">
                  Guardian: <strong className="text-[#14182E] dark:text-[#F1F5F9]">{student.fatherName}</strong>
                  {student.fatherOccupation ? ` (${student.fatherOccupation})` : ''} · Contact:{' '}
                  <span className="font-mono">{student.contact || student.fatherPhone}</span>
                </p>
              </div>
            </div>

            {/* Quick KPI Metrics Strip */}
            <div className="grid grid-cols-3 sm:flex sm:items-center gap-2 sm:gap-3 self-start md:self-auto border-t md:border-t-0 pt-3 md:pt-0 border-[#E2E8F0] dark:border-[#262C47] w-full md:w-auto">
              <div className="p-2.5 sm:p-3 bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl text-center min-w-0 sm:min-w-[92px]">
                <span className="text-[10px] uppercase font-bold text-[#64748B] block truncate">Attendance</span>
                <span className="text-sm sm:text-base font-bold text-[#059669] dark:text-emerald-400 font-mono tabular-nums">
                  {student.attendanceRate}%
                </span>
              </div>
              <div className="p-2.5 sm:p-3 bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl text-center min-w-0 sm:min-w-[92px]">
                <span className="text-[10px] uppercase font-bold text-[#64748B] block truncate">Grade</span>
                <span className="text-sm sm:text-base font-bold text-[#4F46E5] dark:text-indigo-400 font-mono">
                  {student.academicGrade || '—'}
                </span>
              </div>
              <div className="p-2.5 sm:p-3 bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl text-center min-w-0 sm:min-w-[92px]">
                <span className="text-[10px] uppercase font-bold text-[#64748B] block truncate">Fee Status</span>
                <span
                  className={`text-xs font-bold capitalize block mt-0.5 ${
                    student.feeStatus === 'paid'
                      ? 'text-[#059669] dark:text-emerald-400'
                      : student.feeStatus === 'partial'
                      ? 'text-[#D97706] dark:text-amber-400'
                      : 'text-[#E11D48] dark:text-rose-400'
                  }`}
                >
                  {student.feeStatus}
                </span>
              </div>
            </div>
          </div>

          {/* Class Incharge & WhatsApp Links */}
          <div className="mt-4 pt-4 border-t border-[#E2E8F0] dark:border-[#262C47] grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="flex items-center justify-between p-3 bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-indigo-100 dark:bg-indigo-500/20 text-[#4F46E5] dark:text-indigo-300 flex items-center justify-center shrink-0">
                  <UserCheck className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] uppercase font-bold text-[#64748B] block">Class Incharge</span>
                  <span className="font-bold text-[#14182E] dark:text-[#F1F5F9] truncate block">
                    {incharge.inchargeName}
                  </span>
                  <span className="text-[11px] font-mono text-[#64748B] block">
                    Phone: {incharge.inchargePhone}
                  </span>
                </div>
              </div>
              {incharge.inchargePhone && incharge.inchargePhone !== 'Not available' && (
                <a
                  href={`tel:${incharge.inchargePhone}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#4F46E5] dark:text-indigo-300 bg-white dark:bg-[#141729] border border-indigo-200 dark:border-indigo-500/30 rounded-lg hover:bg-indigo-50 transition shrink-0"
                >
                  <Phone className="w-3 h-3" />
                  <span>Call</span>
                </a>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 justify-end">
              {activeSchool.whatsappGroupLink ? (
                <a
                  href={activeSchool.whatsappGroupLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30 hover:bg-emerald-100 rounded-xl transition min-w-[140px]"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="truncate">School WhatsApp Group</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              ) : (
                <div className="flex-1 text-center py-2.5 px-2 bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl text-[11px] text-[#94A3B8]">
                  School WhatsApp not configured
                </div>
              )}

              {studentClass?.whatsappGroupLink ? (
                <a
                  href={studentClass.whatsappGroupLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30 hover:bg-emerald-100 rounded-xl transition min-w-[140px]"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span className="truncate">Class {studentClass.gradeLevel || student.class} Group</span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </a>
              ) : (
                <div className="flex-1 text-center py-2.5 px-2 bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl text-[11px] text-[#94A3B8]">
                  Class WhatsApp not configured
                </div>
              )}
            </div>
          </div>

          {/* Profile Section Tabs */}
          <div className="flex items-center gap-1.5 pt-4 border-t border-[#E2E8F0] dark:border-[#262C47] mt-4 overflow-x-auto text-xs no-print">
            {[
              { id: 'overview', label: 'Overview' },
              { id: 'personal', label: 'Personal & Guardian' },
              { id: 'academic', label: 'Academic & Subjects' },
              { id: 'attendance', label: `Attendance (${attendanceCounts.total})` },
              { id: 'fees', label: `Fee Ledger (${studentChallans.length})` },
              { id: 'exams', label: 'Examination & Results' },
              { id: 'complaints', label: `Conduct (${studentComplaints.length})` },
              { id: 'documents', label: `Documents (${student.documents?.length || 0})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-3 py-1.5 rounded-lg font-medium whitespace-nowrap transition cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#4F46E5] text-white shadow-xs font-semibold'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-[#F1F5F9] hover:bg-[#F8FAFC] dark:hover:bg-[#1B2036]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Academic & Enrollment Snapshot</CardTitle>
                <CardDescription>Verified institutional enrollment particulars</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="p-3 bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl">
                    <span className="text-[#64748B] block text-[10px] uppercase font-bold">Class & Section</span>
                    <span className="text-sm font-bold mt-0.5 block">{student.class} ({student.section})</span>
                  </div>
                  <div className="p-3 bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl">
                    <span className="text-[#64748B] block text-[10px] uppercase font-bold">Roll Number</span>
                    <span className="text-sm font-mono font-bold text-[#4F46E5] dark:text-indigo-400 mt-0.5 block">{student.rollNo}</span>
                  </div>
                  <div className="p-3 bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl">
                    <span className="text-[#64748B] block text-[10px] uppercase font-bold">Admission Date</span>
                    <span className="text-sm font-mono font-bold mt-0.5 block">{student.admissionDate || '—'}</span>
                  </div>
                  <div className="p-3 bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl">
                    <span className="text-[#64748B] block text-[10px] uppercase font-bold">Class Incharge</span>
                    <span className="text-xs font-bold mt-0.5 block truncate">{incharge.inchargeName}</span>
                  </div>
                  <div className="p-3 bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl">
                    <span className="text-[#64748B] block text-[10px] uppercase font-bold">Incharge Phone</span>
                    <span className="text-xs font-mono font-bold text-[#059669] dark:text-emerald-400 mt-0.5 block">{incharge.inchargePhone}</span>
                  </div>
                  <div className="p-3 bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl">
                    <span className="text-[#64748B] block text-[10px] uppercase font-bold">B-Form / NADRA</span>
                    <span className="text-xs font-mono font-bold mt-0.5 block">{student.bForm || '—'}</span>
                  </div>
                </div>

                {latestExamSummary ? (
                  <div className="p-4 bg-indigo-50/60 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 rounded-xl">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-indigo-900 dark:text-indigo-200 font-bold mb-1">
                      <span>Latest Result: {latestExamSummary.title}</span>
                      <span className="font-mono">{latestExamSummary.scoreText}</span>
                    </div>
                    <p className="text-[11px] text-indigo-800 dark:text-indigo-300 leading-relaxed">
                      {latestExamSummary.detail}
                    </p>
                  </div>
                ) : (
                  <div className="p-3.5 bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl text-[#64748B]">
                    No published examination scores recorded yet for this student.
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-xs">Attendance Summary</CardTitle>
                    <span className="font-mono text-[#059669] dark:text-emerald-400 font-bold">{student.attendanceRate}%</span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  <div className="flex justify-between py-1 border-b border-[#E2E8F0] dark:border-[#262C47]">
                    <span className="text-[#64748B]">Recorded Log Entries</span>
                    <span className="font-mono font-bold">{attendanceCounts.total}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-[#E2E8F0] dark:border-[#262C47]">
                    <span className="text-[#64748B]">Present / Late</span>
                    <span className="font-mono font-bold text-[#059669] dark:text-emerald-400">
                      {attendanceCounts.present} Present · {attendanceCounts.late} Late
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-[#E2E8F0] dark:border-[#262C47]">
                    <span className="text-[#64748B]">Absent / Leave</span>
                    <span className="font-mono font-bold text-[#E11D48] dark:text-rose-400">
                      {attendanceCounts.absent} Absent · {attendanceCounts.leave} Leave
                    </span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-xs">Fee Ledger Summary</CardTitle>
                    <span className="font-mono font-bold capitalize text-[#4F46E5]">
                      {student.feeStatus}
                    </span>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  <div className="flex justify-between py-1 border-b border-[#E2E8F0] dark:border-[#262C47]">
                    <span className="text-[#64748B]">Monthly Tuition</span>
                    <span className="font-mono font-bold">Rs. {(student.monthlyTuitionFee || 0).toLocaleString()}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-[#E2E8F0] dark:border-[#262C47]">
                    <span className="text-[#64748B]">Challans Paid</span>
                    <span className="font-mono font-bold text-[#059669] dark:text-emerald-400">
                      Rs. {paidToDate.toLocaleString()}
                    </span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-[#E2E8F0] dark:border-[#262C47]">
                    <span className="text-[#64748B]">Outstanding Balance</span>
                    <span className="font-mono font-bold">Rs. {(student.outstandingBalance || 0).toLocaleString()}</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>

          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Parent & Guardian Information</CardTitle>
                <CardDescription>Verified family & emergency contact</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                <div>
                  <span className="text-[10px] uppercase font-bold text-[#64748B]">Father / Guardian</span>
                  <p className="font-bold mt-0.5">{student.fatherName}</p>
                  <p className="text-[#64748B] font-mono text-[11px]">CNIC: {student.fatherCnic || '—'}</p>
                </div>

                <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#262C47]">
                  <span className="text-[10px] uppercase font-bold text-[#64748B]">Phone & WhatsApp</span>
                  <p className="font-mono text-[#059669] dark:text-emerald-400 font-bold mt-0.5">
                    {student.fatherWhatsapp || student.fatherPhone || '—'}
                  </p>
                </div>

                <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#262C47]">
                  <span className="text-[10px] uppercase font-bold text-[#64748B]">Emergency Contact</span>
                  <p className="font-mono font-semibold mt-0.5">{student.emergencyContact || student.fatherPhone || '—'}</p>
                </div>

                <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#262C47]">
                  <span className="text-[10px] uppercase font-bold text-[#64748B]">Current Address</span>
                  <p className="mt-0.5 leading-relaxed">{student.currentAddress || '—'}</p>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* TAB 2: PERSONAL & GUARDIAN INFORMATION */}
      {activeTab === 'personal' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Complete Personal & Parent Profile</CardTitle>
            <CardDescription>Verified biographic and guardian records stored in database</CardDescription>
          </CardHeader>
          <CardContent className="p-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div className="space-y-3">
                <h4 className="font-bold uppercase tracking-wider text-[11px] text-[#4F46E5] dark:text-indigo-400">
                  Student Identity
                </h4>
                <div>
                  <span className="text-[#64748B] block">Full Name</span>
                  <span className="font-bold">{student.name}</span>
                </div>
                <div>
                  <span className="text-[#64748B] block">Gender & Date of Birth</span>
                  <span className="font-medium">{student.gender} · {student.dob || '—'}</span>
                </div>
                <div>
                  <span className="text-[#64748B] block">B-Form / CNIC Number</span>
                  <span className="font-mono font-bold">{student.bForm || '—'}</span>
                </div>
                <div>
                  <span className="text-[#64748B] block">Blood Group & Religion</span>
                  <span className="font-medium">{student.bloodGroup || 'Not recorded'} · {student.religion || 'Not recorded'}</span>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="font-bold uppercase tracking-wider text-[11px] text-[#4F46E5] dark:text-indigo-400">
                  Parent & Guardian Details
                </h4>
                <div>
                  <span className="text-[#64748B] block">Father&apos;s Name & Occupation</span>
                  <span className="font-bold">{student.fatherName}</span>
                  {student.fatherOccupation && <p className="text-[#64748B]">{student.fatherOccupation}</p>}
                </div>
                <div>
                  <span className="text-[#64748B] block">Father CNIC</span>
                  <span className="font-mono">{student.fatherCnic || '—'}</span>
                </div>
                <div>
                  <span className="text-[#64748B] block">Mother&apos;s Name</span>
                  <span className="font-medium">{student.motherName || 'Not recorded'}</span>
                </div>
                <div>
                  <span className="text-[#64748B] block">Emergency Contact</span>
                  <span className="font-mono font-bold text-[#059669] dark:text-emerald-400">
                    {student.emergencyContact || student.fatherPhone || '—'}
                  </span>
                </div>
              </div>

              <div className="space-y-3">
                <h4 className="font-bold uppercase tracking-wider text-[11px] text-[#4F46E5] dark:text-indigo-400">
                  Residential Address
                </h4>
                <div>
                  <span className="text-[#64748B] block">Current Residence</span>
                  <span className="leading-relaxed block">{student.currentAddress || '—'}</span>
                </div>
                <div>
                  <span className="text-[#64748B] block">Permanent Address</span>
                  <span className="leading-relaxed block">{student.permanentAddress || '—'}</span>
                </div>
                <div>
                  <span className="text-[#64748B] block">City</span>
                  <span className="font-bold">{student.city || '—'}</span>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 3: ACADEMIC & SUBJECTS */}
      {activeTab === 'academic' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Academic History & Assigned Subjects</CardTitle>
            <CardDescription>Prescribed subjects from class curriculum mapping and prior schooling</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl">
              <div>
                <span className="text-[#64748B] block">Previous School Attended</span>
                <span className="font-bold">{student.previousSchool || 'Not recorded'}</span>
              </div>
              <div>
                <span className="text-[#64748B] block">Previous Class Passed</span>
                <span className="font-bold">{student.previousClass || 'Not recorded'}</span>
              </div>
              <div>
                <span className="text-[#64748B] block">Previous Performance</span>
                <span className="font-bold text-[#059669] dark:text-emerald-400">
                  {student.previousPerformance || 'Not recorded'}
                </span>
              </div>
            </div>

            <div>
              <h4 className="font-bold mb-2 uppercase tracking-wider text-[11px]">
                Class Curriculum Subjects ({student.class} · {student.section})
              </h4>
              {subjectsWithTeachers.length === 0 ? (
                <div className="p-6 text-center rounded-xl border border-[#E2E8F0] dark:border-[#262C47] text-[#64748B]">
                  No class subjects assigned yet in Curriculum & Subjects mapping.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {subjectsWithTeachers.map((s, idx) => (
                    <div key={idx} className="p-3 bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl">
                      <p className="font-bold">{s.subject}</p>
                      <p className="text-[11px] text-[#64748B] mt-0.5">{s.teacher}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* TAB 4: ATTENDANCE */}
      {activeTab === 'attendance' && (
        <Card>
          <CardHeader className="flex flex-wrap items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle className="text-sm">Attendance Register & Date-Wise Log</CardTitle>
              <CardDescription>Student-specific attendance entries recorded in school register</CardDescription>
            </div>
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="h-8 px-2.5 border border-[#E2E8F0] dark:border-[#262C47] rounded-lg bg-[#F8FAFC] dark:bg-[#1B2036] text-xs font-medium"
            >
              <option value="All">All Recorded Months</option>
              {attendanceMonths.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </CardHeader>
          <CardContent className="p-0">
            {filteredAttendance.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64748B]">
                No attendance log entries recorded yet for {student.name}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left sp-data-table">
                  <thead>
                    <tr>
                      <th className="p-3">Date</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Check-in Time</th>
                      <th className="p-3">Remarks / Reason</th>
                      <th className="p-3">Recorded By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                    {filteredAttendance.map((row) => (
                      <tr key={row.id}>
                        <td className="p-3 font-mono font-medium">{row.date}</td>
                        <td className="p-3">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium capitalize ${
                              row.status === 'present'
                                ? 'bg-emerald-50 dark:bg-emerald-500/15 text-[#059669] dark:text-emerald-300'
                                : row.status === 'late'
                                ? 'bg-amber-50 dark:bg-amber-500/15 text-[#D97706] dark:text-amber-300'
                                : row.status === 'absent'
                                ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300'
                                : 'bg-indigo-50 dark:bg-indigo-500/15 text-[#4F46E5] dark:text-indigo-300'
                            }`}
                          >
                            {row.status}
                          </span>
                        </td>
                        <td className="p-3 font-mono text-[#64748B]">{row.checkInTime || '—'}</td>
                        <td className="p-3">
                          {row.remarks || row.lateReason || row.absentReason || row.leaveReason || '—'}
                        </td>
                        <td className="p-3 text-[#64748B] font-mono text-[11px]">{row.recordedBy || 'Register'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB 5: FEE RECORDS */}
      {activeTab === 'fees' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Fee Ledger & Challan History</CardTitle>
            <CardDescription>Student-specific tuition billing vouchers and payments</CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {studentChallans.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64748B]">
                No fee challans generated yet for {student.name}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left sp-data-table">
                  <thead>
                    <tr>
                      <th className="p-3">Challan #</th>
                      <th className="p-3">Billing Month</th>
                      <th className="p-3 text-right">Amount</th>
                      <th className="p-3">Due Date</th>
                      <th className="p-3">Payment Date</th>
                      <th className="p-3">Method</th>
                      <th className="p-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                    {studentChallans.map((ch) => (
                      <tr key={ch.id}>
                        <td className="p-3 font-mono font-bold">{ch.challanNumber}</td>
                        <td className="p-3 font-medium">{ch.month}</td>
                        <td className="p-3 text-right font-bold tabular-nums font-mono">
                          Rs. {ch.amount.toLocaleString()}
                        </td>
                        <td className="p-3 font-mono text-[#64748B]">{ch.dueDate}</td>
                        <td className="p-3 font-mono text-[#059669]">{ch.paymentDate || '—'}</td>
                        <td className="p-3 text-[#64748B]">{ch.paymentMethod || 'Pending'}</td>
                        <td className="p-3">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium capitalize ${
                              ch.status === 'paid'
                                ? 'bg-emerald-50 dark:bg-emerald-500/15 text-[#059669]'
                                : ch.status === 'overdue'
                                ? 'bg-rose-50 dark:bg-rose-500/15 text-rose-600'
                                : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700'
                            }`}
                          >
                            {ch.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB 6: COMPLAINTS */}
      {activeTab === 'complaints' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Disciplinary & Conduct Records</CardTitle>
            <CardDescription>Behavioral incidents and remediation notes</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {studentComplaints.length === 0 ? (
              <div className="p-8 text-center space-y-2">
                <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto" />
                <p className="font-bold text-sm">Exemplary Discipline Record</p>
                <p className="text-xs text-[#64748B]">
                  No behavioral notices or disciplinary incidents registered for this student.
                </p>
              </div>
            ) : (
              <div className="space-y-3 text-xs">
                {studentComplaints.map((cmp) => (
                  <div key={cmp.id} className="p-4 bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono font-bold bg-amber-50 dark:bg-amber-500/15 text-amber-800 dark:text-amber-300 px-2 py-0.5 rounded">
                          {cmp.category}
                        </span>
                        <h4 className="font-bold text-sm">{cmp.title}</h4>
                      </div>
                      <span className="font-mono text-[#64748B] text-[11px]">{cmp.date}</span>
                    </div>
                    <p className="leading-relaxed">{cmp.description}</p>
                    <div className="pt-2 border-t border-[#E2E8F0] dark:border-[#262C47] flex flex-wrap items-center justify-between text-[11px] text-[#64748B]">
                      <span>Reported By: <strong>{cmp.reportedBy}</strong></span>
                      <span className="text-[#059669] font-semibold">Status: {cmp.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB 7: EXAMINATION RESULTS */}
      {activeTab === 'exams' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Examination Results & Assessment Marks</CardTitle>
            <CardDescription>Verified assessment grade sheets recorded in examination branch</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {studentExams.length === 0 && liveMarks.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64748B]">
                No term exam records published yet for this student.
              </div>
            ) : (
              <>
                {liveMarks.length > 0 && (
                  <div className="border border-[#E2E8F0] dark:border-[#262C47] rounded-xl overflow-hidden">
                    <div className="px-4 py-2.5 bg-[#F8FAFC] dark:bg-[#1B2036] border-b border-[#E2E8F0] dark:border-[#262C47] text-xs font-bold">
                      Recent Assessment Marks Entries
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left sp-data-table">
                        <thead>
                          <tr>
                            <th className="p-3">Subject</th>
                            <th className="p-3 text-right">Marks</th>
                            <th className="p-3 text-center">Percentage</th>
                            <th className="p-3 text-center">Grade</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                          {liveMarks.map((m) => (
                            <tr key={m.id}>
                              <td className="p-3 font-semibold">{m.subjectName}</td>
                              <td className="p-3 text-right font-mono tabular-nums">
                                {m.isAbsent ? 'Absent' : `${m.obtainedMarks} / ${m.totalMarks}`}
                              </td>
                              <td className="p-3 text-center font-mono tabular-nums">{m.percentage}%</td>
                              <td className="p-3 text-center font-bold text-[#059669]">{m.grade}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {studentExams.map((exam) => (
                  <div key={exam.id} className="border border-[#E2E8F0] dark:border-[#262C47] rounded-xl overflow-hidden">
                    <div className="bg-gradient-to-r from-[#1E1B4B] to-[#312E81] text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <h4 className="font-bold text-sm">{exam.examName}</h4>
                        <p className="text-xs text-indigo-200">Session {exam.session} · {exam.date}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-xs font-mono">
                        <span>Total: <strong>{exam.obtainedMarks} / {exam.totalMarks}</strong></span>
                        <span className="text-emerald-300 font-bold">{exam.percentage}% ({exam.grade})</span>
                        {exam.position && <span className="text-indigo-200">{exam.position}</span>}
                      </div>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs text-left sp-data-table">
                        <thead>
                          <tr>
                            <th className="p-3">Subject</th>
                            <th className="p-3 text-right">Max Marks</th>
                            <th className="p-3 text-right">Obtained Marks</th>
                            <th className="p-3 text-center">Grade</th>
                            <th className="p-3">Remarks</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                          {exam.subjects.map((sub, sIdx) => (
                            <tr key={sIdx}>
                              <td className="p-3 font-semibold">{sub.subject}</td>
                              <td className="p-3 text-right font-mono text-[#64748B]">{sub.totalMarks}</td>
                              <td className="p-3 text-right font-mono font-bold">{sub.obtainedMarks}</td>
                              <td className="p-3 text-center font-bold text-[#059669]">{sub.grade}</td>
                              <td className="p-3 text-[#64748B]">{sub.remarks || '—'}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))}
              </>
            )}
          </CardContent>
        </Card>
      )}

      {/* TAB 8: DOCUMENTS */}
      {activeTab === 'documents' && (
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Student Documents & Certificates</CardTitle>
            <CardDescription>NADRA B-Form, birth certificates, and school leaving certificates</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {!student.documents || student.documents.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64748B]">
                No documents attached yet to this student record.
              </div>
            ) : (
              <div className="divide-y divide-[#E2E8F0] dark:divide-[#262C47] text-xs">
                {student.documents.map((doc) => (
                  <div key={doc.id} className="py-3.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <FileCheck className="w-5 h-5 text-[#4F46E5] shrink-0" />
                      <div className="min-w-0">
                        <p className="font-bold truncate">{doc.title}</p>
                        <p className="text-[11px] text-[#64748B] font-mono">
                          {doc.type} · Attached on {doc.date} {doc.fileSize && `· ${doc.fileSize}`}
                        </p>
                      </div>
                    </div>
                    <span className="text-[11px] font-mono font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 rounded shrink-0">
                      {doc.status === 'verified' ? 'Verified' : 'Pending'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Official A4 Profile PDF Export & Preview Modal */}
      <StudentProfilePdfModal
        isOpen={isPdfModalOpen}
        onClose={() => setIsPdfModalOpen(false)}
        student={student}
        school={school}
        currentRole={currentRole}
        studentClass={studentClass}
        inchargeName={incharge.inchargeName}
        inchargePhone={incharge.inchargePhone}
        subjectsWithTeachers={subjectsWithTeachers}
        attendanceRecords={studentAttendance}
        feeChallans={studentChallans}
        examResults={studentExams}
        marksRecords={liveMarks}
      />
    </div>
  );
};
