import React, { useState, useMemo, useEffect } from 'react';
import {
  Layers,
  Plus,
  Eye,
  Edit,
  Trash2,
  Users,
  UserCheck,
  Phone,
  MessageCircle,
  ExternalLink,
  ChevronLeft,
  X,
  ArrowUpDown,
  RotateCcw,
  BookOpen,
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
} from '../../components/shared/DirectoryControls';
import { useSchoolData } from '../../context/SchoolDataContext';
import { SchoolClass, Teacher, RoleType } from '../../types';
import { cn } from '../../lib/utils';

type ClassSortKey = 'name_asc' | 'name_desc' | 'enrolled_desc' | 'capacity_desc' | 'subjects_desc';
type ClassQuickFilter = 'all' | 'incharge' | 'whatsapp';

const VIEW_STORAGE_KEY = 'al_miftah_classes_view_mode';

function getClassBadgeCode(cls: SchoolClass): string {
  const numMatch = cls.gradeLevel.match(/\d+/) || cls.name.match(/\d+/);
  const secClean = cls.section.replace(/^section\s+/i, '').trim();
  const secChar = secClean.charAt(0).toUpperCase() || '';
  if (numMatch) {
    return `${numMatch[0]}${secChar}`;
  }
  const words = cls.name.trim().split(/\s+/);
  const initials = words.slice(0, 2).map((w) => w.charAt(0).toUpperCase()).join('');
  return `${initials}${secChar}`.slice(0, 3) || 'CL';
}

const CLASS_BADGE_TONES = [
  'bg-indigo-100/90 text-indigo-700 ring-indigo-200/80 dark:bg-indigo-500/20 dark:text-indigo-300 dark:ring-indigo-500/30',
  'bg-blue-100/90 text-blue-700 ring-blue-200/80 dark:bg-blue-500/20 dark:text-blue-300 dark:ring-blue-500/30',
  'bg-purple-100/90 text-purple-700 ring-purple-200/80 dark:bg-purple-500/20 dark:text-purple-300 dark:ring-purple-500/30',
  'bg-teal-100/90 text-teal-700 ring-teal-200/80 dark:bg-teal-500/20 dark:text-teal-300 dark:ring-teal-500/30',
  'bg-emerald-100/90 text-emerald-700 ring-emerald-200/80 dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-emerald-500/30',
];

interface ClassesModuleViewProps {
  currentRole?: RoleType;
}

export const ClassesModuleView: React.FC<ClassesModuleViewProps> = ({
  currentRole = 'school-admin',
}) => {
  const {
    classes,
    teachers,
    students,
    teachingAssignments,
    activeSchool,
    addClass,
    updateClass,
    deleteClass,
    addTeachingAssignment,
    removeTeachingAssignment,
    getAssignmentsForClass,
    getStudentsForClass,
  } = useSchoolData();

  // Persistent Grid / List View Mode
  const [viewMode, setViewMode] = useState<DirectoryViewMode>(() => {
    try {
      const saved = localStorage.getItem(VIEW_STORAGE_KEY);
      return saved === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(VIEW_STORAGE_KEY, viewMode);
    } catch {}
  }, [viewMode]);

  // Navigation / View states
  const [viewingClass, setViewingClass] = useState<SchoolClass | null>(null);
  const [isClassModalOpen, setIsClassModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<SchoolClass | null>(null);

  // Teaching Assignment Modal inside Class Details
  const [isAssignmentModalOpen, setIsAssignmentModalOpen] = useState(false);
  const [assignmentSubject, setAssignmentSubject] = useState('');
  const [assignmentTeacherId, setAssignmentTeacherId] = useState('');
  const [assignmentPeriods, setAssignmentPeriods] = useState(5);

  // Delete Confirmation state
  const [classToDelete, setClassToDelete] = useState<SchoolClass | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Search, Filter & Sort
  const [searchQuery, setSearchQuery] = useState('');
  const [gradeFilter, setGradeFilter] = useState('All');
  const [quickFilter, setQuickFilter] = useState<ClassQuickFilter>('all');
  const [sortBy, setSortBy] = useState<ClassSortKey>('name_asc');

  // Form State for Create/Edit Class
  const [formData, setFormData] = useState<Partial<SchoolClass>>({
    name: 'Grade 10',
    gradeLevel: '10th',
    section: 'Section A',
    academicSession: '2026–2027',
    classInchargeId: '',
    classInchargeName: '',
    classInchargePhone: '',
    subjects: ['English', 'Urdu', 'Mathematics', 'Physics', 'Chemistry', 'Biology', 'Computer Science'],
    whatsappGroupLink: '',
    description: '',
    roomNumber: 'Room 201',
    studentCount: 0,
    capacity: 40,
  });

  const [subjectTagInput, setSubjectTagInput] = useState('');
  const [whatsappLinkError, setWhatsappLinkError] = useState<string | null>(null);

  // Filter classes & teachers belonging to current school
  const schoolClasses = useMemo(
    () => classes.filter((c) => c.schoolId === activeSchool.id),
    [classes, activeSchool.id]
  );
  const schoolTeachers = useMemo(
    () => teachers.filter((t) => t.schoolId === activeSchool.id),
    [teachers, activeSchool.id]
  );

  const getClassEnrolledCount = (cls: SchoolClass) =>
    cls.studentCount || getStudentsForClass(cls.name, cls.section).length;

  const gradeOptions = useMemo(() => {
    const set = new Set<string>(['7th', '8th', '9th', '10th', '11th', '12th']);
    schoolClasses.forEach((c) => {
      if (c.gradeLevel) set.add(c.gradeLevel);
    });
    return Array.from(set).sort((a, b) => {
      const na = parseInt(a, 10) || 999;
      const nb = parseInt(b, 10) || 999;
      return na !== nb ? na - nb : a.localeCompare(b);
    });
  }, [schoolClasses]);

  const filteredClasses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = schoolClasses.filter((cls) => {
      const matchesSearch =
        q === '' ||
        cls.name.toLowerCase().includes(q) ||
        cls.section.toLowerCase().includes(q) ||
        cls.gradeLevel.toLowerCase().includes(q) ||
        (cls.roomNumber || '').toLowerCase().includes(q) ||
        cls.classInchargeName.toLowerCase().includes(q) ||
        cls.subjects.some((s) => s.toLowerCase().includes(q));

      const matchesGrade =
        gradeFilter === 'All' ||
        cls.gradeLevel === gradeFilter ||
        cls.name.includes(gradeFilter);

      const matchesQuick =
        quickFilter === 'all' ||
        (quickFilter === 'incharge' && Boolean(cls.classInchargeId)) ||
        (quickFilter === 'whatsapp' && Boolean(cls.whatsappGroupLink));

      return matchesSearch && matchesGrade && matchesQuick;
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'name_asc':
          return `${a.name} ${a.section}`.localeCompare(`${b.name} ${b.section}`);
        case 'name_desc':
          return `${b.name} ${b.section}`.localeCompare(`${a.name} ${a.section}`);
        case 'enrolled_desc':
          return getClassEnrolledCount(b) - getClassEnrolledCount(a);
        case 'capacity_desc':
          return (b.capacity || 40) - (a.capacity || 40);
        case 'subjects_desc':
          return b.subjects.length - a.subjects.length;
        default:
          return 0;
      }
    });
  }, [schoolClasses, searchQuery, gradeFilter, quickFilter, sortBy, students]);

  const hasActiveFilters = searchQuery !== '' || gradeFilter !== 'All' || quickFilter !== 'all';

  const handleResetFilters = () => {
    setSearchQuery('');
    setGradeFilter('All');
    setQuickFilter('all');
  };

  const validateWhatsappUrl = (url: string) => {
    if (!url || url.trim() === '') return true;
    const isWhatsapp = url.includes('chat.whatsapp.com') || url.includes('wa.me');
    if (!isWhatsapp) {
      setWhatsappLinkError('URL must be a valid WhatsApp invite link (e.g. https://chat.whatsapp.com/...)');
      return false;
    }
    setWhatsappLinkError(null);
    return true;
  };

  const handleOpenAddClassModal = () => {
    setEditingClass(null);
    setFormData({
      name: 'Grade 10',
      gradeLevel: '10th',
      section: 'Section C',
      academicSession: activeSchool.academicSession || '2026–2027',
      classInchargeId: schoolTeachers[0]?.id || '',
      classInchargeName: schoolTeachers[0]?.name || '',
      classInchargePhone: schoolTeachers[0]?.phone || '',
      subjects: ['English', 'Urdu', 'Mathematics', 'Physics', 'Chemistry', 'Computer Science'],
      whatsappGroupLink: 'https://chat.whatsapp.com/BMS-Class-Invite',
      description: 'Standard Secondary School Certificate Academic Section',
      roomNumber: `Room ${Math.floor(100 + Math.random() * 200)}`,
      studentCount: 0,
      capacity: 40,
    });
    setSubjectTagInput('');
    setWhatsappLinkError(null);
    setIsClassModalOpen(true);
  };

  const handleOpenEditClassModal = (cls: SchoolClass) => {
    setEditingClass(cls);
    setFormData({ ...cls });
    setSubjectTagInput('');
    setWhatsappLinkError(null);
    setIsClassModalOpen(true);
  };

  const handleSaveClass = (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.whatsappGroupLink && !validateWhatsappUrl(formData.whatsappGroupLink)) {
      return;
    }

    const inchargeTeacher = schoolTeachers.find((t) => t.id === formData.classInchargeId);

    if (editingClass) {
      updateClass(editingClass.id, {
        ...formData,
        classInchargeName: inchargeTeacher?.name || 'Class Incharge not assigned',
        classInchargePhone: inchargeTeacher?.phone || 'Not available',
      });
      if (viewingClass && viewingClass.id === editingClass.id) {
        setViewingClass({
          ...editingClass,
          ...formData,
          classInchargeName: inchargeTeacher?.name || 'Class Incharge not assigned',
          classInchargePhone: inchargeTeacher?.phone || 'Not available',
        } as SchoolClass);
      }
    } else {
      addClass({
        schoolId: activeSchool.id,
        name: formData.name || 'New Class',
        gradeLevel: formData.gradeLevel || '10th',
        section: formData.section || 'Section A',
        academicSession: formData.academicSession || activeSchool.academicSession || '2026–2027',
        classInchargeId: formData.classInchargeId || '',
        classInchargeName: inchargeTeacher?.name || 'Class Incharge not assigned',
        classInchargePhone: inchargeTeacher?.phone || 'Not available',
        subjects: formData.subjects || ['General'],
        whatsappGroupLink: formData.whatsappGroupLink || '',
        description: formData.description || '',
        roomNumber: formData.roomNumber || '',
        studentCount: formData.studentCount || 0,
        capacity: formData.capacity || 40,
      });
    }

    setIsClassModalOpen(false);
    setEditingClass(null);
  };

  const handleConfirmDelete = () => {
    if (!classToDelete) return;
    setIsDeleting(true);
    setTimeout(() => {
      deleteClass(classToDelete.id);
      setIsDeleting(false);
      setClassToDelete(null);
      if (viewingClass && viewingClass.id === classToDelete.id) {
        setViewingClass(null);
      }
    }, 400);
  };

  const handleAddSubjectTag = () => {
    if (subjectTagInput.trim() && !formData.subjects?.includes(subjectTagInput.trim())) {
      setFormData((prev) => ({
        ...prev,
        subjects: [...(prev.subjects || []), subjectTagInput.trim()],
      }));
      setSubjectTagInput('');
    }
  };

  const handleRemoveSubjectTag = (sub: string) => {
    setFormData((prev) => ({
      ...prev,
      subjects: prev.subjects?.filter((s) => s !== sub) || [],
    }));
  };

  // Add Assignment for a Subject in this Class
  const handleOpenAddAssignment = (subjectName: string) => {
    setAssignmentSubject(subjectName);
    setAssignmentTeacherId(schoolTeachers[0]?.id || '');
    setAssignmentPeriods(5);
    setIsAssignmentModalOpen(true);
  };

  const handleSaveClassSubjectAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewingClass || !assignmentTeacherId || !assignmentSubject) return;

    const teacher = schoolTeachers.find((t) => t.id === assignmentTeacherId);
    if (!teacher) return;

    addTeachingAssignment({
      schoolId: activeSchool.id,
      teacherId: teacher.id,
      teacherName: teacher.name,
      teacherPhone: teacher.phone,
      subjectId: `sub-${assignmentSubject.toLowerCase().replace(/\s+/g, '-')}`,
      subjectName: assignmentSubject,
      classId: viewingClass.id,
      className: viewingClass.name,
      section: viewingClass.section,
      academicSession: viewingClass.academicSession,
      status: 'active',
      weeklyPeriods: Number(assignmentPeriods) || 5,
    });

    setIsAssignmentModalOpen(false);
  };

  // --- VIEW CLASS DETAILS ---
  if (viewingClass) {
    const classAssignments = getAssignmentsForClass(viewingClass.id);
    const classStudents = getStudentsForClass(viewingClass.name, viewingClass.section);
    const assignedTeachersList = Array.from(
      new Set(classAssignments.map((a) => a.teacherId))
    ).map((tId) => schoolTeachers.find((t) => t.id === tId)).filter(Boolean) as Teacher[];

    return (
      <div className="space-y-4">
        {/* Top Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#E5E7EB] dark:border-[#2D2A45]">
          <Button
            size="sm"
            variant="outline"
            icon={<ChevronLeft className="w-4 h-4" />}
            onClick={() => setViewingClass(null)}
          >
            Back to Classes Directory
          </Button>

          {currentRole === 'school-admin' && (
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                icon={<Edit className="w-3.5 h-3.5" />}
                onClick={() => handleOpenEditClassModal(viewingClass)}
              >
                Edit Class & Assignments
              </Button>
            </div>
          )}
        </div>

        {/* Hero Card for Class */}
        <div className="bg-white dark:bg-[#181627] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl p-4 shadow-2xs">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-4">
              <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-[#4F46E5] to-[#6366F1] text-white flex items-center justify-center font-bold text-xl shadow-xs shrink-0">
                <Layers className="w-8 h-8 text-white" />
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-bold text-[#1E1B2E] dark:text-[#F3F4F6] tracking-tight">
                    {viewingClass.name} — {viewingClass.section}
                  </h1>
                  <span className="text-[11px] font-bold font-mono px-2 py-0.5 rounded-md bg-[#EEF2FF] dark:bg-indigo-500/15 text-[#4338CA] dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30">
                    Grade {viewingClass.gradeLevel}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-3 text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-1">
                  <span>Session: <strong className="text-[#1E1B2E] dark:text-[#F3F4F6]">{viewingClass.academicSession}</strong></span>
                  <span>·</span>
                  <span>Room: <strong className="text-[#1E1B2E] dark:text-[#F3F4F6]">{viewingClass.roomNumber || 'Room 101'}</strong></span>
                  <span>·</span>
                  <span>Enrolled Students: <strong className="text-[#1E1B2E] dark:text-[#F3F4F6] font-mono tabular-nums">{classStudents.length} Students</strong></span>
                </div>

                {viewingClass.description && (
                  <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] mt-2">{viewingClass.description}</p>
                )}
              </div>
            </div>

            {/* Class WhatsApp Group Link Action */}
            <div className="flex flex-col sm:flex-row items-center gap-3">
              {viewingClass.whatsappGroupLink ? (
                <a
                  href={viewingClass.whatsappGroupLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-300 dark:border-emerald-500/30 hover:bg-emerald-100 dark:hover:bg-emerald-500/25 rounded-lg transition shadow-2xs cursor-pointer"
                  title="Open Official Class WhatsApp Group"
                >
                  <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 fill-emerald-600/20" />
                  <span>Join Class WhatsApp Group</span>
                  <ExternalLink className="w-3.5 h-3.5 text-emerald-500 dark:text-emerald-400" />
                </a>
              ) : (
                <div className="text-xs text-[#6B7280] dark:text-[#9CA3AF] py-2 px-3 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg">
                  WhatsApp link not configured
                </div>
              )}
            </div>
          </div>

          {/* Class Incharge Card Strip */}
          <div className="mt-5 pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#F8F9FC] dark:bg-[#221F35] p-3.5 rounded-lg border border-[#E5E7EB] dark:border-[#2D2A45]">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-[#EEF2FF] dark:bg-indigo-500/15 text-[#4338CA] dark:text-indigo-300 flex items-center justify-center shrink-0">
                <UserCheck className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[10px] uppercase font-bold text-[#6B7280] dark:text-[#9CA3AF] block">Class Incharge (Head Mentor)</span>
                <span className="font-bold text-sm text-[#1E1B2E] dark:text-[#F3F4F6]">
                  {viewingClass.classInchargeName || 'Class Incharge not assigned'}
                </span>
                <span className="text-xs font-mono text-[#6B7280] dark:text-[#9CA3AF] ml-2">
                  ({viewingClass.classInchargePhone || 'Phone unavailable'})
                </span>
              </div>
            </div>

            {viewingClass.classInchargePhone && viewingClass.classInchargePhone !== 'Not available' && (
              <a
                href={`tel:${viewingClass.classInchargePhone}`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#4338CA] dark:text-indigo-300 bg-white dark:bg-[#181627] border border-indigo-200 dark:border-indigo-500/30 rounded-md hover:bg-[#EEF2FF] dark:hover:bg-indigo-500/15 transition self-start sm:self-auto"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>Call Class Incharge</span>
              </a>
            )}
          </div>
        </div>

        {/* Subjects & Flexible Many-to-Many Teaching Assignments */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 space-y-4">
            <Card>
              <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <CardTitle className="text-sm">Course Subjects & Teacher Allocations</CardTitle>
                  <CardDescription>
                    Many-to-many teaching assignments: multiple teachers per class, and multi-subject coverage
                  </CardDescription>
                </div>
                {currentRole === 'school-admin' && (
                  <Button
                    size="sm"
                    variant="outline"
                    icon={<Plus className="w-3.5 h-3.5" />}
                    onClick={() => handleOpenAddAssignment(viewingClass.subjects[0] || 'Mathematics')}
                  >
                    Add Subject Allocation
                  </Button>
                )}
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                <table className="sp-data-table w-full text-xs text-left">
                  <thead>
                    <tr>
                      <th className="p-3.5">Curriculum Subject</th>
                      <th className="p-3.5">Assigned Instructor</th>
                      <th className="p-3.5">Instructor Contact</th>
                      <th className="p-3.5 text-center">Periods / Wk</th>
                      <th className="p-3.5 text-right">Assignment Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {viewingClass.subjects.map((subName) => {
                      const asg = classAssignments.find(
                        (a) => a.subjectName.toLowerCase() === subName.toLowerCase()
                      );

                      return (
                        <tr key={subName}>
                          <td className="p-3.5 font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">
                            {subName}
                          </td>
                          <td className="p-3.5 font-semibold">
                            {asg ? (
                              <span className="text-[#4F46E5] dark:text-[#818CF8]">{asg.teacherName}</span>
                            ) : (
                              <span className="text-amber-600 dark:text-amber-400 font-medium">Not Assigned</span>
                            )}
                          </td>
                          <td className="p-3.5 font-mono text-[#6B7280] dark:text-[#9CA3AF]">
                            {asg ? asg.teacherPhone : '—'}
                          </td>
                          <td className="p-3.5 text-center font-mono tabular-nums font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">
                            {asg ? `${asg.weeklyPeriods || 5} Periods` : '—'}
                          </td>
                          <td className="p-3.5 text-right">
                            {currentRole === 'school-admin' && (
                              asg ? (
                                <button
                                  onClick={() => removeTeachingAssignment(asg.id)}
                                  className="text-rose-600 dark:text-rose-400 hover:underline text-[11px] font-medium cursor-pointer"
                                >
                                  Reassign / Remove
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleOpenAddAssignment(subName)}
                                  className="text-[#4F46E5] dark:text-[#818CF8] hover:underline text-[11px] font-semibold cursor-pointer"
                                >
                                  + Assign Teacher
                                </button>
                              )
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                </div>
              </CardContent>
            </Card>

            {/* Enrolled Students Table */}
            <Card>
              <CardHeader>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-sm">Enrolled Class Students ({classStudents.length})</CardTitle>
                    <CardDescription>Students currently registered in {viewingClass.name} {viewingClass.section}</CardDescription>
                  </div>
                  <span className="text-xs font-mono tabular-nums font-bold text-[#1E1B2E] dark:text-[#F3F4F6] bg-[#F3F4F6] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] px-2.5 py-1 rounded self-start sm:self-auto shrink-0">
                    Capacity: {classStudents.length} / {viewingClass.capacity || 40}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <div className="overflow-x-auto">
                <table className="sp-data-table w-full text-xs text-left">
                  <thead>
                    <tr>
                      <th className="p-3">Roll #</th>
                      <th className="p-3">Student Name</th>
                      <th className="p-3">Father Name</th>
                      <th className="p-3">Contact</th>
                      <th className="p-3 text-center">Attendance</th>
                      <th className="p-3 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {classStudents.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="p-6 text-center text-[#6B7280] dark:text-[#9CA3AF]">
                          No students are currently enrolled in this specific class & section.
                        </td>
                      </tr>
                    ) : (
                      classStudents.map((std) => (
                        <tr key={std.id}>
                          <td className="p-3 font-mono tabular-nums font-bold text-[#4F46E5] dark:text-[#818CF8]">{std.rollNo}</td>
                          <td className="p-3 font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">{std.name}</td>
                          <td className="p-3 text-[#6B7280] dark:text-[#9CA3AF]">{std.fatherName}</td>
                          <td className="p-3 font-mono text-[#6B7280] dark:text-[#9CA3AF]">{std.fatherPhone}</td>
                          <td className="p-3 text-center font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                            {std.attendanceRate}%
                          </td>
                          <td className="p-3 text-center">
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-500/15 text-emerald-800 dark:text-emerald-300">
                              {std.status}
                            </span>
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

          {/* Right Column: Faculty Roster for This Class */}
          <div className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="text-sm">Class Faculty Team</CardTitle>
                <CardDescription>Teachers instructing in {viewingClass.name}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-xs">
                {assignedTeachersList.length === 0 ? (
                  <p className="text-[#6B7280] dark:text-[#9CA3AF] text-xs">No teachers assigned yet.</p>
                ) : (
                  assignedTeachersList.map((tch) => {
                    const isIncharge = tch.id === viewingClass.classInchargeId;
                    return (
                      <div
                        key={tch.id}
                        className={`p-3 rounded-lg border ${
                          isIncharge
                            ? 'bg-[#EEF2FF]/70 dark:bg-indigo-500/10 border-indigo-200 dark:border-indigo-500/30'
                            : 'bg-[#F8F9FC] dark:bg-[#221F35] border-[#E5E7EB] dark:border-[#2D2A45]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">{tch.name}</span>
                          {isIncharge && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#4F46E5] text-white font-mono">
                              INCHARGE
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-mono mt-0.5">{tch.phone}</p>
                        <p className="text-[10px] text-[#4F46E5] dark:text-[#818CF8] font-semibold mt-1">
                          Teaches:{' '}
                          {classAssignments
                            .filter((a) => a.teacherId === tch.id)
                            .map((a) => a.subjectName)
                            .join(', ')}
                        </p>
                      </div>
                    );
                  })
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        {/* Subject Teacher Allocation Modal */}
        <Modal
          isOpen={isAssignmentModalOpen}
          onClose={() => setIsAssignmentModalOpen(false)}
          title={`Assign Instructor to ${assignmentSubject}`}
          description={`Allocate a faculty member to teach ${assignmentSubject} in ${viewingClass.name} (${viewingClass.section})`}
          maxWidth="md"
        >
          <form onSubmit={handleSaveClassSubjectAssignment} className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Subject</label>
              <input
                type="text"
                readOnly
                value={assignmentSubject}
                className="w-full p-2 bg-[#F3F4F6] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Select Teaching Faculty *</label>
              <select
                value={assignmentTeacherId}
                onChange={(e) => setAssignmentTeacherId(e.target.value)}
                required
                className="w-full p-2 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
              >
                <option value="">-- Choose Faculty Member --</option>
                {schoolTeachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.qualification || 'Faculty'}) - {t.phone}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Weekly Periods / Load</label>
              <input
                type="number"
                min="1"
                max="20"
                value={assignmentPeriods}
                onChange={(e) => setAssignmentPeriods(Number(e.target.value))}
                className="w-full p-2 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-[#E5E7EB] dark:border-[#2D2A45]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setIsAssignmentModalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm">
                Confirm Assignment
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Dynamic School Branding Header */}
      <SchoolBrandingHeader
        school={activeSchool}
        accentTone="indigo"
        title="Classes & Academic Sections"
        subtitle="Manage Class Units, Section Incharges, Subject Teaching Allocations & WhatsApp Links"
        action={
          currentRole === 'school-admin' && (
            <Button
              size="sm"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={handleOpenAddClassModal}
            >
              Create New Class
            </Button>
          )
        }
      />

      {/* KPI Overview Strip */}
      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Total Classes"
          value={schoolClasses.length}
          subtext="Configured grade sections"
          icon={<Layers className="w-4 h-4" />}
          tone="indigo"
        />
        <StatCard
          label="Total Incharges Assigned"
          value={`${schoolClasses.filter((c) => c.classInchargeId).length} / ${schoolClasses.length}`}
          subtext="Active section mentors"
          icon={<UserCheck className="w-4 h-4" />}
          tone="purple"
        />
        <StatCard
          label="WhatsApp Linked"
          value={schoolClasses.filter((c) => c.whatsappGroupLink).length}
          subtext="Official class channels"
          icon={<MessageCircle className="w-4 h-4" />}
          tone="green"
        />
        <StatCard
          label="Average Section Size"
          value={
            schoolClasses.length > 0
              ? Math.round(
                  schoolClasses.reduce((acc, c) => acc + (c.studentCount || 0), 0) /
                    schoolClasses.length
                )
              : 0
          }
          subtext="Pupils per classroom"
          icon={<Users className="w-4 h-4" />}
          tone="orange"
        />
      </div>

      {/* Classes Directory Card */}
      <Card accentTone="indigo">
        <CardHeader className="pb-4 space-y-3.5 border-b border-[#E5E7EB] dark:border-[#2D2A45]">
          {/* Top Row: Title + Quick Search + Grid/List View Toggle */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="min-w-0">
              <CardTitle className="text-base text-[#14182E] dark:text-[#F1F5F9]">
                Classes & Sections Directory
              </CardTitle>
              <CardDescription>
                Switch between Grid cards and List rows or click any section to inspect rosters, subjects, and Class Incharges
              </CardDescription>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0">
              <div className="w-full sm:w-64 md:w-72 min-w-0">
                <SearchInput
                  placeholder="Search class, section, incharge..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  onClear={() => setSearchQuery('')}
                />
              </div>

              <DirectoryViewToggle value={viewMode} onChange={setViewMode} />
            </div>
          </div>

          {/* Filter Strip: Quick Segmented Tabs + Dropdown Filters + Match Count */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <div
                role="group"
                aria-label="Class section quick filter"
                className="inline-flex items-center p-1 rounded-xl bg-[#F3F6FC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
              >
                {[
                  { id: 'all', label: `All (${schoolClasses.length})` },
                  {
                    id: 'incharge',
                    label: `Incharge (${schoolClasses.filter((c) => Boolean(c.classInchargeId)).length})`,
                  },
                  {
                    id: 'whatsapp',
                    label: `WhatsApp (${schoolClasses.filter((c) => Boolean(c.whatsappGroupLink)).length})`,
                  },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setQuickFilter(tab.id as ClassQuickFilter)}
                    className={cn(
                      'px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0',
                      quickFilter === tab.id
                        ? 'bg-white dark:bg-[#272D4B] text-[#14182E] dark:text-[#F1F5F9] shadow-xs'
                        : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-[#F1F5F9]'
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] tabular-nums px-1">
                <strong className="text-[#14182E] dark:text-[#F1F5F9]">{filteredClasses.length}</strong>{' '}
                {filteredClasses.length === 1 ? 'matching section' : 'matching sections'}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <select
                aria-label="Filter by Grade Level"
                value={gradeFilter}
                onChange={(e) => setGradeFilter(e.target.value)}
                className="h-9 px-2.5 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl text-xs font-medium focus:outline-none focus:border-[#4F46E5]"
              >
                <option value="All">All Grades</option>
                {gradeOptions.map((g) => (
                  <option key={g} value={g}>
                    {g} Grade
                  </option>
                ))}
              </select>

              <div className="relative flex items-center">
                <ArrowUpDown className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 pointer-events-none" />
                <select
                  aria-label="Sort Classes"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as ClassSortKey)}
                  className="h-9 pl-7 pr-2.5 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl text-xs font-medium focus:outline-none focus:border-[#4F46E5]"
                >
                  <option value="name_asc">Class (A–Z)</option>
                  <option value="name_desc">Class (Z–A)</option>
                  <option value="enrolled_desc">Enrolled (High–Low)</option>
                  <option value="capacity_desc">Seat Capacity</option>
                  <option value="subjects_desc">Subjects Count</option>
                </select>
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4F46E5] dark:text-indigo-400 hover:underline cursor-pointer px-1.5"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent className={viewMode === 'grid' ? 'p-4' : 'p-0'}>
          {filteredClasses.length === 0 ? (
            <div className="py-14 px-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 text-[#4F46E5] dark:text-indigo-400 flex items-center justify-center mx-auto">
                <Layers className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-sm mx-auto">
                <p className="font-bold text-sm text-[#14182E] dark:text-[#F1F5F9]">
                  No classes match the current filters
                </p>
                <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                  Try clearing your search query or switching the grade filter.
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
                {currentRole === 'school-admin' && (
                  <Button
                    size="sm"
                    icon={<Plus className="w-3.5 h-3.5" />}
                    onClick={handleOpenAddClassModal}
                  >
                    Create New Class
                  </Button>
                )}
              </div>
            </div>
          ) : viewMode === 'grid' ? (
            /* GRID VIEW — Clean Class & Section Profile Cards */
            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 min-[1600px]:grid-cols-6 gap-3">
              {filteredClasses.map((cls, idx) => {
                const enrolledCount = getClassEnrolledCount(cls);
                const capacity = cls.capacity || 40;
                const badgeTone = CLASS_BADGE_TONES[idx % CLASS_BADGE_TONES.length];
                const badgeCode = getClassBadgeCode(cls);
                const isNearCapacity = enrolledCount >= capacity;

                const topBarGradient = [
                  'from-indigo-500 via-blue-500 to-violet-500',
                  'from-blue-500 via-sky-400 to-indigo-500',
                  'from-purple-500 via-fuchsia-400 to-violet-500',
                  'from-teal-400 via-emerald-500 to-cyan-500',
                  'from-amber-400 via-orange-500 to-rose-400',
                  'from-pink-500 via-rose-400 to-fuchsia-500',
                ][idx % 6];

                return (
                  <article
                    key={cls.id}
                    style={{ animationDelay: `${Math.min(idx, 12) * 20}ms` }}
                    className="sp-card-stagger relative group rounded-2xl border border-[#E2E8F0] dark:border-[#262C47] sp-glossy-card saas-card-shadow hover:shadow-md hover:border-indigo-300 dark:hover:border-indigo-500/50 hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between overflow-hidden h-full"
                  >
                    <span
                      aria-hidden="true"
                      className={cn('absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r', topBarGradient)}
                    />
                    {/* Clickable Main Card Body */}
                    <button
                      type="button"
                      onClick={() => setViewingClass(cls)}
                      className="text-left p-3.5 pt-4 flex-1 flex flex-col cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#4F46E5]"
                    >
                      {/* Top Row: Grade Level + Seat Ratio */}
                      <div className="flex items-center justify-between gap-2 w-full mb-2.5">
                        <span className="text-[10px] font-semibold text-[#4F46E5] dark:text-indigo-400 truncate">
                          Grade {cls.gradeLevel}
                        </span>
                        <span
                          className={cn(
                            'text-[10px] font-mono tabular-nums font-semibold whitespace-nowrap shrink-0',
                            isNearCapacity
                              ? 'text-amber-600 dark:text-amber-400'
                              : 'text-emerald-600 dark:text-emerald-400'
                          )}
                        >
                          {enrolledCount}/{capacity} seats
                        </span>
                      </div>

                      {/* Centered Class Emblem + Identity */}
                      <div className="flex flex-col items-center text-center mb-3">
                        <div
                          className={cn(
                            'w-14 h-14 rounded-full flex items-center justify-center font-bold text-base tracking-tight ring-2 mb-2.5 transition-transform duration-200 group-hover:scale-105',
                            badgeTone
                          )}
                        >
                          {badgeCode}
                        </div>
                        <h3 className="font-bold text-[13.5px] leading-snug text-[#14182E] dark:text-[#F1F5F9] group-hover:text-[#4F46E5] dark:group-hover:text-indigo-400 transition-colors line-clamp-1 w-full">
                          {cls.name}
                        </h3>
                        <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] mt-0.5 truncate w-full">
                          {cls.section} · {cls.roomNumber || 'Room 101'}
                        </p>
                      </div>

                      {/* Structured Unboxed Metadata */}
                      <div className="mt-auto pt-2.5 border-t border-[#EFF3FA] dark:border-[#222842] space-y-1.5 text-[11px] w-full">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#64748B] dark:text-[#94A3B8] shrink-0">Incharge</span>
                          <span className="font-semibold text-[#14182E] dark:text-[#F1F5F9] truncate text-right">
                            {cls.classInchargeName || 'Unassigned'}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#64748B] dark:text-[#94A3B8] shrink-0">Subjects</span>
                          <span className="font-medium text-[#4F46E5] dark:text-indigo-400 truncate text-right flex items-center gap-1">
                            <BookOpen className="w-2.5 h-2.5 shrink-0" />
                            <span>{cls.subjects.length} Subjects</span>
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#64748B] dark:text-[#94A3B8] shrink-0">Session</span>
                          <span className="font-mono text-[#475569] dark:text-[#CBD5E1] truncate">
                            {cls.academicSession}
                          </span>
                        </div>
                      </div>
                    </button>

                    {/* Compact Footer Actions */}
                    <div className="px-3 py-2 bg-[#F8FAFC] dark:bg-[#1B2036]/75 border-t border-[#EFF3FA] dark:border-[#222842] flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => setViewingClass(cls)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4F46E5] dark:text-indigo-400 hover:underline cursor-pointer py-0.5 whitespace-nowrap shrink-0"
                      >
                        <Eye className="w-3 h-3 shrink-0" />
                        <span>View</span>
                      </button>

                      <div className="flex items-center gap-0.5 shrink-0">
                        {cls.whatsappGroupLink && (
                          <a
                            href={cls.whatsappGroupLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-500/15 rounded-lg transition cursor-pointer"
                            title="Open Class WhatsApp Group"
                            aria-label={`Open WhatsApp group for ${cls.name} ${cls.section}`}
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                          </a>
                        )}
                        {currentRole === 'school-admin' && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenEditClassModal(cls)}
                              className="p-1 text-[#64748B] dark:text-[#94A3B8] hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/15 rounded-lg transition cursor-pointer"
                              title="Edit Class and Academic Assignments"
                              aria-label={`Edit ${cls.name} ${cls.section}`}
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setClassToDelete(cls)}
                              className="p-1 text-[#64748B] dark:text-[#94A3B8] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-lg transition cursor-pointer"
                              title="Delete Class"
                              aria-label={`Delete ${cls.name} ${cls.section}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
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
              <table className="sp-list-table w-full text-[12.5px] text-left">
                <thead>
                  <tr>
                    <th className="px-3.5 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSortBy(sortBy === 'name_asc' ? 'name_desc' : 'name_asc')}
                        className="inline-flex items-center gap-1 hover:text-[#14182E] dark:hover:text-white cursor-pointer"
                      >
                        <span>Class & Section</span>
                        <ArrowUpDown className="w-3 h-3 opacity-60" />
                      </button>
                    </th>
                    <th className="px-3.5 whitespace-nowrap">Class Incharge</th>
                    <th className="px-3.5 whitespace-nowrap">Subjects Covered</th>
                    <th className="px-3.5 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSortBy('enrolled_desc')}
                        className="inline-flex items-center gap-1 hover:text-[#14182E] dark:hover:text-white cursor-pointer"
                      >
                        <span>Enrolled</span>
                        <ArrowUpDown className="w-3 h-3 opacity-60" />
                      </button>
                    </th>
                    <th className="px-3.5 whitespace-nowrap">WhatsApp Group</th>
                    <th className="px-3.5 text-right whitespace-nowrap">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredClasses.map((cls, idx) => {
                    const enrolledCount = getClassEnrolledCount(cls);
                    const capacity = cls.capacity || 40;
                    const badgeTone = CLASS_BADGE_TONES[idx % CLASS_BADGE_TONES.length];
                    const badgeCode = getClassBadgeCode(cls);

                    return (
                      <tr
                        key={cls.id}
                        onClick={() => setViewingClass(cls)}
                        className="group cursor-pointer"
                      >
                        {/* Class & Section */}
                        <td className="px-3.5 py-3">
                          <div className="flex items-center gap-2.5">
                            <div
                              className={cn(
                                'w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shrink-0 ring-2',
                                badgeTone
                              )}
                            >
                              {badgeCode}
                            </div>
                            <div className="min-w-0">
                              <span className="font-bold text-[13px] text-[#1E1B2E] dark:text-[#F3F4F6] block hover:text-[#4F46E5] dark:hover:text-[#818CF8] truncate">
                                {cls.name} ({cls.section})
                              </span>
                              <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] block truncate">
                                {cls.academicSession} · {cls.roomNumber || 'Room 101'}
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Class Incharge */}
                        <td className="px-3 py-3">
                          <span className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] block truncate max-w-[175px]">
                            {cls.classInchargeName || 'Not assigned'}
                          </span>
                          <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-400 block">
                            {cls.classInchargePhone || 'No phone'}
                          </span>
                        </td>

                        {/* Subjects */}
                        <td className="px-3 py-3 max-w-[230px]">
                          <span className="text-[#475569] dark:text-[#CBD5E1] font-medium block truncate">
                            {cls.subjects.slice(0, 3).join(', ')}
                            {cls.subjects.length > 3 ? ` +${cls.subjects.length - 3} more` : ''}
                          </span>
                          <span className="text-[10.5px] text-[#64748B] dark:text-[#94A3B8]">
                            {cls.subjects.length} curriculum subjects
                          </span>
                        </td>

                        {/* Enrolled Students */}
                        <td className="px-3 py-3 text-center font-mono tabular-nums font-bold text-[#1E1B2E] dark:text-[#F3F4F6] whitespace-nowrap">
                          {enrolledCount} / {capacity}
                        </td>

                        {/* WhatsApp Link */}
                        <td className="px-3 py-3 whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          {cls.whatsappGroupLink ? (
                            <a
                              href={cls.whatsappGroupLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 px-2 py-0.5 rounded hover:bg-emerald-100 dark:hover:bg-emerald-500/25 transition"
                            >
                              <MessageCircle className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                              <span>Group Active</span>
                              <ExternalLink className="w-2.5 h-2.5 text-emerald-500 dark:text-emerald-400" />
                            </a>
                          ) : (
                            <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">Not configured</span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="px-3 py-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => setViewingClass(cls)}
                              className="p-1.5 text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#4F46E5] dark:hover:text-[#818CF8] hover:bg-[#EEF2FF] dark:hover:bg-indigo-500/15 rounded-md transition cursor-pointer"
                              title="View Class Details, Subjects & Incharge"
                              aria-label={`View ${cls.name} ${cls.section}`}
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                            {currentRole === 'school-admin' && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => handleOpenEditClassModal(cls)}
                                  className="p-1.5 text-[#6B7280] dark:text-[#9CA3AF] hover:text-amber-600 dark:hover:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-500/15 rounded-md transition cursor-pointer"
                                  title="Edit Class and Academic Assignments"
                                  aria-label={`Edit ${cls.name} ${cls.section}`}
                                >
                                  <Edit className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setClassToDelete(cls)}
                                  className="p-1.5 text-[#6B7280] dark:text-[#9CA3AF] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 rounded-md transition cursor-pointer"
                                  title="Delete Class"
                                  aria-label={`Delete ${cls.name} ${cls.section}`}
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
        </CardContent>
      </Card>

      {/* Class Creation & Edit Modal */}
      <Modal
        isOpen={isClassModalOpen}
        onClose={() => setIsClassModalOpen(false)}
        title={editingClass ? 'Edit Class Configuration' : 'Create New Class & Academic Assignments'}
        description={`Configure grade level, designated Class Incharge, course subjects, and WhatsApp group for ${activeSchool.name}`}
        maxWidth="lg"
      >
        <form onSubmit={handleSaveClass} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Class Name *</label>
              <input
                type="text"
                required
                value={formData.name || ''}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Grade 10"
                className="w-full p-2 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
              />
            </div>
            <div>
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Grade Level *</label>
              <input
                type="text"
                required
                value={formData.gradeLevel || ''}
                onChange={(e) => setFormData({ ...formData, gradeLevel: e.target.value })}
                placeholder="e.g. 10th or SSC-II"
                className="w-full p-2 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
              />
            </div>
            <div>
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Section *</label>
              <input
                type="text"
                required
                value={formData.section || ''}
                onChange={(e) => setFormData({ ...formData, section: e.target.value })}
                placeholder="e.g. Section A"
                className="w-full p-2 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Academic Session *</label>
              <input
                type="text"
                required
                value={formData.academicSession || '2026–2027'}
                onChange={(e) => setFormData({ ...formData, academicSession: e.target.value })}
                className="w-full p-2 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
              />
            </div>
            <div>
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Class Incharge (Teacher) *</label>
              <select
                value={formData.classInchargeId || ''}
                onChange={(e) => setFormData({ ...formData, classInchargeId: e.target.value })}
                required
                className="w-full p-2 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-semibold text-[#4F46E5] dark:text-[#818CF8] focus:outline-none focus:border-[#4F46E5]"
              >
                <option value="">-- Select Class Incharge --</option>
                {schoolTeachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.phone})
                  </option>
                ))}
              </select>
              <p className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                Designated mentor responsible for class coordination and parental communication.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Room / Hall Number</label>
              <input
                type="text"
                value={formData.roomNumber || ''}
                onChange={(e) => setFormData({ ...formData, roomNumber: e.target.value })}
                placeholder="e.g. Room 204 (Science Wing)"
                className="w-full p-2 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
              />
            </div>
            <div>
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Section Capacity (Seats)</label>
              <input
                type="number"
                min="10"
                max="60"
                value={formData.capacity || 40}
                onChange={(e) => setFormData({ ...formData, capacity: Number(e.target.value) })}
                className="w-full p-2 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
              />
            </div>
          </div>

          {/* WhatsApp Group Link with validation */}
          <div>
            <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
              Class WhatsApp Group Link
            </label>
            <div className="relative">
              <input
                type="url"
                value={formData.whatsappGroupLink || ''}
                onChange={(e) => {
                  setFormData({ ...formData, whatsappGroupLink: e.target.value });
                  validateWhatsappUrl(e.target.value);
                }}
                placeholder="https://chat.whatsapp.com/..."
                className={`w-full p-2 pl-9 bg-[#F8F9FC] dark:bg-[#221F35] border rounded-lg text-xs font-mono text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none ${
                  whatsappLinkError ? 'border-rose-400 focus:ring-rose-400' : 'border-[#E5E7EB] dark:border-[#2D2A45] focus:border-[#4F46E5]'
                }`}
              />
              <MessageCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            </div>
            {whatsappLinkError ? (
              <p className="text-[11px] text-rose-600 dark:text-rose-400 mt-1">{whatsappLinkError}</p>
            ) : (
              <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] mt-1">
                Authorized students in this class will see a "Join Class Group" button in their profile.
              </p>
            )}
          </div>

          {/* Subjects Tag Input */}
          <div>
            <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Class Subjects</label>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                value={subjectTagInput}
                onChange={(e) => setSubjectTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSubjectTag();
                  }
                }}
                placeholder="e.g. Physics, Mathematics, Biology"
                className="flex-1 p-2 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
              />
              <Button type="button" size="sm" variant="outline" onClick={handleAddSubjectTag}>
                Add Subject
              </Button>
            </div>
            <div className="flex flex-wrap gap-1.5 p-2 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg">
              {formData.subjects && formData.subjects.length > 0 ? (
                formData.subjects.map((sub) => (
                  <span
                    key={sub}
                    className="inline-flex items-center gap-1 bg-white dark:bg-[#181627] border border-[#E5E7EB] dark:border-[#2D2A45] px-2 py-0.5 rounded text-xs text-[#1E1B2E] dark:text-[#F3F4F6]"
                  >
                    <span>{sub}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveSubjectTag(sub)}
                      className="text-[#9CA3AF] hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))
              ) : (
                <span className="text-[#9CA3AF] text-[11px]">No subjects added yet.</span>
              )}
            </div>
          </div>

          <div>
            <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Description / Notes</label>
            <textarea
              rows={2}
              value={formData.description || ''}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="Optional notes or details regarding this section..."
              className="w-full p-2 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
            />
          </div>

          <div className="flex justify-end gap-2 pt-4 border-t border-[#E5E7EB] dark:border-[#2D2A45]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIsClassModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" size="sm">
              {editingClass ? 'Update Class' : 'Create Class'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!classToDelete}
        onClose={() => setClassToDelete(null)}
        onConfirm={handleConfirmDelete}
        isLoading={isDeleting}
        title="Delete Class Section"
        message={`Are you sure you want to delete ${classToDelete?.name} (${classToDelete?.section})? This will dissolve the section roster and remove all associated subject teaching assignments. Active students in this section will need to be reassigned. This action cannot be undone.`}
        confirmText="Yes, Delete Class"
        cancelText="Keep Class"
        type="danger"
      />
    </div>
  );
};
