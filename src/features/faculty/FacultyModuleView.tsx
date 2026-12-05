import React, { useState, useMemo, useEffect } from 'react';
import {
  Users,
  UserPlus,
  Eye,
  Edit,
  Trash2,
  Mail,
  Phone,
  BookOpen,
  GraduationCap,
  Layers,
  Award,
  ChevronLeft,
  ChevronRight,
  Plus,
  X,
  RotateCcw,
  ArrowUpDown,
  Power,
  MapPin,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { StatCard } from '../../components/ui/StatCard';
import { Button } from '../../components/ui/Button';
import { SearchInput } from '../../components/ui/SearchInput';
import { Modal } from '../../components/ui/Modal';
import { SchoolBrandingHeader } from '../../components/layout/SchoolBrandingHeader';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import {
  DirectoryViewToggle,
  DirectoryViewMode,
  DirectoryAvatar,
  DirectoryStatusBadge,
  AvatarTone,
} from '../../components/shared/DirectoryControls';
import { useSchoolData } from '../../context/SchoolDataContext';
import { Teacher, RoleType } from '../../types';
import { cn } from '../../lib/utils';

interface FacultyModuleViewProps {
  currentRole?: RoleType;
}

type FacultySortKey = 'name_asc' | 'name_desc' | 'id_asc' | 'dept_asc' | 'papers_desc';

const FACULTY_VIEW_STORAGE_KEY = 'al_miftah_faculty_view_mode';

export const FacultyModuleView: React.FC<FacultyModuleViewProps> = ({
  currentRole = 'school-admin',
}) => {
  const {
    teachers,
    students,
    activeSchool,
    addTeacher,
    updateTeacher,
    deleteTeacher,
    getAssignmentsForTeacher,
    classes,
    teachingAssignments,
    examinations,
    generatedPapers,
    attendanceRecords,
    addTeachingAssignment,
    removeTeachingAssignment,
    showToast,
  } = useSchoolData();

  // Persistent Grid / List View Mode
  const [viewMode, setViewMode] = useState<DirectoryViewMode>(() => {
    try {
      const saved = localStorage.getItem(FACULTY_VIEW_STORAGE_KEY);
      return saved === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(FACULTY_VIEW_STORAGE_KEY, viewMode);
    } catch {}
  }, [viewMode]);

  // Navigation / View states
  const [viewingTeacher, setViewingTeacher] = useState<Teacher | null>(null);
  const [profileTab, setProfileTab] = useState<'schedule' | 'classes' | 'tests' | 'attendance'>('schedule');
  const [isTeacherModalOpen, setIsTeacherModalOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);

  // Teaching Assignment Modal state
  const [isAssignmentModalOpen, setIsAssignmentModalOpen] = useState(false);
  const [assignmentTeacher, setAssignmentTeacher] = useState<Teacher | null>(null);
  const [selectedClassId, setSelectedClassId] = useState('');
  const [selectedSubjectName, setSelectedSubjectName] = useState('');
  const [weeklyPeriods, setWeeklyPeriods] = useState(5);

  // Delete Confirmation state
  const [teacherToDelete, setTeacherToDelete] = useState<Teacher | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Search, Filters, Sorting & Pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [quickStatusTab, setQuickStatusTab] = useState<'All' | 'Active' | 'Inactive'>('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [campusFilter, setCampusFilter] = useState('All');
  const [roleFilter, setRoleFilter] = useState('All');
  const [sortBy, setSortBy] = useState<FacultySortKey>('name_asc');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 15;

  // Teacher Form State
  const [formData, setFormData] = useState<Partial<Teacher>>({
    name: '',
    employeeId: '',
    email: '',
    phone: '',
    qualification: '',
    specialization: '',
    designation: '',
    roleTitle: 'Teacher',
    department: 'Sciences',
    campus: '',
    joiningDate: new Date().toISOString().split('T')[0],
    status: 'active',
    subjects: [],
    assignedClasses: [],
  });

  const [subjectInput, setSubjectInput] = useState('');

  const canManageFaculty = currentRole === 'school-admin';

  // Filter teachers belonging to this school
  const schoolTeachers = useMemo(
    () => teachers.filter((t) => t.schoolId === activeSchool.id),
    [teachers, activeSchool.id]
  );

  // Derive Role / Designation / Campus / Assigned Classes dynamically without mutating records
  const getFacultyRole = (teacher: Teacher): string => {
    if (teacher.roleTitle && teacher.roleTitle.trim()) return teacher.roleTitle;
    const isIncharge = classes.some(
      (c) => c.schoolId === activeSchool.id && c.classInchargeId === teacher.id
    );
    if (isIncharge) return 'Class Incharge';
    return 'Teacher';
  };

  const getFacultyDesignation = (teacher: Teacher): string => {
    if (teacher.designation && teacher.designation.trim()) return teacher.designation;
    if (teacher.specialization && teacher.specialization.trim()) return teacher.specialization;
    return teacher.qualification || 'Senior Faculty';
  };

  const getFacultyCampus = (teacher: Teacher): string => {
    if (teacher.campus && teacher.campus.trim()) return teacher.campus;
    return activeSchool.campusName || 'Main Campus';
  };

  const getFacultyAvatarTone = (roleTitle: string): AvatarTone => {
    const r = roleTitle.toLowerCase();
    if (r.includes('admin')) return 'indigo';
    if (r.includes('coordinator') || r.includes('head')) return 'purple';
    if (r.includes('incharge')) return 'teal';
    return 'green';
  };

  const getMergedClassesForTeacher = (teacher: Teacher): string[] => {
    const set = new Set<string>(teacher.assignedClasses || []);
    teachingAssignments
      .filter((a) => a.teacherId === teacher.id && a.status === 'active')
      .forEach((a) => set.add(`${a.className}-${a.section.replace('Section ', '')}`));
    classes
      .filter((c) => c.schoolId === activeSchool.id && c.classInchargeId === teacher.id)
      .forEach((c) => set.add(`${c.name}-${c.section.replace('Section ', '')}`));
    return Array.from(set);
  };

  const getMergedSubjectsForTeacher = (teacher: Teacher): string[] => {
    const set = new Set<string>(teacher.subjects || []);
    teachingAssignments
      .filter((a) => a.teacherId === teacher.id && a.status === 'active')
      .forEach((a) => set.add(a.subjectName));
    return Array.from(set);
  };

  const isTeacherInactive = (status: Teacher['status']) => status !== 'active';

  // Dynamic Filter Dropdown Options
  const departmentOptions = useMemo(() => {
    const set = new Set<string>(['Sciences', 'Mathematics', 'Computer Science', 'Humanities', 'Languages']);
    schoolTeachers.forEach((t) => {
      if (t.department) set.add(t.department);
    });
    return Array.from(set);
  }, [schoolTeachers]);

  const campusOptions = useMemo(() => {
    const set = new Set<string>([activeSchool.campusName || 'Main Campus']);
    schoolTeachers.forEach((t) => {
      if (t.campus) set.add(t.campus);
    });
    return Array.from(set);
  }, [schoolTeachers, activeSchool.campusName]);

  const roleOptions = useMemo(() => {
    const set = new Set<string>(['Teacher', 'Class Incharge', 'Coordinator', 'Administrator']);
    schoolTeachers.forEach((t) => set.add(getFacultyRole(t)));
    return Array.from(set);
  }, [schoolTeachers, classes, activeSchool.id]);

  // Filtering + Sorting
  const filteredTeachers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = schoolTeachers.filter((teacher) => {
      const roleLabel = getFacultyRole(teacher);
      const desigLabel = getFacultyDesignation(teacher);
      const campusLabel = getFacultyCampus(teacher);
      const mergedSubjects = getMergedSubjectsForTeacher(teacher);
      const mergedClasses = getMergedClassesForTeacher(teacher);

      const matchesSearch =
        q === '' ||
        teacher.name.toLowerCase().includes(q) ||
        teacher.employeeId.toLowerCase().includes(q) ||
        teacher.email.toLowerCase().includes(q) ||
        desigLabel.toLowerCase().includes(q) ||
        roleLabel.toLowerCase().includes(q) ||
        campusLabel.toLowerCase().includes(q) ||
        mergedSubjects.some((s) => s.toLowerCase().includes(q)) ||
        mergedClasses.some((c) => c.toLowerCase().includes(q));

      const matchesQuickTab =
        quickStatusTab === 'All' ||
        (quickStatusTab === 'Active' && teacher.status === 'active') ||
        (quickStatusTab === 'Inactive' && isTeacherInactive(teacher.status));

      const matchesStatus = statusFilter === 'All' || teacher.status === statusFilter;

      const matchesDept =
        departmentFilter === 'All' ||
        (teacher.department && teacher.department === departmentFilter);

      const matchesCampus =
        campusFilter === 'All' ||
        campusLabel.toLowerCase() === campusFilter.toLowerCase();

      const matchesRole =
        roleFilter === 'All' || roleLabel.toLowerCase() === roleFilter.toLowerCase();

      return (
        matchesSearch &&
        matchesQuickTab &&
        matchesStatus &&
        matchesDept &&
        matchesCampus &&
        matchesRole
      );
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'name_asc':
          return a.name.localeCompare(b.name);
        case 'name_desc':
          return b.name.localeCompare(a.name);
        case 'id_asc':
          return a.employeeId.localeCompare(b.employeeId);
        case 'dept_asc':
          return (a.department || '').localeCompare(b.department || '');
        case 'papers_desc':
          return (b.papersCreated || 0) - (a.papersCreated || 0);
        default:
          return 0;
      }
    });
  }, [
    schoolTeachers,
    searchQuery,
    quickStatusTab,
    statusFilter,
    departmentFilter,
    campusFilter,
    roleFilter,
    sortBy,
    classes,
    teachingAssignments,
    activeSchool.id,
    activeSchool.campusName,
  ]);

  const totalPages = Math.ceil(filteredTeachers.length / pageSize) || 1;
  const safePage = Math.min(currentPage, totalPages);
  const paginatedTeachers = filteredTeachers.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const hasActiveFilters =
    searchQuery !== '' ||
    quickStatusTab !== 'All' ||
    statusFilter !== 'All' ||
    departmentFilter !== 'All' ||
    campusFilter !== 'All' ||
    roleFilter !== 'All';

  const handleResetFilters = () => {
    setSearchQuery('');
    setQuickStatusTab('All');
    setStatusFilter('All');
    setDepartmentFilter('All');
    setCampusFilter('All');
    setRoleFilter('All');
    setCurrentPage(1);
  };

  // Modal Handlers
  const handleOpenAddModal = () => {
    setEditingTeacher(null);
    setFormData({
      name: '',
      employeeId: `EMP-${activeSchool.code.split('-')[0]}-${Math.floor(100 + Math.random() * 900)}`,
      email: '',
      phone: '+92 300 ',
      qualification: 'M.Sc. / M.Phil.',
      specialization: '',
      designation: 'Subject Specialist',
      roleTitle: 'Teacher',
      department: 'Sciences',
      campus: activeSchool.campusName || 'Main Campus',
      joiningDate: new Date().toISOString().split('T')[0],
      status: 'active',
      subjects: ['Physics', 'Mathematics'],
      assignedClasses: ['Grade 10-A'],
      papersCreated: 0,
    });
    setSubjectInput('');
    setIsTeacherModalOpen(true);
  };

  const handleOpenEditModal = (teacher: Teacher) => {
    setEditingTeacher(teacher);
    setFormData({
      ...teacher,
      designation: teacher.designation || teacher.qualification || '',
      roleTitle: getFacultyRole(teacher),
      campus: teacher.campus || activeSchool.campusName || 'Main Campus',
    });
    setSubjectInput('');
    setIsTeacherModalOpen(true);
  };

  const handleToggleTeacherStatus = (teacher: Teacher) => {
    const nextStatus = teacher.status === 'active' ? 'inactive' : 'active';
    updateTeacher(teacher.id, { status: nextStatus });
    if (viewingTeacher && viewingTeacher.id === teacher.id) {
      setViewingTeacher({ ...viewingTeacher, status: nextStatus });
    }
  };

  const handleSaveTeacher = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name?.trim()) {
      showToast({
        type: 'error',
        message: 'Teacher full name is required.',
      });
      return;
    }

    if (editingTeacher) {
      updateTeacher(editingTeacher.id, formData);
      if (viewingTeacher && viewingTeacher.id === editingTeacher.id) {
        setViewingTeacher({ ...editingTeacher, ...formData } as Teacher);
      }
    } else {
      addTeacher({
        ...formData,
        schoolId: activeSchool.id,
        name: formData.name || '',
        employeeId: formData.employeeId || `EMP-${Date.now()}`,
        email: formData.email || '',
        phone: formData.phone || '',
        subjects: formData.subjects || [],
        assignedClasses: formData.assignedClasses || [],
        status: (formData.status as any) || 'active',
        papersCreated: 0,
      } as Omit<Teacher, 'id'>);
    }

    setIsTeacherModalOpen(false);
    setEditingTeacher(null);
  };

  const handleConfirmDelete = () => {
    if (!teacherToDelete) return;
    setIsDeleting(true);
    setTimeout(() => {
      deleteTeacher(teacherToDelete.id);
      setIsDeleting(false);
      setTeacherToDelete(null);
      if (viewingTeacher && viewingTeacher.id === teacherToDelete.id) {
        setViewingTeacher(null);
      }
    }, 350);
  };

  const handleAddSubject = () => {
    if (subjectInput.trim() && !formData.subjects?.includes(subjectInput.trim())) {
      setFormData((prev) => ({
        ...prev,
        subjects: [...(prev.subjects || []), subjectInput.trim()],
      }));
      setSubjectInput('');
    }
  };

  const handleRemoveSubject = (sub: string) => {
    setFormData((prev) => ({
      ...prev,
      subjects: prev.subjects?.filter((s) => s !== sub) || [],
    }));
  };

  // Assign Teacher to Class/Subject Workflow
  const handleOpenAssignmentModal = (teacher: Teacher) => {
    const schoolClasses = classes.filter((c) => c.schoolId === activeSchool.id);
    setAssignmentTeacher(teacher);
    setSelectedClassId(schoolClasses[0]?.id || '');
    setSelectedSubjectName(teacher.subjects[0] || 'Mathematics');
    setWeeklyPeriods(5);
    setIsAssignmentModalOpen(true);
  };

  const handleSaveAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignmentTeacher || !selectedClassId) return;

    const targetClass = classes.find((c) => c.id === selectedClassId);
    if (!targetClass) return;

    addTeachingAssignment({
      schoolId: activeSchool.id,
      teacherId: assignmentTeacher.id,
      teacherName: assignmentTeacher.name,
      teacherPhone: assignmentTeacher.phone,
      subjectId: `sub-${selectedSubjectName.toLowerCase().replace(/\s+/g, '-')}`,
      subjectName: selectedSubjectName,
      classId: targetClass.id,
      className: targetClass.name,
      section: targetClass.section,
      academicSession: targetClass.academicSession,
      status: 'active',
      weeklyPeriods: Number(weeklyPeriods) || 5,
    });

    setIsAssignmentModalOpen(false);
    setAssignmentTeacher(null);
  };

  // Keep viewingTeacher synchronized with live context
  const liveViewingTeacher = viewingTeacher
    ? teachers.find((t) => t.id === viewingTeacher.id) || viewingTeacher
    : null;

  // Teacher Profile View (linked to live schedules, classes, tests/papers & attendance)
  if (liveViewingTeacher) {
    const assignments = getAssignmentsForTeacher(liveViewingTeacher.id);
    const inchargeOfClasses = classes.filter(
      (c) => c.schoolId === activeSchool.id && c.classInchargeId === liveViewingTeacher.id
    );
    const assignedClassIds = new Set<string>([
      ...inchargeOfClasses.map((c) => c.id),
      ...assignments.map((a) => a.classId),
    ]);
    const linkedClasses = classes.filter(
      (c) =>
        c.schoolId === activeSchool.id &&
        (assignedClassIds.has(c.id) || c.assignedTeacherIds?.includes(liveViewingTeacher.id))
    );

    const linkedExamSchedules = examinations
      .filter((ex) => ex.schoolId === activeSchool.id)
      .flatMap((ex) =>
        ex.schedules
          .filter((s) => s.teacherId === liveViewingTeacher.id)
          .map((s) => ({ ...s, examName: ex.name }))
      );

    const linkedPapers = generatedPapers.filter(
      (p) =>
        p.schoolId === activeSchool.id &&
        (linkedExamSchedules.some((s) => s.paperId === p.id) ||
          liveViewingTeacher.subjects.some((sub) =>
            sub.toLowerCase().includes(p.subjectName.toLowerCase())
          ))
    );

    const linkedAttendance = attendanceRecords.filter(
      (rec) =>
        rec.schoolId === activeSchool.id &&
        (rec.recordedBy?.toLowerCase() === liveViewingTeacher.name.toLowerCase() ||
          linkedClasses.some(
            (c) =>
              c.name.toLowerCase() === rec.class.toLowerCase() &&
              c.section.toLowerCase() === rec.section.toLowerCase()
          ))
    );

    const roleLabel = getFacultyRole(liveViewingTeacher);
    const desigLabel = getFacultyDesignation(liveViewingTeacher);
    const campusLabel = getFacultyCampus(liveViewingTeacher);

    return (
      <div className="space-y-4">
        {/* Top Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E2E8F0] dark:border-[#262C47]">
          <Button
            size="sm"
            variant="outline"
            icon={<ChevronLeft className="w-4 h-4" />}
            onClick={() => setViewingTeacher(null)}
          >
            Back to Faculty Directory
          </Button>

          {canManageFaculty && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                icon={<Power className="w-3.5 h-3.5" />}
                onClick={() => handleToggleTeacherStatus(liveViewingTeacher)}
              >
                {liveViewingTeacher.status === 'active' ? 'Deactivate' : 'Activate'}
              </Button>
              <Button
                size="sm"
                variant="outline"
                icon={<Layers className="w-3.5 h-3.5" />}
                onClick={() => handleOpenAssignmentModal(liveViewingTeacher)}
              >
                Assign Class / Subject
              </Button>
              <Button
                size="sm"
                icon={<Edit className="w-3.5 h-3.5" />}
                onClick={() => handleOpenEditModal(liveViewingTeacher)}
              >
                Edit Faculty Details
              </Button>
            </div>
          )}
        </div>

        {/* Teacher Hero Card */}
        <div className="bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] rounded-2xl p-4 sm:p-5 saas-card-shadow">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-4 min-w-0">
              <DirectoryAvatar
                name={liveViewingTeacher.name}
                photoUrl={liveViewingTeacher.avatarUrl}
                tone={getFacultyAvatarTone(roleLabel)}
                size="xl"
              />

              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-bold text-[#14182E] dark:text-[#F1F5F9] tracking-tight truncate">
                    {liveViewingTeacher.name}
                  </h1>
                  <DirectoryStatusBadge status={liveViewingTeacher.status} size="sm" />
                </div>

                <p className="text-xs text-[#4F46E5] dark:text-indigo-400 font-semibold mt-0.5">
                  {desigLabel} · {roleLabel}
                </p>

                <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#64748B] dark:text-[#94A3B8] mt-2">
                  <span className="font-mono tabular-nums">
                    Emp ID: <strong className="text-[#14182E] dark:text-[#F1F5F9]">{liveViewingTeacher.employeeId}</strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{campusLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="flex items-center gap-1 text-[#14182E] dark:text-[#F1F5F9] font-mono">
                    <Phone className="w-3 h-3 text-[#64748B]" />
                    {liveViewingTeacher.phone}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="flex items-center gap-1 text-[#14182E] dark:text-[#F1F5F9] break-all">
                    <Mail className="w-3 h-3 text-[#64748B] shrink-0" />
                    {liveViewingTeacher.email}
                  </span>
                </div>
              </div>
            </div>

            {/* Incharge / Metrics Summary */}
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="p-2.5 bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl text-center min-w-[90px]">
                <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-[#94A3B8] block">Classes</span>
                <span className="text-base font-bold text-[#14182E] dark:text-[#F1F5F9] font-mono tabular-nums">
                  {linkedClasses.length || liveViewingTeacher.assignedClasses.length}
                </span>
              </div>
              <div className="p-2.5 bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl text-center min-w-[90px]">
                <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-[#94A3B8] block">Papers</span>
                <span className="text-base font-bold text-[#4F46E5] dark:text-indigo-400 font-mono tabular-nums">
                  {liveViewingTeacher.papersCreated || linkedPapers.length}
                </span>
              </div>
              {inchargeOfClasses.length > 0 && (
                <div className="p-2.5 bg-indigo-50/80 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 rounded-xl">
                  <span className="text-[10px] uppercase font-bold text-[#4F46E5] dark:text-indigo-300 block">
                    Class Incharge
                  </span>
                  <p className="text-xs font-bold text-indigo-950 dark:text-indigo-200 mt-0.5">
                    {inchargeOfClasses.map((c) => `${c.name} (${c.section})`).join(', ')}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Profile Navigation Tabs */}
          <div className="flex items-center gap-1.5 pt-4 mt-4 border-t border-[#E2E8F0] dark:border-[#262C47] overflow-x-auto text-xs">
            {[
              { id: 'schedule', label: `Teaching Schedule (${assignments.length})` },
              { id: 'classes', label: `Assigned Classes (${linkedClasses.length})` },
              { id: 'tests', label: `Tests & Papers (${linkedExamSchedules.length + linkedPapers.length})` },
              { id: 'attendance', label: `Attendance Records (${linkedAttendance.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setProfileTab(tab.id as any)}
                className={cn(
                  'px-3 py-1.5 rounded-lg font-semibold whitespace-nowrap transition cursor-pointer',
                  profileTab === tab.id
                    ? 'bg-[#4F46E5] text-white shadow-xs'
                    : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-[#F1F5F9] hover:bg-[#F3F6FC] dark:hover:bg-[#1B2036]'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* TAB 1: Teaching Schedule & Background */}
        {profileTab === 'schedule' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2">
              <Card>
                <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <CardTitle className="text-sm">Academic Teaching Assignments Schedule</CardTitle>
                    <CardDescription>
                      Subjects and classes assigned to {liveViewingTeacher.name} for {activeSchool.academicSession || '2026–2027'}
                    </CardDescription>
                  </div>
                  {canManageFaculty && (
                    <Button
                      size="sm"
                      variant="outline"
                      icon={<Plus className="w-3.5 h-3.5" />}
                      onClick={() => handleOpenAssignmentModal(liveViewingTeacher)}
                    >
                      Add Assignment
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs text-left sp-data-table">
                      <thead className="font-semibold uppercase text-[10px] tracking-wider">
                        <tr>
                          <th className="p-3.5">Class & Section</th>
                          <th className="p-3.5">Subject Assigned</th>
                          <th className="p-3.5">Academic Session</th>
                          <th className="p-3.5 text-center">Weekly Periods</th>
                          <th className="p-3.5 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                        {assignments.length === 0 ? (
                          <tr>
                            <td colSpan={5} className="p-6 text-center text-[#64748B] dark:text-[#94A3B8]">
                              No class teaching assignments currently recorded.
                            </td>
                          </tr>
                        ) : (
                          assignments.map((asg) => (
                            <tr key={asg.id}>
                              <td className="p-3.5 font-bold text-[#14182E] dark:text-[#F1F5F9]">
                                {asg.className} ({asg.section})
                              </td>
                              <td className="p-3.5 font-semibold text-[#4F46E5] dark:text-indigo-400">
                                {asg.subjectName}
                              </td>
                              <td className="p-3.5 font-mono text-[#64748B] dark:text-[#94A3B8]">
                                {asg.academicSession}
                              </td>
                              <td className="p-3.5 text-center font-mono tabular-nums font-bold text-[#14182E] dark:text-[#F1F5F9]">
                                {asg.weeklyPeriods || 5} Periods / wk
                              </td>
                              <td className="p-3.5 text-right">
                                {canManageFaculty && (
                                  <button
                                    type="button"
                                    onClick={() => removeTeachingAssignment(asg.id)}
                                    className="text-rose-600 dark:text-rose-400 hover:underline p-1 rounded cursor-pointer text-[11px] font-semibold"
                                  >
                                    Remove
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            </div>

            <div>
              <Card>
                <CardHeader>
                  <CardTitle className="text-sm">Faculty Background</CardTitle>
                  <CardDescription>Academic & institutional profile</CardDescription>
                </CardHeader>
                <CardContent className="space-y-3 text-xs">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-[#94A3B8] block">
                      Designation & Role
                    </span>
                    <span className="font-semibold text-[#14182E] dark:text-[#F1F5F9] mt-0.5 block">
                      {desigLabel} · {roleLabel}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-[#EFF3FA] dark:border-[#222842]">
                    <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-[#94A3B8] block">
                      Highest Qualification
                    </span>
                    <span className="font-semibold text-[#14182E] dark:text-[#F1F5F9] mt-0.5 block">
                      {liveViewingTeacher.qualification || 'M.Sc. / B.Ed.'}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-[#EFF3FA] dark:border-[#222842]">
                    <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-[#94A3B8] block">
                      Department & Campus
                    </span>
                    <span className="font-semibold text-[#4F46E5] dark:text-indigo-400 mt-0.5 block">
                      {liveViewingTeacher.department || 'Sciences'} · {campusLabel}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-[#EFF3FA] dark:border-[#222842]">
                    <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-[#94A3B8] block">
                      Joining Date
                    </span>
                    <span className="font-mono text-[#14182E] dark:text-[#F1F5F9] mt-0.5 block">
                      {liveViewingTeacher.joiningDate || '2021-08-15'}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-[#EFF3FA] dark:border-[#222842]">
                    <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-[#94A3B8] block">
                      Assigned Subjects
                    </span>
                    <p className="font-medium text-[#14182E] dark:text-[#F1F5F9] mt-1 leading-relaxed">
                      {getMergedSubjectsForTeacher(liveViewingTeacher).join(' · ') || 'General'}
                    </p>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        )}

        {/* TAB 2: Assigned Classes & Enrolled Student Roster */}
        {profileTab === 'classes' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {linkedClasses.length === 0 ? (
              <Card className="col-span-full">
                <CardContent className="p-8 text-center text-xs text-[#64748B] dark:text-[#94A3B8]">
                  No configured classes currently linked to this faculty member.
                </CardContent>
              </Card>
            ) : (
              linkedClasses.map((cls) => {
                const classStudents = students.filter(
                  (s) =>
                    s.schoolId === activeSchool.id &&
                    s.class.toLowerCase() === cls.name.toLowerCase() &&
                    s.section.toLowerCase() === cls.section.toLowerCase()
                );
                const isClassIncharge = cls.classInchargeId === liveViewingTeacher.id;

                return (
                  <Card key={cls.id}>
                    <CardHeader className="pb-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-sm">
                          {cls.name} · {cls.section}
                        </CardTitle>
                        <span className="text-[10px] font-bold text-[#4F46E5] dark:text-indigo-400">
                          {isClassIncharge ? 'Class Incharge' : 'Subject Instructor'}
                        </span>
                      </div>
                      <CardDescription>{cls.roomNumber || 'Assigned Classroom'}</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[#64748B] dark:text-[#94A3B8]">Admitted Students</span>
                        <span className="font-mono font-bold tabular-nums">{classStudents.length}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[#64748B] dark:text-[#94A3B8]">Subjects Covered</span>
                        <span className="font-medium truncate max-w-[160px]">
                          {assignments
                            .filter((a) => a.classId === cls.id)
                            .map((a) => a.subjectName)
                            .join(', ') || cls.subjects.slice(0, 2).join(', ')}
                        </span>
                      </div>
                    </CardContent>
                  </Card>
                );
              })
            )}
          </div>
        )}

        {/* TAB 3: Tests & Generated Papers */}
        {profileTab === 'tests' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Examination Schedules & Question Papers</CardTitle>
              <CardDescription>
                Assessments, invigilation duties, and question papers linked to {liveViewingTeacher.name}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              {linkedExamSchedules.length === 0 && linkedPapers.length === 0 ? (
                <div className="p-6 text-center text-[#64748B] dark:text-[#94A3B8]">
                  No examination schedules or question papers currently mapped to this faculty member.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left sp-data-table">
                    <thead className="uppercase text-[10px] tracking-wider">
                      <tr>
                        <th className="p-3">Paper / Assessment</th>
                        <th className="p-3">Class & Subject</th>
                        <th className="p-3">Exam Date</th>
                        <th className="p-3 text-center">Marks</th>
                        <th className="p-3 text-center">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                      {linkedExamSchedules.map((sch) => (
                        <tr key={sch.id}>
                          <td className="p-3 font-semibold">{sch.examName}</td>
                          <td className="p-3">
                            {sch.className} ({sch.section}) · {sch.subjectName}
                          </td>
                          <td className="p-3 font-mono">{sch.date}</td>
                          <td className="p-3 text-center font-mono tabular-nums">{sch.totalMarks}</td>
                          <td className="p-3 text-center font-semibold text-[#4F46E5] dark:text-indigo-400">
                            {sch.paperStatus}
                          </td>
                        </tr>
                      ))}
                      {linkedPapers.map((paper) => (
                        <tr key={paper.id}>
                          <td className="p-3 font-semibold">{paper.paperTitle}</td>
                          <td className="p-3">
                            {paper.className} ({paper.section}) · {paper.subjectName}
                          </td>
                          <td className="p-3 font-mono">{paper.examDate}</td>
                          <td className="p-3 text-center font-mono tabular-nums">{paper.totalMarks}</td>
                          <td className="p-3 text-center font-semibold text-emerald-600 dark:text-emerald-400">
                            {paper.status}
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

        {/* TAB 4: Attendance Summary for Assigned Classes */}
        {profileTab === 'attendance' && (
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Assigned Class Attendance Register</CardTitle>
              <CardDescription>
                Live student attendance records across classes managed or taught by {liveViewingTeacher.name}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left sp-data-table">
                  <thead className="uppercase text-[10px] tracking-wider">
                    <tr>
                      <th className="p-3">Date</th>
                      <th className="p-3">Student</th>
                      <th className="p-3">Class & Section</th>
                      <th className="p-3">Status</th>
                      <th className="p-3">Recorded By</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0] dark:divide-[#262C47]">
                    {linkedAttendance.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="p-6 text-center text-[#64748B] dark:text-[#94A3B8]">
                          No attendance logs recorded yet for assigned classes.
                        </td>
                      </tr>
                    ) : (
                      linkedAttendance.map((rec) => (
                        <tr key={rec.id}>
                          <td className="p-3 font-mono">{rec.date}</td>
                          <td className="p-3 font-semibold">
                            {rec.studentName} <span className="text-[#64748B] font-mono">(#{rec.rollNo})</span>
                          </td>
                          <td className="p-3">
                            {rec.class} · {rec.section}
                          </td>
                          <td className="p-3 capitalize font-semibold">{rec.status}</td>
                          <td className="p-3 text-[#64748B] dark:text-[#94A3B8]">
                            {rec.recordedBy || 'Biometric Scanner'}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    );
  }

  const activeFacultyCount = schoolTeachers.filter((t) => t.status === 'active').length;
  const inactiveFacultyCount = schoolTeachers.filter((t) => isTeacherInactive(t.status)).length;

  return (
    <div className="space-y-4">
      {/* Dynamic School Branding Header */}
      <SchoolBrandingHeader
        school={activeSchool}
        accentTone="green"
        title="Teachers & Faculty Directory"
        subtitle="Teaching Staff Profiles, Subject Specializations & Class Assignments"
        action={
          canManageFaculty && (
            <Button
              size="sm"
              icon={<UserPlus className="w-3.5 h-3.5" />}
              onClick={handleOpenAddModal}
            >
              Add Faculty
            </Button>
          )
        }
      />

      {/* KPI Overview Strip */}
      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Total Faculty"
          value={schoolTeachers.length}
          subtext="Academic & teaching staff"
          icon={<Users className="w-4 h-4" />}
          tone="indigo"
        />
        <StatCard
          label="Active Teachers"
          value={activeFacultyCount}
          subtext="In active classroom rotation"
          icon={<GraduationCap className="w-4 h-4" />}
          tone="green"
        />
        <StatCard
          label="Class Incharges"
          value={classes.filter((c) => c.schoolId === activeSchool.id && c.classInchargeId).length}
          subtext="Designated section leaders"
          icon={<Award className="w-4 h-4" />}
          tone="purple"
        />
        <StatCard
          label="Class-Subject Links"
          value={classes.reduce((acc, c) => acc + (c.subjects?.length || 0), 0)}
          subtext="Teaching slots covered"
          icon={<BookOpen className="w-4 h-4" />}
          tone="orange"
        />
      </div>

      {/* Main Faculty Directory Card */}
      <Card accentTone="green">
        <CardHeader className="pb-4 space-y-3.5">
          {/* Top Row: Title + Quick Search + Grid/List Toggle */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="min-w-0">
              <CardTitle className="text-base text-[#14182E] dark:text-[#F1F5F9]">
                Faculty Profile Directory
              </CardTitle>
              <CardDescription>
                Click any faculty card or row to view assigned classes, teaching schedules, tests, and performance
              </CardDescription>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0">
              <div className="w-full sm:w-64 md:w-72 min-w-0">
                <SearchInput
                  placeholder="Search name, ID, subject, class..."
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

          {/* Filter Strip: Quick Status Tabs + Dropdown Filters + Count */}
          <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Employment status quick filter"
                className="inline-flex items-center p-1 rounded-xl bg-[#F3F6FC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
              >
                {[
                  { id: 'All', label: `All (${schoolTeachers.length})` },
                  { id: 'Active', label: `Active (${activeFacultyCount})` },
                  { id: 'Inactive', label: `Inactive (${inactiveFacultyCount})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setQuickStatusTab(tab.id as any);
                      setCurrentPage(1);
                    }}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0',
                      quickStatusTab === tab.id
                        ? 'bg-white dark:bg-[#272D4B] text-[#14182E] dark:text-[#F1F5F9] shadow-xs'
                        : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-[#F1F5F9]'
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] tabular-nums px-1">
                <strong className="text-[#14182E] dark:text-[#F1F5F9]">{filteredTeachers.length}</strong>{' '}
                {filteredTeachers.length === 1 ? 'matching profile' : 'matching profiles'}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <select
                aria-label="Filter by Department"
                value={departmentFilter}
                onChange={(e) => {
                  setDepartmentFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-9 px-2.5 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl text-xs font-medium focus:outline-none focus:border-[#4F46E5]"
              >
                <option value="All">All Departments</option>
                {departmentOptions.map((dept) => (
                  <option key={dept} value={dept}>
                    {dept}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by Role"
                value={roleFilter}
                onChange={(e) => {
                  setRoleFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="h-9 px-2.5 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl text-xs font-medium focus:outline-none focus:border-[#4F46E5]"
              >
                <option value="All">All Roles</option>
                {roleOptions.map((role) => (
                  <option key={role} value={role}>
                    {role}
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

              <div className="relative flex items-center">
                <ArrowUpDown className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 pointer-events-none" />
                <select
                  aria-label="Sort Faculty"
                  value={sortBy}
                  onChange={(e) => {
                    setSortBy(e.target.value as FacultySortKey);
                    setCurrentPage(1);
                  }}
                  className="w-full h-9 pl-7 pr-2.5 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl text-xs font-medium focus:outline-none focus:border-[#4F46E5]"
                >
                  <option value="name_asc">Name (A–Z)</option>
                  <option value="name_desc">Name (Z–A)</option>
                  <option value="id_asc">Employee ID</option>
                  <option value="dept_asc">Department</option>
                  <option value="papers_desc">Papers Created</option>
                </select>
              </div>
            </div>
          </div>

          {hasActiveFilters && (
            <div className="flex items-center justify-between pt-1 text-xs">
              <div className="flex items-center gap-2">
                <select
                  aria-label="Granular Employment Status"
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="h-7 px-2 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#475569] dark:text-[#CBD5E1] border border-[#E2E8F0] dark:border-[#262C47] rounded-lg text-[11px] font-medium"
                >
                  <option value="All">Status: Any</option>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="on_leave">On Leave</option>
                  <option value="resigned">Resigned</option>
                </select>
              </div>

              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4F46E5] dark:text-indigo-400 hover:underline cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Clear active filters</span>
              </button>
            </div>
          )}
        </CardHeader>

        <CardContent className={viewMode === 'grid' ? 'p-4' : 'p-0'}>
          {paginatedTeachers.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                <Users className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-sm mx-auto">
                <p className="font-bold text-sm text-[#14182E] dark:text-[#F1F5F9]">
                  No faculty profiles match the current criteria
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Adjust your search query, department, role, or status filters to see faculty members.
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
                {canManageFaculty && (
                  <Button
                    size="sm"
                    icon={<UserPlus className="w-3.5 h-3.5" />}
                    onClick={handleOpenAddModal}
                  >
                    Add Faculty
                  </Button>
                )}
              </div>
            </div>
          ) : viewMode === 'grid' ? (
            /* GRID VIEW — Faculty Profile Cards */
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 min-[1600px]:grid-cols-6 gap-3">
              {paginatedTeachers.map((teacher, idx) => {
                const roleLabel = getFacultyRole(teacher);
                const desigLabel = getFacultyDesignation(teacher);
                const campusLabel = getFacultyCampus(teacher);
                const subjectsList = getMergedSubjectsForTeacher(teacher);
                const classesList = getMergedClassesForTeacher(teacher);

                const topBarGradient = [
                  'from-emerald-500 via-green-400 to-teal-500',
                  'from-blue-500 via-sky-400 to-indigo-500',
                  'from-purple-500 via-fuchsia-400 to-violet-500',
                  'from-amber-400 via-orange-500 to-rose-400',
                  'from-cyan-400 via-sky-500 to-blue-500',
                  'from-pink-500 via-rose-400 to-fuchsia-500',
                ][idx % 6];

                return (
                  <article
                    key={teacher.id}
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
                      onClick={() => {
                        setProfileTab('schedule');
                        setViewingTeacher(teacher);
                      }}
                      className="text-left p-3.5 pt-4 flex-1 flex flex-col cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#4F46E5]"
                    >
                      {/* Top Row: Role label + Status badge */}
                      <div className="flex items-center justify-between gap-2 w-full mb-2.5">
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#4F46E5] dark:text-indigo-400 truncate">
                          <span className="truncate">{roleLabel}</span>
                          {teacher.isDemo && (
                            <span className="px-1 py-0.2 rounded bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300 text-[9px] font-bold shrink-0">
                              Demo
                            </span>
                          )}
                        </span>
                        <DirectoryStatusBadge status={teacher.status} />
                      </div>

                      {/* Centered Circular Avatar + Identity */}
                      <div className="flex flex-col items-center text-center mb-3">
                        <DirectoryAvatar
                          name={teacher.name}
                          photoUrl={teacher.avatarUrl}
                          tone={getFacultyAvatarTone(roleLabel)}
                          size="lg"
                          className="mb-2.5 group-hover:scale-105"
                        />
                        <h3 className="font-bold text-[13.5px] leading-snug text-[#14182E] dark:text-[#F1F5F9] group-hover:text-[#4F46E5] dark:group-hover:text-indigo-400 transition-colors line-clamp-1 w-full">
                          {teacher.name}
                        </h3>
                        <p className="text-[11px] font-mono tabular-nums text-[#64748B] dark:text-[#94A3B8] mt-0.5 truncate w-full">
                          {teacher.employeeId}
                        </p>
                        <p className="text-[11px] text-[#475569] dark:text-[#CBD5E1] line-clamp-1 mt-0.5 w-full">
                          {desigLabel}
                        </p>
                      </div>

                      {/* Structured Unboxed Metadata */}
                      <div className="mt-auto pt-2.5 border-t border-[#EFF3FA] dark:border-[#222842] space-y-1.5 text-[11px] w-full">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#64748B] dark:text-[#94A3B8] shrink-0">Subjects</span>
                          <span className="font-semibold text-[#14182E] dark:text-[#F1F5F9] truncate text-right">
                            {subjectsList.join(', ') || 'General'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#64748B] dark:text-[#94A3B8] shrink-0">Classes</span>
                          <span className="font-medium text-[#4F46E5] dark:text-indigo-400 truncate text-right">
                            {classesList.join(', ') || 'Unassigned'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#64748B] dark:text-[#94A3B8] shrink-0">Campus</span>
                          <span className="font-medium text-[#475569] dark:text-[#CBD5E1] truncate flex items-center gap-1">
                            <MapPin className="w-2.5 h-2.5 shrink-0 text-[#94A3B8]" />
                            {campusLabel}
                          </span>
                        </div>
                      </div>
                    </button>

                    {/* Compact Footer Actions */}
                    <div className="px-3 py-2 bg-[#F8FAFC] dark:bg-[#1B2036]/75 border-t border-[#EFF3FA] dark:border-[#222842] flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setProfileTab('schedule');
                          setViewingTeacher(teacher);
                        }}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4F46E5] dark:text-indigo-400 hover:underline cursor-pointer py-0.5 whitespace-nowrap shrink-0"
                      >
                        <Eye className="w-3 h-3 shrink-0" />
                        <span>View</span>
                      </button>

                      {canManageFaculty && (
                        <div className="flex items-center gap-0.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => handleOpenAssignmentModal(teacher)}
                            className="p-1 text-[#64748B] dark:text-[#94A3B8] hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 rounded-lg transition cursor-pointer"
                            title="Assign to Class & Subject"
                            aria-label={`Assign classes to ${teacher.name}`}
                          >
                            <Layers className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEditModal(teacher)}
                            className="p-1 text-[#64748B] dark:text-[#94A3B8] hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/15 rounded-lg transition cursor-pointer"
                            title="Edit Faculty Information"
                            aria-label={`Edit ${teacher.name}`}
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleTeacherStatus(teacher)}
                            className="p-1 text-[#64748B] dark:text-[#94A3B8] hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 rounded-lg transition cursor-pointer"
                            title={teacher.status === 'active' ? 'Deactivate Faculty' : 'Activate Faculty'}
                            aria-label={
                              teacher.status === 'active'
                                ? `Deactivate ${teacher.name}`
                                : `Activate ${teacher.name}`
                            }
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setTeacherToDelete(teacher)}
                            className="p-1 text-[#64748B] dark:text-[#94A3B8] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-lg transition cursor-pointer"
                            title="Delete Faculty Member"
                            aria-label={`Delete ${teacher.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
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
                    <th className="px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSortBy(sortBy === 'name_asc' ? 'name_desc' : 'name_asc')}
                        className="inline-flex items-center gap-1 hover:text-[#14182E] dark:hover:text-white cursor-pointer"
                      >
                        <span>Faculty Member</span>
                        <ArrowUpDown className="w-3 h-3 opacity-60" />
                      </button>
                    </th>
                    <th className="px-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSortBy('id_asc')}
                        className="inline-flex items-center gap-1 hover:text-[#14182E] dark:hover:text-white cursor-pointer"
                      >
                        <span>Emp ID</span>
                        <ArrowUpDown className="w-3 h-3 opacity-60" />
                      </button>
                    </th>
                    <th className="px-3 whitespace-nowrap">Designation & Role</th>
                    <th className="px-3 whitespace-nowrap">Subjects</th>
                    <th className="px-3 whitespace-nowrap">Classes</th>
                    <th className="px-3 whitespace-nowrap">Campus</th>
                    <th className="px-3 text-center whitespace-nowrap">Status</th>
                    <th className="px-3 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedTeachers.map((teacher) => {
                    const roleLabel = getFacultyRole(teacher);
                    const desigLabel = getFacultyDesignation(teacher);
                    const campusLabel = getFacultyCampus(teacher);
                    const subjectsList = getMergedSubjectsForTeacher(teacher);
                    const classesList = getMergedClassesForTeacher(teacher);

                    return (
                      <tr
                        key={teacher.id}
                        onClick={() => {
                          setProfileTab('schedule');
                          setViewingTeacher(teacher);
                        }}
                        className="group cursor-pointer"
                      >
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2.5">
                            <DirectoryAvatar
                              name={teacher.name}
                              photoUrl={teacher.avatarUrl}
                              tone={getFacultyAvatarTone(roleLabel)}
                              size="md"
                            />
                            <div className="min-w-0">
                              <span className="font-bold text-[#14182E] dark:text-[#F1F5F9] inline-flex items-center gap-1.5 hover:text-[#4F46E5] dark:hover:text-indigo-400 max-w-[175px]">
                                <span className="truncate">{teacher.name}</span>
                                {teacher.isDemo && (
                                  <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-600 dark:bg-indigo-500/15 dark:text-indigo-300 text-[9.5px] font-semibold shrink-0">
                                    Demo
                                  </span>
                                )}
                              </span>
                              <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] block truncate max-w-[155px]">
                                {teacher.email}
                              </span>
                            </div>
                          </div>
                        </td>

                        <td className="px-2.5 py-3 font-mono tabular-nums font-semibold text-[#4F46E5] dark:text-indigo-400 whitespace-nowrap">
                          {teacher.employeeId}
                        </td>

                        <td className="px-2.5 py-3">
                          <span className="font-semibold text-[#14182E] dark:text-[#F1F5F9] block truncate max-w-[135px]">
                            {desigLabel}
                          </span>
                          <span className="text-[11px] text-[#64748B] dark:text-[#94A3B8] block truncate max-w-[135px]">
                            {roleLabel}
                          </span>
                        </td>

                        <td className="px-2.5 py-3 text-[#475569] dark:text-[#CBD5E1] max-w-[125px] truncate">
                          {subjectsList.join(', ') || 'General'}
                        </td>

                        <td className="px-2.5 py-3 font-medium text-[#14182E] dark:text-[#F1F5F9] max-w-[125px] truncate">
                          {classesList.join(', ') || 'Unassigned'}
                        </td>

                        <td className="px-2.5 py-3 text-[#475569] dark:text-[#CBD5E1] max-w-[115px] truncate">
                          {campusLabel}
                        </td>

                        <td className="px-2.5 py-3 text-center whitespace-nowrap">
                          <DirectoryStatusBadge status={teacher.status} />
                        </td>

                        <td className="px-2.5 py-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                setProfileTab('schedule');
                                setViewingTeacher(teacher);
                              }}
                              className="p-1.5 text-[#64748B] dark:text-[#94A3B8] hover:text-[#4F46E5] dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 rounded-lg transition cursor-pointer"
                              title="View Faculty Profile & Assignments"
                              aria-label={`View ${teacher.name}`}
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            {canManageFaculty && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleOpenAssignmentModal(teacher)}
                                  className="p-1.5 text-[#64748B] dark:text-[#94A3B8] hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 rounded-lg transition cursor-pointer"
                                  title="Assign to Class & Subject"
                                  aria-label={`Assign classes to ${teacher.name}`}
                                >
                                  <Layers className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditModal(teacher)}
                                  className="p-1.5 text-[#64748B] dark:text-[#94A3B8] hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/15 rounded-lg transition cursor-pointer"
                                  title="Edit Faculty Information"
                                  aria-label={`Edit ${teacher.name}`}
                                >
                                  <Edit className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleTeacherStatus(teacher)}
                                  className="p-1.5 text-[#64748B] dark:text-[#94A3B8] hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 rounded-lg transition cursor-pointer"
                                  title={teacher.status === 'active' ? 'Deactivate Faculty' : 'Activate Faculty'}
                                  aria-label={
                                    teacher.status === 'active'
                                      ? `Deactivate ${teacher.name}`
                                      : `Activate ${teacher.name}`
                                  }
                                >
                                  <Power className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setTeacherToDelete(teacher)}
                                  className="p-1.5 text-[#64748B] dark:text-[#94A3B8] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-lg transition cursor-pointer"
                                  title="Delete Faculty Member"
                                  aria-label={`Delete ${teacher.name}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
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
                {filteredTeachers.length > 0 ? (safePage - 1) * pageSize + 1 : 0}
              </strong>{' '}
              to{' '}
              <strong className="text-[#14182E] dark:text-[#F1F5F9]">
                {Math.min(safePage * pageSize, filteredTeachers.length)}
              </strong>{' '}
              of <strong className="text-[#14182E] dark:text-[#F1F5F9]">{filteredTeachers.length}</strong> faculty members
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

      {/* Add / Edit Teacher Modal */}
      <Modal
        isOpen={isTeacherModalOpen}
        onClose={() => setIsTeacherModalOpen(false)}
        title={editingTeacher ? 'Edit Faculty Details' : 'Add New Faculty Member'}
        description={`Manage instructor academic qualifications, role, campus, and active employment in ${activeSchool.name}`}
        maxWidth="lg"
      >
        <form onSubmit={handleSaveTeacher} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#14182E] dark:text-[#F1F5F9] mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={formData.name || ''}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Prof. Muhammad Kamran"
                className="w-full p-2 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="block font-bold text-[#14182E] dark:text-[#F1F5F9] mb-1">Employee ID *</label>
              <input
                type="text"
                required
                value={formData.employeeId || ''}
                onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
                className="w-full p-2 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-lg text-xs font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#14182E] dark:text-[#F1F5F9] mb-1">Official Email *</label>
              <input
                type="email"
                required
                value={formData.email || ''}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                placeholder="name@school.edu.pk"
                className="w-full p-2 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="block font-bold text-[#14182E] dark:text-[#F1F5F9] mb-1">Phone / Mobile *</label>
              <input
                type="text"
                required
                value={formData.phone || ''}
                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                placeholder="+92 300 1234567"
                className="w-full p-2 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-lg text-xs font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-[#14182E] dark:text-[#F1F5F9] mb-1">Designation</label>
              <input
                type="text"
                value={formData.designation || ''}
                onChange={(e) => setFormData({ ...formData, designation: e.target.value })}
                placeholder="e.g. Senior Physics Lecturer"
                className="w-full p-2 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="block font-bold text-[#14182E] dark:text-[#F1F5F9] mb-1">Role</label>
              <select
                value={formData.roleTitle || 'Teacher'}
                onChange={(e) => setFormData({ ...formData, roleTitle: e.target.value })}
                className="w-full p-2 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-lg text-xs"
              >
                <option value="Teacher">Teacher</option>
                <option value="Class Incharge">Class Incharge</option>
                <option value="Coordinator">Coordinator</option>
                <option value="Administrator">Administrator</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-[#14182E] dark:text-[#F1F5F9] mb-1">Campus</label>
              <input
                type="text"
                value={formData.campus || activeSchool.campusName}
                onChange={(e) => setFormData({ ...formData, campus: e.target.value })}
                placeholder="Main Campus / Boys / Girls"
                className="w-full p-2 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-lg text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#14182E] dark:text-[#F1F5F9] mb-1">Department</label>
              <select
                value={formData.department || 'Sciences'}
                onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                className="w-full p-2 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-lg text-xs"
              >
                <option value="Sciences">Sciences</option>
                <option value="Mathematics">Mathematics</option>
                <option value="Computer Science">Computer Science</option>
                <option value="Humanities">Humanities</option>
                <option value="Languages">Languages</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-[#14182E] dark:text-[#F1F5F9] mb-1">Employment Status</label>
              <select
                value={formData.status || 'active'}
                onChange={(e) => setFormData({ ...formData, status: e.target.value as any })}
                className="w-full p-2 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-lg text-xs"
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="on_leave">On Leave</option>
                <option value="resigned">Resigned</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#14182E] dark:text-[#F1F5F9] mb-1">Qualification</label>
              <input
                type="text"
                value={formData.qualification || ''}
                onChange={(e) => setFormData({ ...formData, qualification: e.target.value })}
                placeholder="e.g. M.Sc. Physics (QAU)"
                className="w-full p-2 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-lg text-xs"
              />
            </div>
            <div>
              <label className="block font-bold text-[#14182E] dark:text-[#F1F5F9] mb-1">Specialization</label>
              <input
                type="text"
                value={formData.specialization || ''}
                onChange={(e) => setFormData({ ...formData, specialization: e.target.value })}
                placeholder="e.g. Electrodynamics, Calculus"
                className="w-full p-2 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-lg text-xs"
              />
            </div>
          </div>

          {/* Subjects Tag Input */}
          <div>
            <label className="block font-bold text-[#14182E] dark:text-[#F1F5F9] mb-1">Teaching Subjects</label>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                value={subjectInput}
                onChange={(e) => setSubjectInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubject();
                  }
                }}
                placeholder="Type subject (e.g. Physics) and click Add"
                className="flex-1 p-2 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-lg text-xs"
              />
              <Button type="button" size="sm" variant="outline" onClick={handleAddSubject}>
                Add Subject
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5 min-h-[30px] p-2 bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] rounded-lg">
              {formData.subjects && formData.subjects.length > 0 ? (
                formData.subjects.map((sub) => (
                  <span
                    key={sub}
                    className="inline-flex items-center gap-1 bg-white dark:bg-[#141729] border border-[#E2E8F0] dark:border-[#262C47] px-2 py-0.5 rounded text-xs text-[#14182E] dark:text-[#F1F5F9]"
                  >
                    <span>{sub}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveSubject(sub)}
                      className="text-[#94A3B8] hover:text-rose-600 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))
              ) : (
                <span className="text-[#94A3B8] text-[11px]">No subjects added yet.</span>
              )}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-[#E2E8F0] dark:border-[#262C47]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsTeacherModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm">
              {editingTeacher ? 'Update Faculty Record' : 'Save Faculty Record'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Teaching Assignment Modal */}
      <Modal
        isOpen={isAssignmentModalOpen}
        onClose={() => setIsAssignmentModalOpen(false)}
        title={`Assign Teaching Duty: ${assignmentTeacher?.name}`}
        description="Allocate this faculty member to teach a specific subject in a class section"
        maxWidth="md"
      >
        <form onSubmit={handleSaveAssignment} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-[#14182E] dark:text-[#F1F5F9] mb-1">Select Target Class *</label>
            <select
              value={selectedClassId}
              onChange={(e) => {
                setSelectedClassId(e.target.value);
                const selectedCls = classes.find((c) => c.id === e.target.value);
                if (selectedCls && selectedCls.subjects && selectedCls.subjects.length > 0) {
                  setSelectedSubjectName(selectedCls.subjects[0]);
                }
              }}
              required
              className="w-full p-2 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-lg text-xs"
            >
              {classes
                .filter((c) => c.schoolId === activeSchool.id)
                .map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name} ({cls.section}) - Session {cls.academicSession}
                  </option>
                ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-[#14182E] dark:text-[#F1F5F9] mb-1">Subject to Teach *</label>
            <select
              value={selectedSubjectName}
              onChange={(e) => setSelectedSubjectName(e.target.value)}
              required
              className="w-full p-2 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-lg text-xs"
            >
              {classes.find((c) => c.id === selectedClassId)?.subjects?.map((sub) => (
                <option key={sub} value={sub}>
                  {sub}
                </option>
              )) ||
                assignmentTeacher?.subjects.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
            </select>
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-1">
              Supports flexible assignment: a teacher can teach multiple subjects in the same class, or teach across multiple classes.
            </p>
          </div>

          <div>
            <label className="block font-bold text-[#14182E] dark:text-[#F1F5F9] mb-1">Weekly Periods / Load</label>
            <input
              type="number"
              min="1"
              max="20"
              value={weeklyPeriods}
              onChange={(e) => setWeeklyPeriods(Number(e.target.value))}
              className="w-full p-2 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-lg text-xs font-mono"
            />
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-[#E2E8F0] dark:border-[#262C47]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsAssignmentModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm">
              Save Teaching Assignment
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!teacherToDelete}
        onClose={() => setTeacherToDelete(null)}
        onConfirm={handleConfirmDelete}
        isLoading={isDeleting}
        title="Delete Faculty Member"
        message={`Are you sure you want to remove ${teacherToDelete?.name} (${teacherToDelete?.employeeId})? This action will remove this instructor from all teaching schedules and revoke their designated Class Incharge status across associated classes. This action cannot be undone.`}
        confirmText="Yes, Delete Faculty Member"
        cancelText="Keep Faculty Member"
        type="danger"
      />
    </div>
  );
};
