import React, { useState } from 'react';
import {
  CalendarDays,
  Clock,
  Filter,
  Printer,
  Sparkles,
  Eye,
  Edit2,
  Trash2,
  Layers,
  MapPin,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  FileText,
  Monitor,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SearchInput } from '../../components/ui/SearchInput';
import { Modal } from '../../components/ui/Modal';
import { Examination, ExaminationScheduleItem, GeneratedQuestionPaper } from '../../types';
import { useSchoolData } from '../../context/SchoolDataContext';

interface ExaminationScheduleViewProps {
  currentRole?: string;
  onGeneratePaperForSchedule: (exam: Examination, schedule: ExaminationScheduleItem) => void;
  onReviewPaper: (paper: GeneratedQuestionPaper) => void;
  onCreateNewExam: () => void;
}

export const ExaminationScheduleView: React.FC<ExaminationScheduleViewProps> = ({
  currentRole = 'school-admin',
  onGeneratePaperForSchedule,
  onReviewPaper,
  onCreateNewExam,
}) => {
  const isStudent = currentRole === 'student';
  const {
    activeSchool,
    examinations,
    generatedPapers,
    updateExamination,
    deleteExamination,
  } = useSchoolData();

  const [activeView, setActiveView] = useState<'list' | 'calendar'>('list');
  const [selectedExamId, setSelectedExamId] = useState<string>('all');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [modeFilter, setModeFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Editing state
  const [editingSchedule, setEditingSchedule] = useState<{
    examId: string;
    schedule: ExaminationScheduleItem;
  } | null>(null);

  // Extract all individual schedule items across exams
  const allSchedules = examinations.flatMap((exam) =>
    exam.schedules.map((sch) => ({
      ...sch,
      examName: exam.name,
      examType: exam.type,
      examId: exam.id,
      session: exam.academicSession,
    }))
  );

  // Filtered schedules
  const filteredSchedules = allSchedules.filter((item) => {
    if (selectedExamId !== 'all' && item.examId !== selectedExamId) return false;
    if (classFilter !== 'all' && !item.className.toLowerCase().includes(classFilter.toLowerCase())) return false;
    if (modeFilter !== 'all' && item.mode !== modeFilter) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const match =
        item.subjectName.toLowerCase().includes(q) ||
        item.className.toLowerCase().includes(q) ||
        item.examName.toLowerCase().includes(q) ||
        (item.invigilatorName && item.invigilatorName.toLowerCase().includes(q)) ||
        (item.roomNumber && item.roomNumber.toLowerCase().includes(q));
      if (!match) return false;
    }
    return true;
  });

  const handlePrintDateSheet = () => {
    window.print();
  };

  const handleSaveScheduleEdit = () => {
    if (!editingSchedule) return;
    const { examId, schedule } = editingSchedule;
    const exam = examinations.find((e) => e.id === examId);
    if (!exam) return;

    const updatedSchedules = exam.schedules.map((s) => (s.id === schedule.id ? schedule : s));
    updateExamination(examId, { schedules: updatedSchedules });
    setEditingSchedule(null);
  };

  return (
    <div className="space-y-4">
      {/* Top Header & View Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2.5 border-b border-[#E5E7EB] dark:border-[#2D2A45]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1E1B2E] dark:text-[#F3F4F6]">
              Examination Timetable & Calendar
            </h1>
            <span className="text-xs font-semibold text-[#4F46E5] dark:text-[#818CF8] bg-[#EEF2FF] dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 px-2 py-0.5 rounded">
              Active Session: {activeSchool.academicSession || '2026–2027'}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
            Monitor class examination schedules, invigilation rosters, hall allocations, and question paper readiness.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* View Toggle */}
          <div className="flex items-center gap-1 bg-[#F3F4F6] dark:bg-[#221F35] p-1 rounded-lg text-xs">
            <button
              onClick={() => setActiveView('list')}
              className={`px-3 py-1.5 rounded-md font-semibold transition cursor-pointer ${
                activeView === 'list'
                  ? 'bg-white dark:bg-[#181627] text-[#1E1B2E] dark:text-[#F3F4F6] shadow-xs'
                  : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6]'
              }`}
            >
              List Timetable
            </button>
            <button
              onClick={() => setActiveView('calendar')}
              className={`px-3 py-1.5 rounded-md font-semibold transition cursor-pointer ${
                activeView === 'calendar'
                  ? 'bg-white dark:bg-[#181627] text-[#1E1B2E] dark:text-[#F3F4F6] shadow-xs'
                  : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6]'
              }`}
            >
              Calendar Grid
            </button>
          </div>

          <Button
            size="sm"
            variant="outline"
            icon={<Printer className="w-3.5 h-3.5" />}
            onClick={handlePrintDateSheet}
          >
            Print Date Sheet
          </Button>

          {!isStudent && (
            <Button
              size="sm"
              icon={<CalendarDays className="w-3.5 h-3.5" />}
              onClick={onCreateNewExam}
            >
              Create Examination
            </Button>
          )}
        </div>
      </div>

      {/* Filter Ribbon */}
      <Card>
        <CardContent className="p-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            {/* Search */}
            <div className="min-w-0">
              <SearchInput
                placeholder="Search subject, room, teacher..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onClear={() => setSearchQuery('')}
              />
            </div>

            {/* Exam Series */}
            <div>
              <select
                value={selectedExamId}
                onChange={(e) => setSelectedExamId(e.target.value)}
                className="w-full h-9 px-2.5 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
              >
                <option value="all">All Examination Series</option>
                {examinations.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name} ({ex.type})
                  </option>
                ))}
              </select>
            </div>

            {/* Class Filter */}
            <div>
              <select
                value={classFilter}
                onChange={(e) => setClassFilter(e.target.value)}
                className="w-full h-9 px-2.5 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
              >
                <option value="all">All Grades & Cohorts</option>
                <option value="Grade 9">Grade 9</option>
                <option value="Grade 10">Grade 10</option>
                <option value="Grade 11">Grade 11</option>
              </select>
            </div>

            {/* Mode Filter */}
            <div>
              <select
                value={modeFilter}
                onChange={(e) => setModeFilter(e.target.value)}
                className="w-full h-9 px-2.5 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
              >
                <option value="all">All Modes (Online & Offline)</option>
                <option value="Offline">Offline Classroom (Print Paper)</option>
                <option value="Online">Online Digital (Portal Attempt)</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Main Content Area */}
      {activeView === 'list' ? (
        <Card>
          <CardHeader className="bg-[#F8F9FC] dark:bg-[#221F35] border-b border-[#E5E7EB] dark:border-[#2D2A45] py-3 rounded-t-xl">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm">Scheduled Subject Examinations</CardTitle>
                <CardDescription>
                  Showing {filteredSchedules.length} examination slots across {examinations.length} series
                </CardDescription>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="sp-data-table w-full text-xs text-left">
                <thead>
                  <tr>
                    <th className="p-3.5">Date & Time</th>
                    <th className="p-3.5">Class & Section</th>
                    <th className="p-3.5">Subject</th>
                    <th className="p-3.5">Mode & Venue</th>
                    <th className="p-3.5">Invigilator</th>
                    <th className="p-3.5">Total Marks</th>
                    <th className="p-3.5">Paper Readiness</th>
                    <th className="p-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredSchedules.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="p-8 text-center text-[#6B7280] dark:text-[#9CA3AF]">
                        <CalendarDays className="w-8 h-8 text-[#D1D5DB] dark:text-[#3D395C] mx-auto mb-2" />
                        No examination slots match the selected filters.
                      </td>
                    </tr>
                  ) : (
                    filteredSchedules.map((item) => {
                      const associatedPaper = generatedPapers.find(
                        (p) =>
                          p.id === item.paperId ||
                          (p.examinationId === item.examId &&
                            p.className === item.className &&
                            p.subjectName.toLowerCase() === item.subjectName.toLowerCase())
                      );

                      const readinessStatus = associatedPaper
                        ? associatedPaper.status
                        : item.paperStatus || 'Not Generated';

                      return (
                        <tr key={item.id}>
                          {/* Date & Time */}
                          <td className="p-3.5">
                            <span className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6] block font-mono tabular-nums">
                              {item.date}
                            </span>
                            <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-mono tabular-nums block">
                              {item.startTime} – {item.endTime} ({item.durationMinutes}m)
                            </span>
                          </td>

                          {/* Class */}
                          <td className="p-3.5">
                            <span className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6] block">
                              {item.className}
                            </span>
                            <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] block">
                              {item.section} · {item.examName}
                            </span>
                          </td>

                          {/* Subject */}
                          <td className="p-3.5">
                            <span className="font-bold text-[#4F46E5] dark:text-[#818CF8] text-xs block">
                              {item.subjectName}
                            </span>
                            <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] block font-mono tabular-nums">
                              Passing: {item.passingMarks} Marks
                            </span>
                          </td>

                          {/* Mode & Venue */}
                          <td className="p-3.5">
                            <span
                              className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full mb-1 ${
                                item.mode === 'Online'
                                  ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                  : 'bg-[#EEF2FF] dark:bg-indigo-500/15 text-[#4F46E5] dark:text-[#818CF8]'
                              }`}
                            >
                              {item.mode === 'Online' ? (
                                <Monitor className="w-3 h-3" />
                              ) : (
                                <Printer className="w-3 h-3" />
                              )}
                              {item.mode}
                            </span>
                            <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-medium block">
                              {item.roomNumber || 'Room TBA'}
                            </span>
                          </td>

                          {/* Invigilator */}
                          <td className="p-3.5">
                            <span className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] block">
                              {item.invigilatorName || item.teacherName || 'Faculty Unassigned'}
                            </span>
                          </td>

                          {/* Marks */}
                          <td className="p-3.5 font-mono font-bold tabular-nums text-[#1E1B2E] dark:text-[#F3F4F6]">
                            {item.totalMarks}
                          </td>

                          {/* Paper Readiness */}
                          <td className="p-3.5">
                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider inline-block ${
                                readinessStatus === 'Approved' || readinessStatus === 'Published'
                                  ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                                  : readinessStatus === 'Draft' || readinessStatus === 'Pending Approval'
                                  ? 'bg-[#EEF2FF] dark:bg-indigo-500/15 text-[#4F46E5] dark:text-[#818CF8] border border-indigo-200 dark:border-indigo-500/30'
                                  : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30'
                              }`}
                            >
                              {readinessStatus}
                            </span>
                          </td>

                          {/* Actions */}
                          <td className="p-3.5 text-right space-x-1 whitespace-nowrap">
                            {isStudent ? (
                              <span className="text-[11px] font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                                {item.mode === 'Online' ? 'Portal Attempt' : 'Exam Hall'}
                              </span>
                            ) : (
                              <>
                                {associatedPaper ? (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    icon={<Eye className="w-3 h-3" />}
                                    onClick={() => onReviewPaper(associatedPaper)}
                                  >
                                    View Paper
                                  </Button>
                                ) : (
                                  <Button
                                    size="sm"
                                    icon={<Sparkles className="w-3 h-3" />}
                                    onClick={() => {
                                      const parentExam = examinations.find((e) => e.id === item.examId);
                                      if (parentExam) onGeneratePaperForSchedule(parentExam, item);
                                    }}
                                  >
                                    Generate AI Paper
                                  </Button>
                                )}

                                <Button
                                  size="sm"
                                  variant="ghost"
                                  icon={<Edit2 className="w-3 h-3" />}
                                  onClick={() =>
                                    setEditingSchedule({
                                      examId: item.examId,
                                      schedule: item,
                                    })
                                  }
                                />
                              </>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      ) : (
        // Calendar View
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSchedules.map((item) => (
            <Card key={item.id} className="border-t-4 border-t-[#4F46E5]">
              <CardContent className="p-4 space-y-3 text-xs">
                <div className="flex justify-between items-start gap-2">
                  <div>
                    <span className="font-bold text-sm text-[#1E1B2E] dark:text-[#F3F4F6] block">{item.subjectName}</span>
                    <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-semibold">{item.className} ({item.section})</span>
                  </div>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase shrink-0 ${
                      item.mode === 'Online'
                        ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                        : 'bg-[#EEF2FF] dark:bg-indigo-500/15 text-[#4F46E5] dark:text-[#818CF8]'
                    }`}
                  >
                    {item.mode}
                  </span>
                </div>

                <div className="space-y-1.5 bg-[#F8F9FC] dark:bg-[#221F35] p-2.5 rounded-lg border border-[#E5E7EB] dark:border-[#2D2A45]">
                  <div className="flex items-center gap-2 text-[#1E1B2E] dark:text-[#F3F4F6]">
                    <CalendarDays className="w-3.5 h-3.5 text-[#4F46E5] dark:text-[#818CF8] shrink-0" />
                    <span className="font-mono font-bold tabular-nums">{item.date}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[#6B7280] dark:text-[#9CA3AF]">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-mono tabular-nums">{item.startTime} – {item.endTime} ({item.durationMinutes} mins)</span>
                  </div>
                  <div className="flex items-center gap-2 text-[#6B7280] dark:text-[#9CA3AF]">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>{item.roomNumber || 'Room 101'}</span>
                  </div>
                  <div className="flex items-center gap-2 text-[#6B7280] dark:text-[#9CA3AF]">
                    <UserCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>Invigilator: {item.invigilatorName || 'Prof. Kamran'}</span>
                  </div>
                </div>

                <div className="flex justify-between items-center pt-2 border-t border-[#E5E7EB] dark:border-[#2D2A45]">
                  <span className="font-mono font-bold tabular-nums text-[#1E1B2E] dark:text-[#F3F4F6] text-xs">
                    {item.totalMarks} Marks (Pass: {item.passingMarks})
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    icon={<Sparkles className="w-3 h-3" />}
                    onClick={() => {
                      const parentExam = examinations.find((e) => e.id === item.examId);
                      if (parentExam) onGeneratePaperForSchedule(parentExam, item);
                    }}
                  >
                    AI Paper
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Edit Schedule Modal */}
      {editingSchedule && (
        <Modal
          isOpen={true}
          onClose={() => setEditingSchedule(null)}
          title={`Reschedule ${editingSchedule.schedule.subjectName}`}
          description={`Update date, timeslot, hall, and assigned faculty for ${editingSchedule.schedule.className} (${editingSchedule.schedule.section}).`}
          maxWidth="md"
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Date</label>
                <input
                  type="date"
                  value={editingSchedule.schedule.date}
                  onChange={(e) =>
                    setEditingSchedule({
                      ...editingSchedule,
                      schedule: { ...editingSchedule.schedule, date: e.target.value },
                    })
                  }
                  className="w-full p-2 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Exam Mode</label>
                <select
                  value={editingSchedule.schedule.mode}
                  onChange={(e) =>
                    setEditingSchedule({
                      ...editingSchedule,
                      schedule: { ...editingSchedule.schedule, mode: e.target.value as any },
                    })
                  }
                  className="w-full p-2 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs"
                >
                  <option value="Offline">Offline</option>
                  <option value="Online">Online</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Start Time</label>
                <input
                  type="text"
                  value={editingSchedule.schedule.startTime}
                  onChange={(e) =>
                    setEditingSchedule({
                      ...editingSchedule,
                      schedule: { ...editingSchedule.schedule, startTime: e.target.value },
                    })
                  }
                  className="w-full p-2 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono"
                />
              </div>
              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">End Time</label>
                <input
                  type="text"
                  value={editingSchedule.schedule.endTime}
                  onChange={(e) =>
                    setEditingSchedule({
                      ...editingSchedule,
                      schedule: { ...editingSchedule.schedule, endTime: e.target.value },
                    })
                  }
                  className="w-full p-2 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Room / Hall</label>
                <input
                  type="text"
                  value={editingSchedule.schedule.roomNumber || ''}
                  onChange={(e) =>
                    setEditingSchedule({
                      ...editingSchedule,
                      schedule: { ...editingSchedule.schedule, roomNumber: e.target.value },
                    })
                  }
                  className="w-full p-2 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs"
                />
              </div>
              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Invigilator</label>
                <input
                  type="text"
                  value={editingSchedule.schedule.invigilatorName || ''}
                  onChange={(e) =>
                    setEditingSchedule({
                      ...editingSchedule,
                      schedule: { ...editingSchedule.schedule, invigilatorName: e.target.value },
                    })
                  }
                  className="w-full p-2 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-[#E5E7EB] dark:border-[#2D2A45]">
              <Button variant="outline" size="sm" onClick={() => setEditingSchedule(null)}>
                Cancel
              </Button>
              <Button size="sm" onClick={handleSaveScheduleEdit}>
                Save Timetable Changes
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
