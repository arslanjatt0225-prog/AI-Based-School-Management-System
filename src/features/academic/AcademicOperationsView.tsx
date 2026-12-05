import React, { useState, useMemo, useEffect } from 'react';
import {
  Layers,
  BookOpen,
  CalendarDays,
  PenTool,
  CheckCircle2,
  ArrowUpDown,
  RotateCcw,
  Eye,
  FlaskConical,
  FileText,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Tabs } from '../../components/ui/Tabs';
import { Button } from '../../components/ui/Button';
import { SearchInput } from '../../components/ui/SearchInput';
import { Modal } from '../../components/ui/Modal';
import { SchoolBrandingHeader } from '../../components/layout/SchoolBrandingHeader';
import {
  DirectoryViewToggle,
  DirectoryViewMode,
} from '../../components/shared/DirectoryControls';
import { useSchoolData } from '../../context/SchoolDataContext';
import { mockStudents, mockSchools } from '../../services/mockData';
import { School } from '../../types';
import { cn } from '../../lib/utils';

interface AcademicOperationsViewProps {
  viewMode: 'classes' | 'curriculum' | 'exams' | 'marks-entry';
  onNavigate: (navId: string) => void;
  schoolId?: string;
}

interface CurriculumSubjectItem {
  code: string;
  title: string;
  grade: string;
  theory: number;
  practical: number;
  book: string;
}

type CurriculumSortKey = 'title_asc' | 'code_asc' | 'total_desc' | 'practical_desc';
type CurriculumQuickFilter = 'all' | 'practical' | 'theory_only';

const CURRICULUM_VIEW_KEY = 'al_miftah_curriculum_view_mode';

const CURRICULUM_SUBJECTS: CurriculumSubjectItem[] = [
  {
    code: 'PHY-10',
    title: 'Physics SSC-II',
    grade: 'Grade 10',
    theory: 65,
    practical: 10,
    book: 'National Book Foundation Physics SSC-II',
  },
  {
    code: 'CHM-10',
    title: 'Chemistry SSC-II',
    grade: 'Grade 10',
    theory: 65,
    practical: 10,
    book: 'National Book Foundation Chemistry SSC-II',
  },
  {
    code: 'MTH-10',
    title: 'Mathematics SSC-II',
    grade: 'Grade 10',
    theory: 75,
    practical: 0,
    book: 'Punjab Curriculum & Textbook Board',
  },
  {
    code: 'CS-10',
    title: 'Computer Science SSC-II',
    grade: 'Grade 10',
    theory: 55,
    practical: 20,
    book: 'FBISE Prescribed Computer Science',
  },
  {
    code: 'ENG-10',
    title: 'English Compulsory',
    grade: 'Grade 10',
    theory: 75,
    practical: 0,
    book: 'English Language Arts SSC-II',
  },
  {
    code: 'URD-10',
    title: 'Urdu Lazmi (Compulsory)',
    grade: 'Grade 10',
    theory: 75,
    practical: 0,
    book: 'Urdu Qawaid-o-Insha & Lazmi 10',
  },
];

const SUBJECT_BADGE_TONES = [
  'bg-indigo-100/90 text-indigo-700 ring-indigo-200/80 dark:bg-indigo-500/20 dark:text-indigo-300 dark:ring-indigo-500/30',
  'bg-blue-100/90 text-blue-700 ring-blue-200/80 dark:bg-blue-500/20 dark:text-blue-300 dark:ring-blue-500/30',
  'bg-teal-100/90 text-teal-700 ring-teal-200/80 dark:bg-teal-500/20 dark:text-teal-300 dark:ring-teal-500/30',
  'bg-purple-100/90 text-purple-700 ring-purple-200/80 dark:bg-purple-500/20 dark:text-purple-300 dark:ring-purple-500/30',
  'bg-emerald-100/90 text-emerald-700 ring-emerald-200/80 dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-emerald-500/30',
  'bg-amber-100/90 text-amber-700 ring-amber-200/80 dark:bg-amber-500/20 dark:text-amber-300 dark:ring-amber-500/30',
];

export const AcademicOperationsView: React.FC<AcademicOperationsViewProps> = ({
  viewMode,
  onNavigate,
  schoolId = 'sch-1',
}) => {
  const { activeSchool: contextSchool, teachingAssignments } = useSchoolData();
  const activeSchool: School =
    contextSchool || mockSchools.find((s) => s.id === schoolId) || mockSchools[0];

  const [activeMode, setActiveMode] = useState(viewMode);
  const [notification, setNotification] = useState<string | null>(null);

  // Persistent Grid / List View Mode for Curriculum & Subjects Mapping
  const [curriculumLayout, setCurriculumLayout] = useState<DirectoryViewMode>(() => {
    try {
      const saved = localStorage.getItem(CURRICULUM_VIEW_KEY);
      return saved === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CURRICULUM_VIEW_KEY, curriculumLayout);
    } catch {}
  }, [curriculumLayout]);

  // Curriculum Search, Filter, Sort & Detail Modal
  const [curriculumSearch, setCurriculumSearch] = useState('');
  const [curriculumGradeFilter, setCurriculumGradeFilter] = useState('All');
  const [curriculumQuickFilter, setCurriculumQuickFilter] = useState<CurriculumQuickFilter>('all');
  const [curriculumSort, setCurriculumSort] = useState<CurriculumSortKey>('code_asc');
  const [selectedSubject, setSelectedSubject] = useState<CurriculumSubjectItem | null>(null);

  // Marks Entry state
  const [marksData, setMarksData] = useState<Record<string, number>>({
    'std-101': 68,
    'std-102': 72,
    'std-103': 54,
    'std-104': 63,
  });

  const handleUpdateMark = (stdId: string, val: number) => {
    setMarksData((prev) => ({ ...prev, [stdId]: Math.min(75, Math.max(0, val)) }));
  };

  const handleSaveMarks = () => {
    setNotification('Examination marks committed to central student assessment ledger.');
    setTimeout(() => setNotification(null), 4000);
  };

  const curriculumGrades = useMemo(
    () => Array.from(new Set(CURRICULUM_SUBJECTS.map((s) => s.grade))),
    []
  );

  const filteredCurriculum = useMemo(() => {
    const q = curriculumSearch.trim().toLowerCase();

    const filtered = CURRICULUM_SUBJECTS.filter((sub) => {
      const matchesSearch =
        q === '' ||
        sub.code.toLowerCase().includes(q) ||
        sub.title.toLowerCase().includes(q) ||
        sub.grade.toLowerCase().includes(q) ||
        sub.book.toLowerCase().includes(q);

      const matchesGrade =
        curriculumGradeFilter === 'All' || sub.grade === curriculumGradeFilter;

      const matchesQuick =
        curriculumQuickFilter === 'all' ||
        (curriculumQuickFilter === 'practical' && sub.practical > 0) ||
        (curriculumQuickFilter === 'theory_only' && sub.practical === 0);

      return matchesSearch && matchesGrade && matchesQuick;
    });

    return [...filtered].sort((a, b) => {
      switch (curriculumSort) {
        case 'title_asc':
          return a.title.localeCompare(b.title);
        case 'code_asc':
          return a.code.localeCompare(b.code);
        case 'total_desc':
          return b.theory + b.practical - (a.theory + a.practical);
        case 'practical_desc':
          return b.practical - a.practical;
        default:
          return 0;
      }
    });
  }, [curriculumSearch, curriculumGradeFilter, curriculumQuickFilter, curriculumSort]);

  const hasActiveCurriculumFilters =
    curriculumSearch !== '' ||
    curriculumGradeFilter !== 'All' ||
    curriculumQuickFilter !== 'all';

  const handleResetCurriculumFilters = () => {
    setCurriculumSearch('');
    setCurriculumGradeFilter('All');
    setCurriculumQuickFilter('all');
  };

  const getMatchingAssignments = (subTitle: string) => {
    const baseWord = subTitle.split(/\s+/)[0].toLowerCase();
    return teachingAssignments.filter(
      (a) =>
        a.schoolId === activeSchool.id &&
        a.status === 'active' &&
        (a.subjectName.toLowerCase().includes(baseWord) ||
          subTitle.toLowerCase().includes(a.subjectName.toLowerCase()))
    );
  };

  return (
    <div className="space-y-4">
      {/* Dynamic School Branding Header */}
      <SchoolBrandingHeader
        school={activeSchool}
        title={
          activeMode === 'classes'
            ? 'Classes & Section Management'
            : activeMode === 'curriculum'
            ? 'Curriculum & Subjects Mapping'
            : activeMode === 'exams'
            ? 'Scheduled School Examinations'
            : 'Examination Marks Entry'
        }
        subtitle="Configure grade streams, timetable rosters, subject allocations, and post-exam grading."
      />

      <Tabs
        activeTab={activeMode}
        onChange={(id) => setActiveMode(id as any)}
        tabs={[
          { id: 'classes', label: 'Classes', icon: <Layers className="w-3.5 h-3.5" /> },
          { id: 'curriculum', label: 'Curriculum', icon: <BookOpen className="w-3.5 h-3.5" /> },
          { id: 'exams', label: 'Exams', icon: <CalendarDays className="w-3.5 h-3.5" /> },
          { id: 'marks-entry', label: 'Marks Entry', icon: <PenTool className="w-3.5 h-3.5" /> },
        ]}
      />

      {notification && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 rounded-lg flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300">
          <span className="flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            {notification}
          </span>
        </div>
      )}

      {/* VIEW 1: Classes & Sections */}
      {activeMode === 'classes' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { name: 'Grade 10 (SSC-II)', sections: ['Section A (38)', 'Section B (40)', 'Section C (36)'], total: 114, room: 'Academic Wing B', head: 'Prof. Kamran' },
              { name: 'Grade 9 (SSC-I)', sections: ['Section A (42)', 'Section B (40)'], total: 82, room: 'Academic Wing A', head: 'Dr. Naveed' },
              { name: 'Grade 11 (HSSC-I)', sections: ['Pre-Engineering (35)', 'Computer Science (38)'], total: 73, room: 'Senior Science Wing', head: 'Engr. Bilal' },
              { name: 'Grade 12 (HSSC-II)', sections: ['Pre-Medical (32)', 'Computer Science (36)'], total: 68, room: 'Senior Science Wing', head: 'Ms. Rabia' },
              { name: 'Grade 8 (Middle)', sections: ['Section A (30)', 'Section B (32)'], total: 62, room: 'Junior Block', head: 'Ms. Farzana' },
              { name: 'Grade 7 (Middle)', sections: ['Section A (28)', 'Section B (29)'], total: 57, room: 'Junior Block', head: 'Mr. Asif' },
            ].map((cls) => (
              <Card key={cls.name} className="hover:border-[#4F46E5]/40 transition">
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-bold">{cls.name}</CardTitle>
                    <span className="text-xs font-mono tabular-nums font-bold text-[#4F46E5] dark:text-[#818CF8]">{cls.total} Students</span>
                  </div>
                  <CardDescription>{cls.room} · Incharge: {cls.head}</CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-xs">
                  <p className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] text-[11px] uppercase tracking-wider">
                    Sections & Enrolled Count:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {cls.sections.map((sec, idx) => (
                      <span key={idx} className="px-2.5 py-1 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-md font-mono text-[11px] text-[#1E1B2E] dark:text-[#F3F4F6]">
                        {sec}
                      </span>
                    ))}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* VIEW 2: Curriculum & Subjects (Grid & List Views) */}
      {activeMode === 'curriculum' && (
        <Card accentTone="purple">
          <CardHeader className="pb-4 space-y-3.5 border-b border-[#E5E7EB] dark:border-[#2D2A45]">
            {/* Top Row: Title + Search + Grid/List View Toggle */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="min-w-0">
                <CardTitle className="text-base text-[#14182E] dark:text-[#F1F5F9]">
                  Curriculum Standards & Prescribed Subjects
                </CardTitle>
                <CardDescription>
                  {activeSchool.board || 'Federal Board (FBISE)'} Standard Curriculum Roster · Switch between Grid cards and List rows
                </CardDescription>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0">
                <div className="w-full sm:w-64 md:w-72 min-w-0">
                  <SearchInput
                    placeholder="Search subject, code, textbook..."
                    value={curriculumSearch}
                    onChange={(e) => setCurriculumSearch(e.target.value)}
                    onClear={() => setCurriculumSearch('')}
                  />
                </div>

                <DirectoryViewToggle value={curriculumLayout} onChange={setCurriculumLayout} />
              </div>
            </div>

            {/* Filter Strip: Quick Segmented Tabs + Dropdowns + Match Counter */}
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Curriculum practical lab quick filter"
                  className="inline-flex items-center p-1 rounded-xl bg-[#F3F6FC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]"
                >
                  {[
                    { id: 'all', label: `All (${CURRICULUM_SUBJECTS.length})` },
                    {
                      id: 'practical',
                      label: `With Lab (${CURRICULUM_SUBJECTS.filter((s) => s.practical > 0).length})`,
                    },
                    {
                      id: 'theory_only',
                      label: `Theory Only (${CURRICULUM_SUBJECTS.filter((s) => s.practical === 0).length})`,
                    },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setCurriculumQuickFilter(tab.id as CurriculumQuickFilter)}
                      className={cn(
                        'px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0',
                        curriculumQuickFilter === tab.id
                          ? 'bg-white dark:bg-[#272D4B] text-[#14182E] dark:text-[#F1F5F9] shadow-xs'
                          : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-[#F1F5F9]'
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <span className="text-xs font-medium text-[#64748B] dark:text-[#94A3B8] tabular-nums px-1">
                  <strong className="text-[#14182E] dark:text-[#F1F5F9]">{filteredCurriculum.length}</strong>{' '}
                  {filteredCurriculum.length === 1 ? 'matching subject' : 'matching subjects'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  aria-label="Filter by Grade"
                  value={curriculumGradeFilter}
                  onChange={(e) => setCurriculumGradeFilter(e.target.value)}
                  className="h-9 px-2.5 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl text-xs font-medium focus:outline-none focus:border-[#4F46E5]"
                >
                  <option value="All">All Grades</option>
                  {curriculumGrades.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>

                <div className="relative flex items-center">
                  <ArrowUpDown className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 pointer-events-none" />
                  <select
                    aria-label="Sort Curriculum Subjects"
                    value={curriculumSort}
                    onChange={(e) => setCurriculumSort(e.target.value as CurriculumSortKey)}
                    className="h-9 pl-7 pr-2.5 bg-[#F8FAFC] dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] border border-[#E2E8F0] dark:border-[#262C47] rounded-xl text-xs font-medium focus:outline-none focus:border-[#4F46E5]"
                  >
                    <option value="code_asc">Subject Code</option>
                    <option value="title_asc">Subject Title (A–Z)</option>
                    <option value="total_desc">Total Marks</option>
                    <option value="practical_desc">Practical Marks</option>
                  </select>
                </div>

                {hasActiveCurriculumFilters && (
                  <button
                    type="button"
                    onClick={handleResetCurriculumFilters}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4F46E5] dark:text-indigo-400 hover:underline cursor-pointer px-1.5"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset</span>
                  </button>
                )}
              </div>
            </div>
          </CardHeader>

          <CardContent className={curriculumLayout === 'grid' ? 'p-4' : 'p-0'}>
            {filteredCurriculum.length === 0 ? (
              <div className="py-14 px-6 text-center space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-500/15 text-[#4F46E5] dark:text-indigo-400 flex items-center justify-center mx-auto">
                  <BookOpen className="w-6 h-6" />
                </div>
                <div className="space-y-1 max-w-sm mx-auto">
                  <p className="font-bold text-sm text-[#14182E] dark:text-[#F1F5F9]">
                    No curriculum subjects match the current filters
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
                    Try adjusting your search keywords or resetting the lab/grade filter.
                  </p>
                </div>
                {hasActiveCurriculumFilters && (
                  <Button
                    size="sm"
                    variant="outline"
                    icon={<RotateCcw className="w-3.5 h-3.5" />}
                    onClick={handleResetCurriculumFilters}
                  >
                    Reset Filters
                  </Button>
                )}
              </div>
            ) : curriculumLayout === 'grid' ? (
              /* GRID VIEW — Prescribed Subject Cards */
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 min-[1600px]:grid-cols-6 gap-3">
                {filteredCurriculum.map((sub, idx) => {
                  const totalMarks = sub.theory + sub.practical;
                  const codePrefix = sub.code.split('-')[0] || sub.code;
                  const badgeTone = SUBJECT_BADGE_TONES[idx % SUBJECT_BADGE_TONES.length];

                  const topBarGradient = [
                    'from-purple-500 via-fuchsia-400 to-violet-500',
                    'from-blue-500 via-sky-400 to-indigo-500',
                    'from-emerald-500 via-green-400 to-teal-500',
                    'from-amber-400 via-orange-500 to-rose-400',
                    'from-cyan-400 via-sky-500 to-blue-500',
                    'from-pink-500 via-rose-400 to-fuchsia-500',
                  ][idx % 6];

                  return (
                    <article
                      key={sub.code}
                      style={{ animationDelay: `${Math.min(idx, 12) * 20}ms` }}
                      className="sp-card-stagger relative group rounded-2xl border border-[#E2E8F0] dark:border-[#262C47] sp-glossy-card saas-card-shadow hover:shadow-md hover:border-indigo-300 dark:hover:border-indigo-500/50 hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between overflow-hidden h-full"
                    >
                      <span
                        aria-hidden="true"
                        className={cn('absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r', topBarGradient)}
                      />
                      <button
                        type="button"
                        onClick={() => setSelectedSubject(sub)}
                        className="text-left p-3.5 pt-4 flex-1 flex flex-col cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#4F46E5]"
                      >
                        {/* Top Row: Subject Code + Practical Badge */}
                        <div className="flex items-center justify-between gap-2 w-full mb-2.5">
                          <span className="text-[10px] font-mono tabular-nums font-bold text-[#4F46E5] dark:text-indigo-400">
                            {sub.code}
                          </span>
                          <span
                            className={cn(
                              'text-[10px] font-semibold whitespace-nowrap shrink-0',
                              sub.practical > 0
                                ? 'text-teal-600 dark:text-teal-400'
                                : 'text-[#64748B] dark:text-[#94A3B8]'
                            )}
                          >
                            {sub.practical > 0 ? 'Theory + Lab' : 'Theory Only'}
                          </span>
                        </div>

                        {/* Centered Circular Subject Emblem + Title */}
                        <div className="flex flex-col items-center text-center mb-3">
                          <div
                            className={cn(
                              'w-14 h-14 rounded-full flex items-center justify-center font-bold text-sm tracking-tight ring-2 mb-2.5 transition-transform duration-200 group-hover:scale-105 font-mono',
                              badgeTone
                            )}
                          >
                            {codePrefix}
                          </div>
                          <h3 className="font-bold text-[13.5px] leading-snug text-[#14182E] dark:text-[#F1F5F9] group-hover:text-[#4F46E5] dark:group-hover:text-indigo-400 transition-colors line-clamp-1 w-full">
                            {sub.title}
                          </h3>
                          <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] mt-0.5 truncate w-full">
                            {sub.grade} · {totalMarks} Marks Total
                          </p>
                        </div>

                        {/* Structured Unboxed Metadata */}
                        <div className="mt-auto pt-2.5 border-t border-[#EFF3FA] dark:border-[#222842] space-y-1.5 text-[11px] w-full">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#64748B] dark:text-[#94A3B8] shrink-0">Theory</span>
                            <span className="font-mono tabular-nums font-semibold text-[#14182E] dark:text-[#F1F5F9]">
                              {sub.theory}m
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#64748B] dark:text-[#94A3B8] shrink-0">Practical</span>
                            <span
                              className={cn(
                                'font-mono tabular-nums font-semibold flex items-center gap-1',
                                sub.practical > 0
                                  ? 'text-teal-600 dark:text-teal-400'
                                  : 'text-[#64748B] dark:text-[#94A3B8]'
                              )}
                            >
                              {sub.practical > 0 && <FlaskConical className="w-2.5 h-2.5 shrink-0" />}
                              {sub.practical > 0 ? `${sub.practical}m Lab` : '0m'}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[#64748B] dark:text-[#94A3B8] shrink-0">Textbook</span>
                            <span className="font-medium text-[#475569] dark:text-[#CBD5E1] truncate text-right">
                              {sub.book}
                            </span>
                          </div>
                        </div>
                      </button>

                      {/* Compact Footer */}
                      <div className="px-3 py-2 bg-[#F8FAFC] dark:bg-[#1B2036]/75 border-t border-[#EFF3FA] dark:border-[#222842] flex items-center justify-between gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedSubject(sub)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#4F46E5] dark:text-indigo-400 hover:underline cursor-pointer py-0.5 whitespace-nowrap shrink-0"
                        >
                          <Eye className="w-3 h-3 shrink-0" />
                          <span>View Syllabus</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onNavigate('question-bank')}
                          className="p-1 text-[#64748B] dark:text-[#94A3B8] hover:text-[#4F46E5] dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-500/15 rounded-lg transition cursor-pointer"
                          title="Open Question Bank"
                          aria-label={`Open Question Bank for ${sub.title}`}
                        >
                          <FileText className="w-3.5 h-3.5" />
                        </button>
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
                          onClick={() => setCurriculumSort('code_asc')}
                          className="inline-flex items-center gap-1 hover:text-[#14182E] dark:hover:text-white cursor-pointer"
                        >
                          <span>Subject Code</span>
                          <ArrowUpDown className="w-3 h-3 opacity-60" />
                        </button>
                      </th>
                      <th className="px-3.5 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setCurriculumSort('title_asc')}
                          className="inline-flex items-center gap-1 hover:text-[#14182E] dark:hover:text-white cursor-pointer"
                        >
                          <span>Subject Title</span>
                          <ArrowUpDown className="w-3 h-3 opacity-60" />
                        </button>
                      </th>
                      <th className="px-3.5 whitespace-nowrap">Grade</th>
                      <th className="px-3.5 text-right whitespace-nowrap">Theory Marks</th>
                      <th className="px-3.5 text-right whitespace-nowrap">Practical / Lab</th>
                      <th className="px-3.5 whitespace-nowrap">Prescribed Textbook</th>
                      <th className="px-3.5 text-right whitespace-nowrap">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCurriculum.map((sub, idx) => {
                      const codePrefix = sub.code.split('-')[0] || sub.code;
                      const badgeTone = SUBJECT_BADGE_TONES[idx % SUBJECT_BADGE_TONES.length];

                      return (
                        <tr
                          key={sub.code}
                          onClick={() => setSelectedSubject(sub)}
                          className="group cursor-pointer"
                        >
                          <td className="px-3.5 py-3 font-mono font-bold text-[#4F46E5] dark:text-[#818CF8] whitespace-nowrap">
                            <div className="flex items-center gap-2.5">
                              <span
                                className={cn(
                                  'w-8 h-8 rounded-full flex items-center justify-center font-bold text-[11px] ring-2 shrink-0',
                                  badgeTone
                                )}
                              >
                                {codePrefix}
                              </span>
                              <span>{sub.code}</span>
                            </div>
                          </td>
                          <td className="px-3 py-3 font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">
                            {sub.title}
                          </td>
                          <td className="px-3 py-3 text-[#6B7280] dark:text-[#9CA3AF] whitespace-nowrap">
                            {sub.grade}
                          </td>
                          <td className="px-3 py-3 text-right font-mono tabular-nums text-[#1E1B2E] dark:text-[#F3F4F6] whitespace-nowrap">
                            {sub.theory}m
                          </td>
                          <td className="px-3 py-3 text-right font-mono tabular-nums text-[#6B7280] dark:text-[#9CA3AF] whitespace-nowrap">
                            {sub.practical}m
                          </td>
                          <td className="px-3 py-3 text-[#6B7280] dark:text-[#9CA3AF] max-w-[260px] truncate">
                            {sub.book}
                          </td>
                          <td className="px-3 py-3 text-right whitespace-nowrap" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                onClick={() => setSelectedSubject(sub)}
                                className="p-1.5 text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#4F46E5] dark:hover:text-[#818CF8] hover:bg-[#EEF2FF] dark:hover:bg-indigo-500/15 rounded-md transition cursor-pointer"
                                title="View Subject Syllabus & Allocations"
                                aria-label={`View ${sub.title}`}
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onNavigate('question-bank')}
                                className="p-1.5 text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#4F46E5] dark:hover:text-[#818CF8] hover:bg-[#EEF2FF] dark:hover:bg-indigo-500/15 rounded-md transition cursor-pointer"
                                title="Open Question Bank"
                                aria-label={`Open Question Bank for ${sub.title}`}
                              >
                                <FileText className="w-4 h-4" />
                              </button>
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
      )}

      {/* VIEW 3: Scheduled Exams */}
      {activeMode === 'exams' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              { title: 'SSC-II Mid-Term Physics 2026', date: 'March 18, 2026', time: '09:00 - 11:30 AM', venue: 'Main Examination Hall', status: 'Paper Ready' },
              { title: 'SSC-II Chemistry Mid-Term 2026', date: 'March 20, 2026', time: '09:00 - 11:30 AM', venue: 'Main Examination Hall', status: 'Paper Ready' },
              { title: 'SSC-II Mathematics Mid-Term 2026', date: 'March 23, 2026', time: '09:00 - 12:00 PM', venue: 'Main Examination Hall', status: 'In Review' },
            ].map((ex) => (
              <Card key={ex.title}>
                <CardHeader className="pb-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 px-2 py-0.5 rounded font-bold">
                      {ex.status}
                    </span>
                    <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">{ex.date}</span>
                  </div>
                  <CardTitle className="text-sm mt-1">{ex.title}</CardTitle>
                  <CardDescription>{ex.venue} · {ex.time}</CardDescription>
                </CardHeader>
                <CardContent className="flex justify-between items-center pt-2">
                  <span className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">114 Registered</span>
                  <Button size="sm" variant="outline" onClick={() => onNavigate('paper-assembly')}>
                    Preview Paper
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* VIEW 4: Marks Entry */}
      {activeMode === 'marks-entry' && (
        <Card>
          <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3">
            <div>
              <CardTitle className="text-sm">Grade 10-A Physics Mid-Term Marks Entry</CardTitle>
              <CardDescription>Total Marks: 75 · Passing Threshold: 25 (33%)</CardDescription>
            </div>
            <Button size="sm" onClick={handleSaveMarks} icon={<CheckCircle2 className="w-3.5 h-3.5" />}>
              Save Marks Ledger
            </Button>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="sp-data-table w-full text-xs text-left">
                <thead>
                  <tr>
                    <th className="p-3">Roll #</th>
                    <th className="p-3">Student Name</th>
                    <th className="p-3">Class</th>
                    <th className="p-3 text-right">Max Marks</th>
                    <th className="p-3 text-center">Score Input (0–75)</th>
                    <th className="p-3 text-center">Grade</th>
                  </tr>
                </thead>
                <tbody>
                  {mockStudents.slice(0, 4).map((s) => {
                    const score = marksData[s.id] ?? 60;
                    const pct = (score / 75) * 100;
                    const grade = pct >= 80 ? 'A+' : pct >= 70 ? 'A' : pct >= 60 ? 'B' : 'C';
                    return (
                      <tr key={s.id}>
                        <td className="p-3 font-mono tabular-nums font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">{s.rollNo}</td>
                        <td className="p-3 font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">{s.name}</td>
                        <td className="p-3 text-[#6B7280] dark:text-[#9CA3AF]">{s.class} ({s.section})</td>
                        <td className="p-3 text-right font-mono tabular-nums text-[#6B7280] dark:text-[#9CA3AF]">75</td>
                        <td className="p-3 text-center">
                          <input
                            type="number"
                            min={0}
                            max={75}
                            value={score}
                            onChange={(e) => handleUpdateMark(s.id, Number(e.target.value))}
                            className="w-20 h-8 px-2 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded font-mono tabular-nums font-bold text-center text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:border-[#4F46E5]"
                          />
                        </td>
                        <td className="p-3 text-center font-bold text-[#059669] dark:text-emerald-400">{grade}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Curriculum Subject Detail Modal */}
      <Modal
        isOpen={Boolean(selectedSubject)}
        onClose={() => setSelectedSubject(null)}
        title={selectedSubject ? `${selectedSubject.title} (${selectedSubject.code})` : ''}
        description={
          selectedSubject
            ? `${selectedSubject.grade} · ${activeSchool.board || 'Federal Board (FBISE)'} Curriculum Standard`
            : ''
        }
        maxWidth="md"
      >
        {selectedSubject && (
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
                <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-[#94A3B8] block">
                  Theory
                </span>
                <span className="text-base font-bold font-mono tabular-nums text-[#14182E] dark:text-[#F1F5F9] mt-0.5 block">
                  {selectedSubject.theory} Marks
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
                <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-[#94A3B8] block">
                  Practical / Lab
                </span>
                <span className="text-base font-bold font-mono tabular-nums text-teal-600 dark:text-teal-400 mt-0.5 block">
                  {selectedSubject.practical} Marks
                </span>
              </div>
              <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47]">
                <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-[#94A3B8] block">
                  Total Marks
                </span>
                <span className="text-base font-bold font-mono tabular-nums text-[#4F46E5] dark:text-indigo-400 mt-0.5 block">
                  {selectedSubject.theory + selectedSubject.practical} Marks
                </span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-[#F8FAFC] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] space-y-1">
              <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-[#94A3B8] block">
                Prescribed Textbook
              </span>
              <p className="font-semibold text-[#14182E] dark:text-[#F1F5F9]">
                {selectedSubject.book}
              </p>
            </div>

            {(() => {
              const assigned = getMatchingAssignments(selectedSubject.title);
              return (
                <div className="space-y-1.5">
                  <span className="text-[10px] uppercase font-bold text-[#64748B] dark:text-[#94A3B8] block">
                    Active Section Allocations ({assigned.length})
                  </span>
                  {assigned.length === 0 ? (
                    <p className="text-[#64748B] dark:text-[#94A3B8]">
                      No live teacher assignments mapped yet for this subject.
                    </p>
                  ) : (
                    <div className="divide-y divide-[#E2E8F0] dark:divide-[#262C47] rounded-xl border border-[#E2E8F0] dark:border-[#262C47] overflow-hidden">
                      {assigned.slice(0, 4).map((asg) => (
                        <div
                          key={asg.id}
                          className="px-3 py-2 flex items-center justify-between gap-2 bg-white dark:bg-[#171B30]"
                        >
                          <span className="font-semibold text-[#14182E] dark:text-[#F1F5F9]">
                            {asg.className} ({asg.section})
                          </span>
                          <span className="text-[#4F46E5] dark:text-indigo-400 font-medium">
                            {asg.teacherName}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-[#E2E8F0] dark:border-[#262C47]">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedSubject(null);
                  onNavigate('study-material');
                }}
              >
                Textbooks & Study Material
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => {
                  setSelectedSubject(null);
                  onNavigate('question-bank');
                }}
              >
                Open Question Bank
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
