import React, { useState } from 'react';
import {
  CalendarDays,
  Layers,
  Clock,
  Plus,
  Trash2,
  AlertTriangle,
  CheckCircle2,
  FileText,
  UserCheck,
  Building,
  Monitor,
  Printer,
  ChevronRight,
  ShieldAlert,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import {
  Examination,
  ExaminationScheduleItem,
  ExamType,
  ExamMode,
} from '../../types';
import { useSchoolData } from '../../context/SchoolDataContext';

interface CreateExaminationFormProps {
  onSuccess: (exam: Examination) => void;
  onCancel: () => void;
}

export const CreateExaminationForm: React.FC<CreateExaminationFormProps> = ({
  onSuccess,
  onCancel,
}) => {
  const { activeSchool, classes, teachers, addExamination, showToast } = useSchoolData();

  // Section A: Basic Exam Info
  const [name, setName] = useState('Midterm Examination 2026–2027');
  const [type, setType] = useState<ExamType>('Midterm Examination');
  const [academicSession, setAcademicSession] = useState(activeSchool.academicSession || '2026–2027');
  const [description, setDescription] = useState(
    'Comprehensive semester evaluation covering coursework taught during the first term.'
  );
  const [startDate, setStartDate] = useState('2026-11-20');
  const [endDate, setEndDate] = useState('2026-11-28');
  const [status, setStatus] = useState<'Scheduled' | 'Draft'>('Scheduled');

  // Section B: Class selection
  const [selectedClasses, setSelectedClasses] = useState<string[]>([
    'Grade 9 (Section A)',
    'Grade 9 (Section B)',
    'Grade 10 (Section A)',
  ]);

  // Section C: Examination Mode
  const [mode, setMode] = useState<ExamMode>('Hybrid');

  // Section D: Subject & Schedule Matrix
  const [schedules, setSchedules] = useState<Omit<ExaminationScheduleItem, 'id' | 'examinationId'>[]>([
    {
      classId: 'cls-9a',
      className: 'Grade 9',
      section: 'Section A',
      subjectId: 'sub-phy-9',
      subjectName: 'Physics',
      date: '2026-11-20',
      startTime: '09:00 AM',
      endTime: '11:00 AM',
      durationMinutes: 120,
      totalMarks: 50,
      passingMarks: 20,
      teacherId: teachers[0]?.id || 'tch-1',
      teacherName: teachers[0]?.name || 'Prof. Muhammad Kamran',
      invigilatorName: teachers[0]?.name || 'Prof. Muhammad Kamran',
      roomNumber: 'Hall 101',
      mode: 'Offline',
      paperStatus: 'Not Generated',
    },
    {
      classId: 'cls-9a',
      className: 'Grade 9',
      section: 'Section A',
      subjectId: 'sub-mth-9',
      subjectName: 'Mathematics',
      date: '2026-11-21',
      startTime: '09:00 AM',
      endTime: '11:00 AM',
      durationMinutes: 120,
      totalMarks: 50,
      passingMarks: 20,
      teacherId: teachers[2]?.id || 'tch-3',
      teacherName: teachers[2]?.name || 'Ms. Rabia Sultana',
      invigilatorName: teachers[2]?.name || 'Ms. Rabia Sultana',
      roomNumber: 'Hall 102',
      mode: 'Offline',
      paperStatus: 'Not Generated',
    },
    {
      classId: 'cls-9a',
      className: 'Grade 9',
      section: 'Section A',
      subjectId: 'sub-cs-9',
      subjectName: 'Computer Science',
      date: '2026-11-22',
      startTime: '10:00 AM',
      endTime: '11:30 AM',
      durationMinutes: 90,
      totalMarks: 40,
      passingMarks: 16,
      teacherId: teachers[3]?.id || 'tch-4',
      teacherName: teachers[3]?.name || 'Engr. Bilal Aslam',
      invigilatorName: teachers[3]?.name || 'Engr. Bilal Aslam',
      roomNumber: 'Computer Lab 2',
      mode: 'Online',
      paperStatus: 'Not Generated',
    },
  ]);

  // Conflict state
  const [conflictWarning, setConflictWarning] = useState<string | null>(null);

  const availableClassOptions = classes.map((c) => `${c.name} (${c.section})`);

  const toggleClass = (clsName: string) => {
    setSelectedClasses((prev) =>
      prev.includes(clsName) ? prev.filter((c) => c !== clsName) : [...prev, clsName]
    );
  };

  const handleAddScheduleRow = () => {
    const firstClass = classes[0] || { id: 'cls-9a', name: 'Grade 9', section: 'Section A', subjects: ['General Science'] };
    const newRow: Omit<ExaminationScheduleItem, 'id' | 'examinationId'> = {
      classId: firstClass.id,
      className: firstClass.name,
      section: firstClass.section,
      subjectId: `sub-${Date.now()}`,
      subjectName: firstClass.subjects[0] || 'General Science',
      date: startDate,
      startTime: '09:00 AM',
      endTime: '11:00 AM',
      durationMinutes: 120,
      totalMarks: 50,
      passingMarks: 20,
      teacherId: teachers[0]?.id || 'tch-1',
      teacherName: teachers[0]?.name || 'Faculty Member',
      invigilatorName: teachers[0]?.name || 'Faculty Member',
      roomNumber: 'Hall 101',
      mode: 'Offline',
      paperStatus: 'Not Generated',
    };
    setSchedules([...schedules, newRow]);
  };

  const handleRemoveScheduleRow = (index: number) => {
    setSchedules(schedules.filter((_, i) => i !== index));
  };

  const handleUpdateScheduleRow = (index: number, updates: Partial<ExaminationScheduleItem>) => {
    const updated = [...schedules];
    updated[index] = { ...updated[index], ...updates };
    setSchedules(updated);

    // Validate conflicts
    checkForConflicts(updated);
  };

  const checkForConflicts = (items: typeof schedules) => {
    // Check overlapping dates and times for same class or same invigilator
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        if (a.date === b.date && a.startTime === b.startTime) {
          if (a.className === b.className && a.section === b.section) {
            setConflictWarning(
              `Schedule Conflict: ${a.className} (${a.section}) has two examinations scheduled simultaneously on ${a.date} at ${a.startTime} (${a.subjectName} and ${b.subjectName}).`
            );
            return;
          }
          if (a.invigilatorName && b.invigilatorName && a.invigilatorName === b.invigilatorName) {
            setConflictWarning(
              `Invigilator Conflict: ${a.invigilatorName} is double-booked for two separate examinations on ${a.date} at ${a.startTime}.`
            );
            return;
          }
        }
      }
    }
    setConflictWarning(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (schedules.length === 0) {
      showToast({
        type: 'warning',
        message: 'Schedule required',
        description: 'Please add at least one subject examination to the schedule.',
      });
      return;
    }

    const examData = {
      schoolId: activeSchool.id,
      name,
      type,
      academicSession,
      description,
      startDate,
      endDate,
      status,
      classes: selectedClasses,
      mode,
      schedules: schedules.map((s, idx) => ({
        ...s,
        id: `sch-item-${Date.now()}-${idx}`,
        examinationId: '',
      })),
    };

    const res = addExamination(examData);
    if (res.success && res.exam) {
      onSuccess(res.exam);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-xs">
      {/* Top Banner Notice */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2.5 border-b border-[#E5E7EB] dark:border-[#2D2A45]">
        <div>
          <h2 className="text-lg font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">Create Examination Master</h2>
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
            Configure multi-class examination schedules, invigilation duties, halls, and assessment modes.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit" size="sm" icon={<CalendarDays className="w-3.5 h-3.5" />}>
            Create & Save Examination
          </Button>
        </div>
      </div>

      {conflictWarning && (
        <div className="p-3 bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-lg flex items-start gap-2.5 text-xs text-rose-800 dark:text-rose-200">
          <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
          <div className="flex-1">
            <span className="font-bold">Schedule Conflict Detected: </span>
            {conflictWarning}
            <span className="block text-[11px] text-rose-700 dark:text-rose-300 mt-0.5">
              Please adjust timings or invigilators to ensure seamless physical hall operations.
            </span>
          </div>
        </div>
      )}

      {/* Section A: Basic Examination Information */}
      <Card>
        <CardHeader className="bg-[#F8F9FC] dark:bg-[#221F35] border-b border-[#E5E7EB] dark:border-[#2D2A45] py-3 rounded-t-xl">
          <CardTitle className="text-sm flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-[#4F46E5] dark:text-[#818CF8]" />
            Section A: Basic Examination Information
          </CardTitle>
          <CardDescription>Official examination name, category, and evaluation duration</CardDescription>
        </CardHeader>
        <CardContent className="p-4 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Examination Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Midterm Examination 2026–2027"
                className="w-full p-2 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Examination Type *</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as ExamType)}
                className="w-full p-2 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
              >
                <option value="Monthly Test">Monthly Test</option>
                <option value="Weekly Test">Weekly Test</option>
                <option value="Midterm Examination">Midterm Examination</option>
                <option value="Final Examination">Final Examination</option>
                <option value="Annual Examination">Annual Examination</option>
                <option value="Mock Examination">Mock Examination</option>
                <option value="Practice Test">Practice Test</option>
                <option value="Custom Examination">Custom Examination</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Academic Session *</label>
              <input
                type="text"
                required
                value={academicSession}
                onChange={(e) => setAcademicSession(e.target.value)}
                className="w-full p-2 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Start Date *</label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  if (endDate < e.target.value) setEndDate(e.target.value);
                }}
                className="w-full p-2 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
              />
            </div>

            <div>
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">End Date *</label>
              <input
                type="date"
                required
                min={startDate}
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full p-2 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Description / Instructions</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Guidelines for students, teachers, and examination coordinators..."
              className="w-full p-2 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
            />
          </div>
        </CardContent>
      </Card>

      {/* Section B: Participating Classes & Sections */}
      <Card>
        <CardHeader className="bg-[#F8F9FC] dark:bg-[#221F35] border-b border-[#E5E7EB] dark:border-[#2D2A45] py-3 rounded-t-xl">
          <CardTitle className="text-sm flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#4F46E5] dark:text-[#818CF8]" />
            Section B: Participating Classes & Sections
          </CardTitle>
          <CardDescription>Select which cohorts and grades will take part in this examination series</CardDescription>
        </CardHeader>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 xs:grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {availableClassOptions.map((clsName) => {
              const isSelected = selectedClasses.includes(clsName);
              return (
                <button
                  type="button"
                  key={clsName}
                  onClick={() => toggleClass(clsName)}
                  className={`p-2.5 rounded-lg border text-left flex items-center justify-between cursor-pointer transition ${
                    isSelected
                      ? 'bg-[#EEF2FF]/80 dark:bg-indigo-500/15 border-[#4F46E5] dark:border-indigo-400 text-[#1E1B4B] dark:text-indigo-200 font-semibold'
                      : 'bg-[#F8F9FC] dark:bg-[#221F35] border-[#E5E7EB] dark:border-[#2D2A45] text-[#1E1B2E] dark:text-[#F3F4F6] hover:border-[#D1D5DB] dark:hover:border-[#3D395C]'
                  }`}
                >
                  <span>{clsName}</span>
                  {isSelected ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#4F46E5] dark:text-[#818CF8] shrink-0" />
                  ) : (
                    <span className="w-3.5 h-3.5 rounded-full border border-[#D1D5DB] dark:border-[#3D395C] shrink-0"></span>
                  )}
                </button>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Section C: Examination Mode */}
      <Card>
        <CardHeader className="bg-[#F8F9FC] dark:bg-[#221F35] border-b border-[#E5E7EB] dark:border-[#2D2A45] py-3 rounded-t-xl">
          <CardTitle className="text-sm flex items-center gap-2">
            <Monitor className="w-4 h-4 text-[#4F46E5] dark:text-[#818CF8]" />
            Section C: Examination Mode Strategy
          </CardTitle>
          <CardDescription>Configure physical classroom administration or digital student portal testing</CardDescription>
        </CardHeader>
        <CardContent className="p-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div
              onClick={() => setMode('Offline')}
              className={`p-3.5 rounded-xl border cursor-pointer transition ${
                mode === 'Offline'
                  ? 'bg-[#EEF2FF]/80 dark:bg-indigo-500/15 border-[#4F46E5] dark:border-indigo-400 shadow-xs'
                  : 'bg-[#F8F9FC] dark:bg-[#221F35] border-[#E5E7EB] dark:border-[#2D2A45] hover:border-[#D1D5DB] dark:hover:border-[#3D395C]'
              }`}
            >
              <div className="flex items-center gap-2 mb-1.5">
                <Printer className="w-4 h-4 text-[#4F46E5] dark:text-[#818CF8]" />
                <span className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">1. Offline Physical Exam</span>
              </div>
              <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] leading-relaxed">
                Physical classroom sitting. A4 print-ready question paper PDF, printed roll sheets, designated examination halls, and human faculty invigilation.
              </p>
            </div>

            <div
              onClick={() => setMode('Online')}
              className={`p-3.5 rounded-xl border cursor-pointer transition ${
                mode === 'Online'
                  ? 'bg-[#EEF2FF]/80 dark:bg-indigo-500/15 border-[#4F46E5] dark:border-indigo-400 shadow-xs'
                  : 'bg-[#F8F9FC] dark:bg-[#221F35] border-[#E5E7EB] dark:border-[#2D2A45] hover:border-[#D1D5DB] dark:hover:border-[#3D395C]'
              }`}
            >
              <div className="flex items-center gap-2 mb-1.5">
                <Monitor className="w-4 h-4 text-[#059669] dark:text-emerald-400" />
                <span className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">2. Online Digital Exam</span>
              </div>
              <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] leading-relaxed">
                Computerized student portal attempt with live countdown timer, auto-save answers, automatic MCQ grading, and secure single-device access.
              </p>
            </div>

            <div
              onClick={() => setMode('Hybrid')}
              className={`p-3.5 rounded-xl border cursor-pointer transition ${
                mode === 'Hybrid'
                  ? 'bg-[#EEF2FF]/80 dark:bg-indigo-500/15 border-[#4F46E5] dark:border-indigo-400 shadow-xs'
                  : 'bg-[#F8F9FC] dark:bg-[#221F35] border-[#E5E7EB] dark:border-[#2D2A45] hover:border-[#D1D5DB] dark:hover:border-[#3D395C]'
              }`}
            >
              <div className="flex items-center gap-2 mb-1.5">
                <Layers className="w-4 h-4 text-purple-600 dark:text-purple-400" />
                <span className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">3. Hybrid Strategy</span>
              </div>
              <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] leading-relaxed">
                Allows mixed mode: select theoretical subjects (e.g. Physics, Math) for offline paper halls and computer/language tests for online submission.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Section D: Subject & Examination Schedule Matrix */}
      <Card>
        <CardHeader className="bg-[#F8F9FC] dark:bg-[#221F35] border-b border-[#E5E7EB] dark:border-[#2D2A45] py-3 rounded-t-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#4F46E5] dark:text-[#818CF8]" />
                Section D: Subject & Examination Timetable Matrix
              </CardTitle>
              <CardDescription>Configure timetable slots, rooms, teachers, marks, and durations</CardDescription>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={handleAddScheduleRow}
            >
              Add Subject Examination
            </Button>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="sp-data-table w-full text-xs text-left">
              <thead>
                <tr>
                  <th className="p-3">Class & Section</th>
                  <th className="p-3">Subject</th>
                  <th className="p-3">Date</th>
                  <th className="p-3">Timing & Duration</th>
                  <th className="p-3">Marks (Total / Pass)</th>
                  <th className="p-3">Invigilator / Hall</th>
                  <th className="p-3">Mode</th>
                  <th className="p-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {schedules.map((row, idx) => (
                  <tr key={idx}>
                    {/* Class */}
                    <td className="p-2.5">
                      <select
                        value={`${row.className} (${row.section})`}
                        onChange={(e) => {
                          const targetClass = classes.find((c) => `${c.name} (${c.section})` === e.target.value);
                          if (targetClass) {
                            handleUpdateScheduleRow(idx, {
                              classId: targetClass.id,
                              className: targetClass.name,
                              section: targetClass.section,
                              subjectName: targetClass.subjects[0] || 'General Subject',
                            });
                          }
                        }}
                        className="p-1.5 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-md text-xs"
                      >
                        {classes.map((c) => (
                          <option key={c.id} value={`${c.name} (${c.section})`}>
                            {c.name} ({c.section})
                          </option>
                        ))}
                      </select>
                    </td>

                    {/* Subject */}
                    <td className="p-2.5">
                      <input
                        type="text"
                        value={row.subjectName}
                        onChange={(e) => handleUpdateScheduleRow(idx, { subjectName: e.target.value })}
                        className="p-1.5 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-md text-xs w-28 font-medium"
                      />
                    </td>

                    {/* Date */}
                    <td className="p-2.5">
                      <input
                        type="date"
                        value={row.date}
                        min={startDate}
                        max={endDate}
                        onChange={(e) => handleUpdateScheduleRow(idx, { date: e.target.value })}
                        className="p-1.5 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-md text-xs font-mono"
                      />
                    </td>

                    {/* Timing */}
                    <td className="p-2.5 space-y-1">
                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={row.startTime}
                          onChange={(e) => handleUpdateScheduleRow(idx, { startTime: e.target.value })}
                          className="p-1 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded text-[11px] w-20 font-mono"
                        />
                        <span className="text-[#6B7280] dark:text-[#9CA3AF]">–</span>
                        <input
                          type="text"
                          value={row.endTime}
                          onChange={(e) => handleUpdateScheduleRow(idx, { endTime: e.target.value })}
                          className="p-1 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded text-[11px] w-20 font-mono"
                        />
                      </div>
                      <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] font-mono block tabular-nums">
                        Duration: {row.durationMinutes} mins
                      </span>
                    </td>

                    {/* Marks */}
                    <td className="p-2.5">
                      <div className="flex items-center gap-1 font-mono tabular-nums">
                        <input
                          type="number"
                          value={row.totalMarks}
                          onChange={(e) =>
                            handleUpdateScheduleRow(idx, {
                              totalMarks: Number(e.target.value),
                              passingMarks: Math.round(Number(e.target.value) * 0.4),
                            })
                          }
                          className="p-1 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded text-xs w-14 font-bold text-[#4F46E5] dark:text-[#818CF8]"
                        />
                        <span className="text-[#6B7280] dark:text-[#9CA3AF]">/</span>
                        <input
                          type="number"
                          value={row.passingMarks}
                          onChange={(e) => handleUpdateScheduleRow(idx, { passingMarks: Number(e.target.value) })}
                          className="p-1 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded text-xs w-12 text-[#6B7280] dark:text-[#9CA3AF]"
                        />
                      </div>
                    </td>

                    {/* Invigilator & Hall */}
                    <td className="p-2.5 space-y-1">
                      <select
                        value={row.invigilatorName || ''}
                        onChange={(e) =>
                          handleUpdateScheduleRow(idx, {
                            invigilatorName: e.target.value,
                            teacherName: e.target.value,
                          })
                        }
                        className="p-1 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded text-xs w-36"
                      >
                        {teachers.map((t) => (
                          <option key={t.id} value={t.name}>
                            {t.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        placeholder="Hall or Room #"
                        value={row.roomNumber || ''}
                        onChange={(e) => handleUpdateScheduleRow(idx, { roomNumber: e.target.value })}
                        className="p-1 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded text-[11px] w-36 block"
                      />
                    </td>

                    {/* Mode */}
                    <td className="p-2.5">
                      <select
                        value={row.mode}
                        onChange={(e) => handleUpdateScheduleRow(idx, { mode: e.target.value as any })}
                        className={`p-1 border rounded text-xs font-semibold ${
                          row.mode === 'Online'
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-300 dark:border-emerald-500/40 text-emerald-800 dark:text-emerald-300'
                            : 'bg-[#EEF2FF] dark:bg-indigo-500/15 border-indigo-300 dark:border-indigo-500/40 text-[#4F46E5] dark:text-[#818CF8]'
                        }`}
                      >
                        <option value="Offline">Offline</option>
                        <option value="Online">Online</option>
                      </select>
                    </td>

                    {/* Actions */}
                    <td className="p-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleRemoveScheduleRow(idx)}
                        disabled={schedules.length === 1}
                        className="text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#E11D48] dark:hover:text-rose-400 p-1 cursor-pointer transition disabled:opacity-30"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2 pt-2">
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" size="sm" icon={<CalendarDays className="w-3.5 h-3.5" />}>
          Create & Save Examination
        </Button>
      </div>
    </form>
  );
};
