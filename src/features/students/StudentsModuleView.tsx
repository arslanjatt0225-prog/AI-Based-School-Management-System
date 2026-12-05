import React, { useState, useMemo, useEffect } from 'react';
import {
  GraduationCap,
  UserPlus,
  Download,
  Eye,
  Edit,
  Trash2,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Building,
  UserCheck,
  AlertCircle,
  Power,
  RotateCcw,
  ArrowUpDown,
  Award,
  MapPin,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { StatCard } from '../../components/ui/StatCard';
import { Button } from '../../components/ui/Button';
import { SearchInput } from '../../components/ui/SearchInput';
import { SchoolBrandingHeader } from '../../components/layout/SchoolBrandingHeader';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import {
  DirectoryViewToggle,
  DirectoryViewMode,
  DirectoryAvatar,
  DirectoryStatusBadge,
} from '../../components/shared/DirectoryControls';
import { StudentAdmissionForm } from './StudentAdmissionForm';
import { StudentProfileView } from './StudentProfileView';
import { useSchoolData } from '../../context/SchoolDataContext';
import { mockStudentExamResults, mockComplaints, mockUsers } from '../../services/mockData';
import { Student, RoleType } from '../../types';
import { cn } from '../../lib/utils';

interface StudentsModuleViewProps {
  currentRole?: RoleType;
  viewVariant?: 'directory' | 'admissions';
}

type SortKey =
  | 'name_asc'
  | 'name_desc'
  | 'id_asc'
  | 'class_asc'
  | 'attendance_desc'
  | 'fee_due_desc'
  | 'admission_desc';

export const StudentsModuleView: React.FC<StudentsModuleViewProps> = ({
  currentRole = 'school-admin',
  viewVariant = 'directory',
}) => {
  const isAdmissionsMode = viewVariant === 'admissions';
  const viewStorageKey = isAdmissionsMode
    ? 'al_miftah_admissions_view_mode'
    : 'al_miftah_students_view_mode';

  const {
    students,
    teachers,
    activeSchool,
    addStudent,
    updateStudent,
    deleteStudent,
    classes,
    teachingAssignments,
    marksRecords,
  } = useSchoolData();

  // Persistent Grid / List View Mode
  const [viewMode, setViewMode] = useState<DirectoryViewMode>(() => {
    try {
      const saved = localStorage.getItem(viewStorageKey);
      return saved === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(viewStorageKey, viewMode);
    } catch {}
  }, [viewMode, viewStorageKey]);

  // Navigation / View states
  const [viewingStudent, setViewingStudent] = useState<Student | null>(null);
  const [isAdmissionFormOpen, setIsAdmissionFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [editReturnToProfileId, setEditReturnToProfileId] = useState<string | null>(null);

  // Delete Confirmation state
  const [studentToDelete, setStudentToDelete] = useState<Student | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Search, Filters, and Sort
  const [searchQuery, setSearchQuery] = useState('');
  const [classFilter, setClassFilter] = useState('All');
  const [campusFilter, setCampusFilter] = useState('All');
  const [sessionFilter, setSessionFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState<SortKey>(
    isAdmissionsMode ? 'admission_desc' : 'name_asc'
  );

  // Pagination (20 divides cleanly into 5-col & 4-col grids and displays current cohort together)
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20;

  // Permissions
  const canAddOrEdit = currentRole === 'school-admin' || currentRole === 'receptionist';
  const canDelete = currentRole === 'school-admin';
  const canToggleStatus = currentRole === 'school-admin' || currentRole === 'receptionist';

  // Resolve active teacher record when signed in as Teacher for class-level access control
  const activeTeacherProfile = useMemo(() => {
    if (currentRole !== 'teacher') return undefined;
    const teacherUser = mockUsers.teacher;
    return teachers.find(
      (t) =>
        t.schoolId === activeSchool.id &&
        (t.email.toLowerCase() === teacherUser.email.toLowerCase() ||
          t.name.toLowerCase() === teacherUser.name.toLowerCase())
    );
  }, [currentRole, teachers, activeSchool.id]);

  // School-scoped + Role-authorized students
  const schoolStudents = useMemo(() => {
    const inSchool = students.filter((s) => s.schoolId === activeSchool.id);
    if (currentRole !== 'teacher' || !activeTeacherProfile) {
      return inSchool;
    }

    const authorizedPairs = new Set<string>();
    const normalize = (val: string) => val.trim().toLowerCase();

    classes
      .filter(
        (c) =>
          c.schoolId === activeSchool.id &&
          (c.classInchargeId === activeTeacherProfile.id ||
            c.assignedTeacherIds?.includes(activeTeacherProfile.id))
      )
      .forEach((c) => {
        authorizedPairs.add(`${normalize(c.name)}::${normalize(c.section)}`);
      });

    teachingAssignments
      .filter((a) => a.teacherId === activeTeacherProfile.id && a.status === 'active')
      .forEach((a) => {
        authorizedPairs.add(`${normalize(a.className)}::${normalize(a.section)}`);
      });

    // If no structured assignments found, fall back gracefully to teacher.assignedClasses strings
    if (authorizedPairs.size === 0 && activeTeacherProfile.assignedClasses.length > 0) {
      return inSchool.filter((s) =>
        activeTeacherProfile.assignedClasses.some((clsLabel) =>
          clsLabel.toLowerCase().includes(s.class.toLowerCase())
        )
      );
    }

    return inSchool.filter((s) =>
      authorizedPairs.has(`${normalize(s.class)}::${normalize(s.section)}`)
    );
  }, [students, activeSchool.id, currentRole, activeTeacherProfile, classes, teachingAssignments]);

  // Helper: Campus derivation without mutating existing records
  const getStudentCampus = (student: Student): string => {
    if (student.campus && student.campus.trim()) return student.campus;
    if (student.gender === 'Female') return 'Girls Campus';
    if (student.gender === 'Male') return 'Boys Campus';
    return activeSchool.campusName || 'Main Campus';
  };

  // Helper: Latest Academic Result / Performance Summary from real data
  const getAcademicSummary = (student: Student): { label: string; grade: string } => {
    const studentMarks = marksRecords.filter((m) => m.studentId === student.id && !m.isAbsent);
    if (studentMarks.length > 0) {
      const avgPct =
        Math.round(
          (studentMarks.reduce((acc, m) => acc + m.percentage, 0) / studentMarks.length) * 10
        ) / 10;
      const latestGrade = studentMarks[0]?.grade || student.academicGrade;
      return {
        label: `${avgPct}% (${latestGrade})`,
        grade: latestGrade,
      };
    }

    const examList = mockStudentExamResults[student.id];
    if (examList && examList.length > 0) {
      const latest = examList[0];
      return {
        label: `${latest.percentage}% (${latest.grade})`,
        grade: latest.grade,
      };
    }

    if (student.academicGrade) {
      return {
        label: `Grade ${student.academicGrade}`,
        grade: student.academicGrade,
      };
    }

    if (student.previousPerformance) {
      return {
        label: student.previousPerformance,
        grade: 'N/A',
      };
    }

    return { label: 'Enrolled', grade: '—' };
  };

  // Helper: Relevant Pending Action / Alert from real records
  const getStudentAlert = (
    student: Student
  ): { label: string; tone: 'rose' | 'amber' } | null => {
    if (student.status === 'Suspended') {
      return { label: 'Account Suspended', tone: 'rose' };
    }
    if (student.feeStatus === 'due' || (student.outstandingBalance || 0) > 0) {
      const amount = student.outstandingBalance || student.monthlyTuitionFee;
      return {
        label:
          student.feeStatus === 'partial'
            ? `Partial Fee: Rs. ${amount.toLocaleString()}`
            : `Fee Due: Rs. ${amount.toLocaleString()}`,
        tone: student.feeStatus === 'partial' ? 'amber' : 'rose',
      };
    }
    if (student.attendanceRate < 85) {
      return { label: `Low Attendance (${student.attendanceRate}%)`, tone: 'amber' };
    }
    const openConduct = mockComplaints.filter(
      (c) =>
        c.studentId === student.id &&
        c.status !== 'Resolved' &&
        c.status !== 'Dismissed'
    );
    if (openConduct.length > 0) {
      return {
        label: `${openConduct.length} Pending Conduct Notice`,
        tone: 'amber',
      };
    }
    return null;
  };

  // Dynamic Filter Options derived from live data
  const classOptions = useMemo(() => {
    const set = new Set<string>();
    classes
      .filter((c) => c.schoolId === activeSchool.id)
      .forEach((c) => set.add(c.name));
    schoolStudents.forEach((s) => set.add(s.class));
    return Array.from(set).sort();
  }, [classes, activeSchool.id, schoolStudents]);

  const campusOptions = useMemo(() => {
    const set = new Set<string>(['Boys Campus', 'Girls Campus']);
    schoolStudents.forEach((s) => set.add(getStudentCampus(s)));
    return Array.from(set);
  }, [schoolStudents, activeSchool.campusName]);

  const sessionOptions = useMemo(() => {
    const set = new Set<string>();
    schoolStudents.forEach((s) => {
      if (s.academicSession) set.add(s.academicSession);
    });
    return Array.from(set).sort().reverse();
  }, [schoolStudents]);

  // Filtering + Sorting
  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = schoolStudents.filter((student) => {
      const campusLabel = getStudentCampus(student);

      const matchesSearch =
        q === '' ||
        student.name.toLowerCase().includes(q) ||
        student.admissionNo.toLowerCase().includes(q) ||
        student.rollNo.toLowerCase().includes(q) ||
        student.class.toLowerCase().includes(q) ||
        student.section.toLowerCase().includes(q) ||
        campusLabel.toLowerCase().includes(q) ||
        student.fatherName.toLowerCase().includes(q);

      const matchesClass =
        classFilter === 'All' ||
        student.class.toLowerCase() === classFilter.toLowerCase();

      const matchesCampus =
        campusFilter === 'All' ||
        campusLabel.toLowerCase() === campusFilter.toLowerCase();

      const matchesSession =
        sessionFilter === 'All' || student.academicSession === sessionFilter;

      const matchesStatus =
        statusFilter === 'All' ||
        student.status.toLowerCase() === statusFilter.toLowerCase();

      return (
        matchesSearch &&
        matchesClass &&
        matchesCampus &&
        matchesSession &&
        matchesStatus
      );
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'name_asc':
          return a.name.localeCompare(b.name);
        case 'name_desc':
          return b.name.localeCompare(a.name);
        case 'id_asc':
          return a.admissionNo.localeCompare(b.admissionNo);
        case 'class_asc':
          return `${a.class} ${a.section}`.localeCompare(`${b.class} ${b.section}`);
        case 'attendance_desc':
          return b.attendanceRate - a.attendanceRate;
        case 'fee_due_desc':
          return (b.outstandingBalance || 0) - (a.outstandingBalance || 0);
        case 'admission_desc':
          return (b.admissionDate || '').localeCompare(a.admissionDate || '');
        default:
          return 0;
      }
    });
  }, [
    schoolStudents,
    searchQuery,
    classFilter,
    campusFilter,
    sessionFilter,
    statusFilter,
    sortBy,
  ]);

  const totalPages = Math.ceil(filteredStudents.length / pageSize) || 1;
  const safePage = Math.min(currentPage, totalPages);
  const paginatedStudents = filteredStudents.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const hasActiveFilters =
    searchQuery !== '' ||
    classFilter !== 'All' ||
    campusFilter !== 'All' ||
    sessionFilter !== 'All' ||
    statusFilter !== 'All';

  const handleResetFilters = () => {
    setSearchQuery('');
    setClassFilter('All');
    setCampusFilter('All');
    setSessionFilter('All');
    setStatusFilter('All');
    setCurrentPage(1);
  };

  // Form Handlers
  const handleSaveStudent = (savedData: Student, addAnother?: boolean) => {
    if (editingStudent) {
      updateStudent(editingStudent.id, savedData);
      const returnId = editReturnToProfileId;
      setEditingStudent(null);
      setIsAdmissionFormOpen(false);
      setEditReturnToProfileId(null);
      if (returnId) {
        setViewingStudent({ ...editingStudent, ...savedData });
      }
    } else {
      addStudent(savedData);
      if (!addAnother) {
        setIsAdmissionFormOpen(false);
      }
    }
  };

  const handleToggleStudentStatus = (student: Student) => {
    const nextStatus = student.status === 'Active' ? 'Inactive' : 'Active';
    updateStudent(student.id, { status: nextStatus });
  };

  const handleConfirmDelete = () => {
    if (!studentToDelete) return;
    setIsDeleting(true);
    setTimeout(() => {
      deleteStudent(studentToDelete.id);
      setIsDeleting(false);
      setStudentToDelete(null);
    }, 350);
  };

  const handleExportCSV = () => {
    const headers = [
      'Admission No',
      'Roll No',
      'Full Name',
      'Class',
      'Section',
      'Campus',
      'Gender',
      'DOB',
      'B-Form',
      'Father Name',
      'Father Mobile',
      'Attendance Rate (%)',
      'Academic Grade',
      'Fee Status',
      'Status',
    ];

    const rows = filteredStudents.map((s) => [
      s.admissionNo,
      s.rollNo,
      `"${s.name}"`,
      `"${s.class}"`,
      `"${s.section}"`,
      `"${getStudentCampus(s)}"`,
      s.gender,
      s.dob,
      s.bForm,
      `"${s.fatherName}"`,
      s.fatherPhone,
      s.attendanceRate,
      s.academicGrade,
      s.feeStatus,
      s.status,
    ]);

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute(
      'download',
      `${activeSchool.code}_Students_Directory_${new Date().toISOString().split('T')[0]}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Sync viewingStudent with live context updates
  const liveViewingStudent = viewingStudent
    ? students.find((s) => s.id === viewingStudent.id) || viewingStudent
    : null;

  // If viewing a full student profile
  if (liveViewingStudent) {
    return (
      <StudentProfileView
        student={liveViewingStudent}
        school={activeSchool}
        currentRole={currentRole}
        onBack={() => setViewingStudent(null)}
        onEdit={(studentToEdit) => {
          setEditReturnToProfileId(studentToEdit.id);
          setViewingStudent(null);
          setEditingStudent(studentToEdit);
          setIsAdmissionFormOpen(true);
        }}
      />
    );
  }

  // If viewing the admission form
  if (isAdmissionFormOpen) {
    return (
      <StudentAdmissionForm
        school={activeSchool}
        initialData={editingStudent}
        onSave={handleSaveStudent}
        onCancel={() => {
          setIsAdmissionFormOpen(false);
          if (editReturnToProfileId && editingStudent) {
            setViewingStudent(editingStudent);
          }
          setEditReturnToProfileId(null);
          setEditingStudent(null);
        }}
      />
    );
  }

  const activeCount = schoolStudents.filter((s) => s.status === 'Active').length;
  const inactiveCount = schoolStudents.filter((s) => s.status === 'Inactive').length;
  const leftCount = schoolStudents.filter((s) => s.status === 'Left').length;

  const currentSessionLabel = activeSchool.academicSession || '2026–2027';
  const normalizeSession = (val: string) => val.replace(/[–—]/g, '-').trim();
  const currentSessionIntakeCount = schoolStudents.filter(
    (s) => normalizeSession(s.academicSession || '') === normalizeSession(currentSessionLabel)
  ).length;
  const activeIntakeSessionLabel =
    currentSessionIntakeCount > 0
      ? currentSessionLabel
      : sessionOptions[0] || currentSessionLabel;
  const displayedIntakeCount =
    currentSessionIntakeCount > 0
      ? currentSessionIntakeCount
      : schoolStudents.filter(
          (s) =>
            normalizeSession(s.academicSession || '') ===
            normalizeSession(activeIntakeSessionLabel)
        ).length;

  return (
    <div className="space-y-4">
      {/* Dynamic School Branding Header */}
      <SchoolBrandingHeader
        school={activeSchool}
        accentTone="blue"
        title={
          currentRole === 'teacher'
            ? 'My Assigned Students Directory'
            : isAdmissionsMode
            ? 'Admissions & Intake Registry'
            : 'Students Directory & Admissions'
        }
        subtitle={
          currentRole === 'teacher'
            ? 'Enrolled students across your assigned classes and sections'
            : isAdmissionsMode
            ? 'Intake Pipeline, New Student Enrollments, Admission Records & Campus Allocation'
            : 'Admitted Student Profiles, Academic Standing & Campus Directory'
        }
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              icon={<Download className="w-3.5 h-3.5" />}
              onClick={handleExportCSV}
            >
              Export CSV
            </Button>
            {canAddOrEdit && (
              <Button
                size="sm"
                icon={<UserPlus className="w-3.5 h-3.5" />}
                onClick={() => {
                  setEditingStudent(null);
                  setIsAdmissionFormOpen(true);
                }}
              >
                {isAdmissionsMode ? 'New Admission' : 'Add Student'}
              </Button>
            )}
          </div>
        }
      />

      {/* KPI Overview Strip */}
      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label={isAdmissionsMode ? 'Total Intake Registry' : 'Total Admitted'}
          value={schoolStudents.length.toLocaleString()}
          subtext={currentRole === 'teacher' ? 'In your assigned classes' : 'Registered in active rosters'}
          icon={<GraduationCap className="w-5 h-5" />}
          tone="blue"
        />
        <StatCard
          label="Active Enrollment"
          value={activeCount}
          subtext="Attending scheduled classes"
          icon={<UserCheck className="w-5 h-5" />}
          tone="green"
        />
        <StatCard
          label={
            isAdmissionsMode
              ? currentSessionIntakeCount > 0
                ? 'Current Session Intake'
                : 'Latest Session Intake'
              : 'Classes Configured'
          }
          value={
            isAdmissionsMode
              ? displayedIntakeCount
              : classes.filter((c) => c.schoolId === activeSchool.id).length
          }
          subtext={isAdmissionsMode ? `Session ${activeIntakeSessionLabel}` : 'Class & section units'}
          icon={<Building className="w-5 h-5" />}
          tone="purple"
        />
        <StatCard
          label={isAdmissionsMode ? 'Fee Cleared / Verified' : 'Fee Cleared'}
          value={`${schoolStudents.filter((s) => s.feeStatus === 'paid').length} / ${schoolStudents.length}`}
          subtext="Current month billing"
          icon={<ShieldCheck className="w-5 h-5" />}
          tone="teal"
        />
      </div>

      {/* Main Directory Container */}
      <Card accentTone={isAdmissionsMode ? 'teal' : 'blue'}>
        <CardHeader className="pb-4 space-y-3.5">
          {/* Top Row: Title + Quick Search + Grid/List View Toggle */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="min-w-0">
              <CardTitle className="text-base text-[#14182E] dark:text-[#F1F5F9]">
                {isAdmissionsMode ? 'Admissions & Intake Directory' : 'Student Profile Directory'}
              </CardTitle>
              <CardDescription>
                {isAdmissionsMode
                  ? 'Switch between Grid cards and List rows or click any record to inspect admission info, guardian details, and fees'
                  : 'Click any profile card or row to view full admission, guardian, attendance, fee, and academic records'}
              </CardDescription>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0">
              <div className="w-full sm:w-64 md:w-72 min-w-0">
                <SearchInput
                  placeholder="Search name, ID, class, campus..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  onClear={() => {
                    setSearchQuery('');
                    setCurrentPage(1);
                  }}
                />
              </div>

              <DirectoryViewToggle value={viewMode} onChange={setViewMode} />
            </div>
          </div>

          {/* Filter Strip: Quick Status Tabs + Dropdown Filters + Matching Count */}
          <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-3 pt-1">
            {/* Quick All / Active / Inactive / Left Segmented Filter */}
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Admission status quick filter"
                className="inline-flex items-center p-1 rounded-xl bg-[#F3F6FC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
              >
                {[
                  { id: 'All', label: `All (${schoolStudents.length})` },
                  { id: 'Active', label: `Active (${activeCount})` },
                  { id: 'Inactive', label: `Inactive (${inactiveCount})` },
                  ...(leftCount > 0 ? [{ id: 'Left', label: `Left (${leftCount})` }] : []),
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setStatusFilter(tab.id);
                      setCurrentPage(1);
                    }}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0',
                      statusFilter === tab.id
                        ? 'bg-white dark:bg-[#272D4B] text-[#14182E] dark:text-[#F1F5F9] shadow-xs'
                        : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-[#F1F5F9]'
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] tabular-nums px-1">
                <strong className="text-[#14182E] dark:text-[#F1F5F9]">{filteredStudents.length}</strong>{' '}
                {filteredStudents.length === 1 ? 'matching profile' : 'matching profiles'}
              </span>
            </div>

            {/* Dropdown Filters & Sort */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <select
                aria-label="Filter by Class"
                value={classFilter}
                onChange={(e) => {
                  setClassFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-9 px-2.5 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl text-xs font-medium focus:outline-none focus:border-[#4F46E5]"
              >
                <option value="All">All Classes</option>
                {classOptions.map((cls) => (
                  <option key={cls} value={cls}>
                    {cls}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by Campus"
                value={campusFilter}
                onChange={(e) => {
                  setCampusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-9 px-2.5 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl text-xs font-medium focus:outline-none focus:border-[#4F46E5]"
              >
                <option value="All">All Campuses</option>
                {campusOptions.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by Status"
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-9 px-2.5 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl text-xs font-medium focus:outline-none focus:border-[#4F46E5]"
              >
                <option value="All">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
                <option value="Left">Left</option>
                <option value="Suspended">Suspended</option>
                <option value="Alumni">Alumni</option>
              </select>

              <div className="relative flex items-center">
                <ArrowUpDown className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 pointer-events-none" />
                <select
                  aria-label="Sort Students"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value as SortKey);
                    setCurrentPage(1);
                  }}
                  className="w-full h-9 pl-7 pr-2.5 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl text-xs font-medium focus:outline-none focus:border-[#4F46E5]"
                >
                  <option value="admission_desc">Newest Admissions</option>
                  <option value="name_asc">Name (A–Z)</option>
                  <option value="name_desc">Name (Z–A)</option>
                  <option value="id_asc">Admission ID</option>
                  <option value="class_asc">Class & Section</option>
                  <option value="attendance_desc">Attendance %</option>
                  <option value="fee_due_desc">Pending Balance</option>
                </select>
              </div>
            </div>
          </div>

          {/* Optional Session / Reset Strip if sessions > 1 or filters active */}
          {(hasActiveFilters || sessionOptions.length > 1) && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
              <div className="flex items-center gap-2">
                {sessionOptions.length > 1 && (
                  <select
                    aria-label="Filter by Session"
                    value={sessionFilter}
                    onChange={(e) => {
                      setSessionFilter(e.target.value);
                      setCurrentPage(1);
                    }}
                    className="h-7 px-2 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#475569] dark:text-[#CBD5E1] border border-[#E2E8F0] dark:border-[#262C47] rounded-lg text-[11px] font-medium"
                  >
                    <option value="All">All Sessions</option>
                    {sessionOptions.map((sess) => (
                      <option key={sess} value={sess}>
                        Session {sess}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4F46E5] dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Clear active filters</span>
                </button>
              )}
            </div>
          )}
        </CardHeader>

        <CardContent className={viewMode === 'grid' ? 'p-4' : 'p-0'}>
          {paginatedStudents.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-500/15 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
                <GraduationCap className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-sm mx-auto">
                <p className="font-bold text-sm text-[#14182E] dark:text-[#F1F5F9]">
                  No student profiles match the current filters
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Try adjusting your search keywords, class, campus, or admission status filter.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                {hasActiveFilters && (
                  <Button
                    size="sm"
                    variant="outline"
                    icon={<RotateCcw className="w-3.5 h-3.5" />}
                    onClick={handleResetFilters}
                  >
                    Reset Filters
                  </Button>
                )}
                {canAddOrEdit && (
                  <Button
                    size="sm"
                    icon={<UserPlus className="w-3.5 h-3.5" />}
                    onClick={() => {
                      setEditingStudent(null);
                      setIsAdmissionFormOpen(true);
                    }}
                  >
                    Add Student
                  </Button>
                )}
              </div>
            </div>
          ) : viewMode === 'grid' ? (
            /* GRID VIEW — Clean Profile Cards */
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 min-[1600px]:grid-cols-6 gap-3">
              {paginatedStudents.map((student, idx) => {
                const campusLabel = getStudentCampus(student);
                const result = getAcademicSummary(student);
                const alert = getStudentAlert(student);

                const topBarGradient = [
                  'from-blue-500 via-sky-400 to-indigo-500',
                  'from-emerald-500 via-green-400 to-teal-500',
                  'from-purple-500 via-fuchsia-400 to-violet-500',
                  'from-amber-400 via-orange-500 to-rose-400',
                  'from-cyan-400 via-sky-500 to-blue-500',
                  'from-pink-500 via-rose-400 to-fuchsia-500',
                ][idx % 6];

                return (
                  <article
                    key={student.id}
                    style={{ animationDelay: `${Math.min(idx, 12) * 20}ms` }}
                    className="sp-card-stagger relative group rounded-2xl border border-[#E2E8F0] dark:border-[#262C47] sp-glossy-card saas-card-shadow hover:shadow-md hover:border-indigo-300 dark:hover:border-indigo-500/50 hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between overflow-hidden h-full"
                  >
                    <span
                      aria-hidden="true"
                      className={cn('absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r', topBarGradient)}
                    />
                    {/* Clickable Profile Area */}
                    <button
                      type="button"
                      onClick={() => setViewingStudent(student)}
                      className="text-left p-3.5 pt-4 flex-1 flex flex-col cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#4F46E5]"
                    >
                      {/* Top Row: Status + Roll */}
                      <div className="flex items-center justify-between gap-2 w-full mb-2.5">
                        <span className="inline-flex items-center gap-1 text-[10px] font-mono tabular-nums font-semibold text-[#64748B] dark:text-[#94A3B8]">
                          <span>Roll #{student.rollNo}</span>
                          {student.isDemo && (
                            <span className="px-1 py-0.2 rounded bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300 text-[9px] font-sans font-bold">
                              Demo
                            </span>
                          )}
                        </span>
                        <DirectoryStatusBadge status={student.status} />
                      </div>

                      {/* Centered Circular Avatar + Identity */}
                      <div className="flex flex-col items-center text-center mb-3">
                        <DirectoryAvatar
                          name={student.name}
                          photoUrl={student.photoUrl}
                          tone={student.gender === 'Female' ? 'pink' : 'blue'}
                          size="lg"
                          className="mb-2.5 group-hover:scale-105"
                        />
                        <h3 className="font-bold text-[13.5px] leading-snug text-[#14182E] dark:text-[#F1F5F9] group-hover:text-[#4F46E5] dark:group-hover:text-indigo-400 transition-colors line-clamp-1 w-full">
                          {student.name}
                        </h3>
                        <p className="text-[11px] font-mono tabular-nums text-[#64748B] dark:text-[#94A3B8] mt-0.5 truncate w-full">
                          {student.admissionNo}
                        </p>
                      </div>

                      {/* Structured Unboxed Metadata */}
                      <div className="mt-auto pt-2.5 border-t border-[#EFF3FA] dark:border-[#222842] space-y-1.5 text-[11px] w-full">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#64748B] dark:text-[#94A3B8]">Class</span>
                          <span className="font-semibold text-[#14182E] dark:text-[#F1F5F9] truncate">
                            {student.class} · {student.section}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#64748B] dark:text-[#94A3B8]">Campus</span>
                          <span className="font-medium text-[#475569] dark:text-[#CBD5E1] truncate flex items-center gap-1">
                            <MapPin className="w-2.5 h-2.5 shrink-0 text-[#94A3B8]" />
                            {campusLabel}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#64748B] dark:text-[#94A3B8]">
                            {isAdmissionsMode ? 'Admitted' : 'Performance'}
                          </span>
                          <span className="font-semibold text-[#4F46E5] dark:text-indigo-400 tabular-nums truncate flex items-center gap-1">
                            {isAdmissionsMode ? (
                              <span className="font-mono">{student.admissionDate || '—'}</span>
                            ) : (
                              <>
                                <Award className="w-3 h-3 shrink-0" />
                                {result.label}
                              </>
                            )}
                          </span>
                        </div>

                        {alert && (
                          <div
                            className={cn(
                              'flex items-center gap-1.5 pt-1 text-[10.5px] font-semibold truncate',
                              alert.tone === 'rose'
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-amber-600 dark:text-amber-400'
                            )}
                          >
                            <AlertCircle className="w-3 h-3 shrink-0" />
                            <span className="truncate">{alert.label}</span>
                          </div>
                        )}
                      </div>
                    </button>

                    {/* Compact Footer Actions */}
                    <div className="px-3 py-2 bg-[#F8FAFC] dark:bg-[#1B2036]/75 border-t border-[#EFF3FA] dark:border-[#222842] flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => setViewingStudent(student)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4F46E5] dark:text-indigo-400 hover:underline cursor-pointer py-0.5"
                      >
                        <Eye className="w-3 h-3" />
                        <span>View Profile</span>
                      </button>

                      <div className="flex items-center gap-0.5">
                        {canAddOrEdit && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingStudent(student);
                              setIsAdmissionFormOpen(true);
                            }}
                            className="p-1.5 text-[#64748B] dark:text-[#94A3B8] hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/15 rounded-lg transition cursor-pointer"
                            title="Edit Student Record"
                            aria-label={`Edit ${student.name}`}
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canToggleStatus && (
                          <button
                            type="button"
                            onClick={() => handleToggleStudentStatus(student)}
                            className={cn(
                              'p-1.5 rounded-lg transition cursor-pointer',
                              student.status === 'Active'
                                ? 'text-[#64748B] dark:text-[#94A3B8] hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/15'
                                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/15'
                            )}
                            title={student.status === 'Active' ? 'Deactivate Student' : 'Activate Student'}
                            aria-label={
                              student.status === 'Active'
                                ? `Deactivate ${student.name}`
                                : `Activate ${student.name}`
                            }
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setStudentToDelete(student)}
                            className="p-1.5 text-[#64748B] dark:text-[#94A3B8] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-lg transition cursor-pointer"
                            title="Delete Student Record"
                            aria-label={`Delete ${student.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            /* LIST VIEW — Clean Reference-Inspired Table */
            <div className="px-3 sm:px-5 py-2 overflow-x-auto">
              <table className="w-full text-[12.5px] text-left sp-list-table">
                <thead>
                  <tr>
                    <th className="px-3.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSortBy(sortBy === 'name_asc' ? 'name_desc' : 'name_asc')}
                        className="inline-flex items-center gap-1 hover:text-[#14182E] dark:hover:text-white cursor-pointer"
                      >
                        <span>Student Profile</span>
                        <ArrowUpDown className="w-3 h-3 opacity-60" />
                      </button>
                    </th>
                    <th className="px-3.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSortBy('id_asc')}
                        className="inline-flex items-center gap-1 hover:text-[#14182E] dark:hover:text-white cursor-pointer"
                      >
                        <span>Admission ID</span>
                        <ArrowUpDown className="w-3 h-3 opacity-60" />
                      </button>
                    </th>
                    <th className="px-3.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSortBy('class_asc')}
                        className="inline-flex items-center gap-1 hover:text-[#14182E] dark:hover:text-white cursor-pointer"
                      >
                        <span>Class & Section</span>
                        <ArrowUpDown className="w-3 h-3 opacity-60" />
                      </button>
                    </th>
                    <th className="px-3.5 whitespace-nowrap">Campus</th>
                    <th className="px-3.5 whitespace-nowrap">Academic / Att.</th>
                    <th className="px-3.5 whitespace-nowrap">Alerts & Fees</th>
                    <th className="px-3.5 text-center whitespace-nowrap">Status</th>
                    <th className="px-3.5 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedStudents.map((student) => {
                    const campusLabel = getStudentCampus(student);
                    const result = getAcademicSummary(student);
                    const alert = getStudentAlert(student);

                    return (
                      <tr
                        key={student.id}
                        onClick={() => setViewingStudent(student)}
                        className="group cursor-pointer"
                      >
                        <td className="px-3.5 py-3">
                          <div className="flex items-center gap-3">
                            <DirectoryAvatar
                              name={student.name}
                              photoUrl={student.photoUrl}
                              tone={student.gender === 'Female' ? 'pink' : 'blue'}
                              size="md"
                            />
                            <div className="min-w-0">
                              <span className="font-bold text-[#14182E] dark:text-[#F1F5F9] inline-flex items-center gap-1.5 hover:text-[#4F46E5] dark:hover:text-indigo-400">
                                <span>{student.name}</span>
                                {student.isDemo && (
                                  <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300 text-[9.5px] font-semibold">
                                    Demo
                                  </span>
                                )}
                              </span>
                              <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] block truncate">
                                {student.fatherName} · Roll #{student.rollNo}
                              </span>
                            </div>
                          </div>
                        </td>

                        <td className="p-3.5 font-mono tabular-nums font-semibold text-[#4F46E5] dark:text-indigo-400">
                          <span className="block">{student.admissionNo}</span>
                          {isAdmissionsMode && student.admissionDate && (
                            <span className="text-[10.5px] font-normal text-[#64748B] dark:text-[#94A3B8] block">
                              {student.admissionDate}
                            </span>
                          )}
                        </td>

                        <td className="p-3.5">
                          <span className="font-semibold text-[#14182E] dark:text-[#F1F5F9] block">
                            {student.class}
                          </span>
                          <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] block">
                            {student.section}
                          </span>
                        </td>

                        <td className="p-3.5 text-[#475569] dark:text-[#CBD5E1] whitespace-nowrap">
                          {campusLabel}
                        </td>

                        <td className="p-3.5 tabular-nums">
                          <span className="font-semibold text-[#14182E] dark:text-[#F1F5F9] block">
                            {result.label}
                          </span>
                          <span
                            className={cn(
                              'text-[11px] font-mono',
                              student.attendanceRate >= 90
                                ? 'text-[#059669] dark:text-emerald-400'
                                : student.attendanceRate >= 75
                                ? 'text-[#D97706] dark:text-amber-400'
                                : 'text-[#E11D48] dark:text-rose-400'
                            )}
                          >
                            {student.attendanceRate}% attendance
                          </span>
                        </td>

                        <td className="p-3.5">
                          {alert ? (
                            <span
                              className={cn(
                                'inline-flex items-center gap-1 text-[11px] font-semibold',
                                alert.tone === 'rose'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              )}
                            >
                              <AlertCircle className="w-3 h-3 shrink-0" />
                              <span>{alert.label}</span>
                            </span>
                          ) : (
                            <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                              All clear · Fees {student.feeStatus}
                            </span>
                          )}
                        </td>

                        <td className="p-3.5 text-center">
                          <DirectoryStatusBadge status={student.status} />
                        </td>

                        <td className="p-3.5 text-right" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setViewingStudent(student)}
                              className="p-1.5 text-[#64748B] dark:text-[#94A3B8] hover:text-[#4F46E5] dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 rounded-lg transition cursor-pointer"
                              title="View Full Student Profile"
                              aria-label={`View ${student.name}`}
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            {canAddOrEdit && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingStudent(student);
                                  setIsAdmissionFormOpen(true);
                                }}
                                className="p-1.5 text-[#64748B] dark:text-[#94A3B8] hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/15 rounded-lg transition cursor-pointer"
                                title="Edit Student Record"
                                aria-label={`Edit ${student.name}`}
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                            )}
                            {canToggleStatus && (
                              <button
                                type="button"
                                onClick={() => handleToggleStudentStatus(student)}
                                className="p-1.5 text-[#64748B] dark:text-[#94A3B8] hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 rounded-lg transition cursor-pointer"
                                title={student.status === 'Active' ? 'Deactivate Student' : 'Activate Student'}
                                aria-label={
                                  student.status === 'Active'
                                    ? `Deactivate ${student.name}`
                                    : `Activate ${student.name}`
                                }
                              >
                                <Power className="w-4 h-4" />
                              </button>
                            )}
                            {canDelete && (
                              <button
                                type="button"
                                onClick={() => setStudentToDelete(student)}
                                className="p-1.5 text-[#64748B] dark:text-[#94A3B8] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-lg transition cursor-pointer"
                                title="Delete Student Record"
                                aria-label={`Delete ${student.name}`}
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination Controls */}
          <div
            className={cn(
              'p-4 border-t border-[#E2E8F0] dark:border-[#262C47] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#64748B] dark:text-[#94A3B8]',
              viewMode === 'grid' && '-mx-4 -mb-4 mt-4 px-4'
            )}
          >
            <div className="tabular-nums">
              Showing{' '}
              <strong className="text-[#14182E] dark:text-[#F1F5F9]">
                {filteredStudents.length > 0 ? (safePage - 1) * pageSize + 1 : 0}
              </strong>{' '}
              to{' '}
              <strong className="text-[#14182E] dark:text-[#F1F5F9]">
                {Math.min(safePage * pageSize, filteredStudents.length)}
              </strong>{' '}
              of <strong className="text-[#14182E] dark:text-[#F1F5F9]">{filteredStudents.length}</strong> students
            </div>

            <div className="flex items-center gap-1.5">
              <Button
                size="sm"
                variant="outline"
                disabled={safePage === 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                icon={<ChevronLeft className="w-3.5 h-3.5" />}
              >
                Previous
              </Button>
              <span className="px-3 py-1 font-mono tabular-nums text-[#14182E] dark:text-[#F1F5F9] font-semibold bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] rounded-lg">
                Page {safePage} of {totalPages}
              </span>
              <Button
                size="sm"
                variant="outline"
                disabled={safePage === totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              >
                <span>Next</span>
                <ChevronRight className="w-3.5 h-3.5 ml-1" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!studentToDelete}
        onClose={() => setStudentToDelete(null)}
        onConfirm={handleConfirmDelete}
        isLoading={isDeleting}
        title="Delete Student Record"
        message={`Are you sure you want to delete ${studentToDelete?.name} (Admission # ${studentToDelete?.admissionNo})? This action will permanently remove the student from active rosters and may affect associated attendance, examination result, and fee ledger records. This action cannot be undone.`}
        confirmText="Yes, Delete Student"
        cancelText="Keep Student"
        type="danger"
      />
    </div>
  );
};
