import React, { useState } from 'react';
import {
  PenTool,
  Save,
  CheckCircle2,
  Printer,
  Download,
  AlertCircle,
  Award,
  Filter,
  FileSpreadsheet,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { SearchInput } from '../../components/ui/SearchInput';
import { ExamMarksRecord, Student } from '../../types';
import { useSchoolData } from '../../context/SchoolDataContext';

export const ExamMarksEntryView: React.FC = () => {
  const {
    activeSchool,
    examinations,
    classes,
    students,
    marksRecords,
    batchSaveExamMarksRecords,
  } = useSchoolData();

  const [selectedExamId, setSelectedExamId] = useState<string>(examinations[0]?.id || '');
  const [selectedClassId, setSelectedClassId] = useState<string>(classes[0]?.id || 'cls-9a');
  const [selectedSubject, setSelectedSubject] = useState<string>('Physics');
  const [maxMarks, setMaxMarks] = useState<number>(50);

  // Search
  const [searchQuery, setSearchQuery] = useState('');

  const targetClass = classes.find((c) => c.id === selectedClassId) || classes[0];
  const targetExam = examinations.find((e) => e.id === selectedExamId) || examinations[0];

  // Filter students in this class
  const classStudents = students.filter(
    (s) =>
      s.schoolId === activeSchool.id &&
      (s.class.toLowerCase().includes(targetClass.name.toLowerCase()) ||
        targetClass.name.toLowerCase().includes(s.class.toLowerCase()))
  );

  // Local state for live marks inputs
  const [marksState, setMarksState] = useState<
    Record<string, { obtained: number; isAbsent: boolean; remarks: string }>
  >(() => {
    const initial: Record<string, { obtained: number; isAbsent: boolean; remarks: string }> = {};
    classStudents.forEach((std) => {
      const existing = marksRecords.find(
        (m) =>
          m.studentId === std.id &&
          m.subjectName.toLowerCase() === selectedSubject.toLowerCase()
      );
      initial[std.id] = {
        obtained: existing ? existing.obtainedMarks : Math.round(maxMarks * 0.75),
        isAbsent: existing ? existing.isAbsent : false,
        remarks: existing?.remarks || '',
      };
    });
    return initial;
  });

  const calculateGrade = (pct: number) => {
    if (pct >= 90) return 'A+';
    if (pct >= 80) return 'A';
    if (pct >= 70) return 'B';
    if (pct >= 60) return 'C';
    if (pct >= 50) return 'D';
    return 'F';
  };

  const handleUpdateMark = (studentId: string, val: number) => {
    setMarksState((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        obtained: Math.min(maxMarks, Math.max(0, val)),
      },
    }));
  };

  const handleToggleAbsent = (studentId: string) => {
    setMarksState((prev) => ({
      ...prev,
      [studentId]: {
        ...prev[studentId],
        isAbsent: !prev[studentId]?.isAbsent,
      },
    }));
  };

  const handleSaveAllMarks = () => {
    const recordsToSave: Omit<ExamMarksRecord, 'id' | 'updatedAt'>[] = classStudents.map((std) => {
      const state = marksState[std.id] || { obtained: 0, isAbsent: false, remarks: '' };
      const obtained = state.isAbsent ? 0 : state.obtained;
      const pct = Math.round((obtained / maxMarks) * 100);
      const grade = calculateGrade(pct);
      const isPassed = !state.isAbsent && pct >= 40;

      return {
        schoolId: activeSchool.id,
        examinationId: targetExam?.id || 'exam-mid-2026',
        scheduleId: 'sch-1',
        subjectName: selectedSubject,
        className: targetClass.name,
        section: targetClass.section,
        studentId: std.id,
        studentName: std.name,
        rollNo: std.rollNo,
        totalMarks: maxMarks,
        obtainedMarks: obtained,
        isAbsent: state.isAbsent,
        percentage: pct,
        grade,
        isPassed,
        remarks: state.remarks,
      };
    });

    batchSaveExamMarksRecords(recordsToSave);
  };

  const handleExportCSV = () => {
    const headers = ['Roll No', 'Student Name', 'Class', 'Subject', 'Total Marks', 'Obtained Marks', 'Percentage', 'Grade', 'Status'];
    const rows = classStudents.map((std) => {
      const state = marksState[std.id] || { obtained: 0, isAbsent: false, remarks: '' };
      const obtained = state.isAbsent ? 0 : state.obtained;
      const pct = Math.round((obtained / maxMarks) * 100);
      return [
        std.rollNo,
        std.name,
        `${targetClass.name} (${targetClass.section})`,
        selectedSubject,
        maxMarks,
        state.isAbsent ? 'ABSENT' : obtained,
        `${pct}%`,
        calculateGrade(pct),
        state.isAbsent ? 'Absent' : pct >= 40 ? 'Passed' : 'Failed',
      ];
    });

    const csvContent =
      'data:text/csv;charset=utf-8,' +
      [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `${selectedSubject}_Marks_${targetClass.name}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2.5 border-b border-[#E5E7EB] dark:border-[#2D2A45]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1E1B2E] dark:text-[#F3F4F6]">
              Examination Marks Entry & Assessment Ledger
            </h1>
            <span className="text-xs font-semibold text-[#4F46E5] dark:text-[#818CF8] bg-[#EEF2FF] dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 px-2 py-0.5 rounded">
              Central Grading
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
            Record student test marks, compute academic standings, log absences, and synchronize report cards.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            icon={<FileSpreadsheet className="w-3.5 h-3.5" />}
            onClick={handleExportCSV}
          >
            Export Marks CSV
          </Button>
          <Button
            size="sm"
            icon={<Save className="w-3.5 h-3.5" />}
            onClick={handleSaveAllMarks}
          >
            Commit Marks to Student Ledger
          </Button>
        </div>
      </div>

      {/* Class & Subject Selector Ribbon */}
      <Card>
        <CardContent className="p-3.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div>
              <label className="block text-[10px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase mb-1">Examination</label>
              <select
                value={selectedExamId}
                onChange={(e) => setSelectedExamId(e.target.value)}
                className="w-full h-9 px-2.5 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
              >
                {examinations.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase mb-1">Class & Section</label>
              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="w-full h-9 px-2.5 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
              >
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.section})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase mb-1">Subject</label>
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="w-full h-9 px-2.5 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
              >
                {targetClass.subjects.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase mb-1">Maximum Marks</label>
              <input
                type="number"
                min="10"
                max="100"
                value={maxMarks}
                onChange={(e) => setMaxMarks(Number(e.target.value))}
                className="w-full h-9 px-2.5 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono font-bold tabular-nums text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
              />
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Marks Table */}
      <Card>
        <CardHeader className="bg-[#F8F9FC] dark:bg-[#221F35] border-b border-[#E5E7EB] dark:border-[#2D2A45] py-3 rounded-t-xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <CardTitle className="text-sm">
                Candidate Marks Roster: {targetClass.name} ({targetClass.section}) — {selectedSubject}
              </CardTitle>
              <CardDescription>
                {classStudents.length} candidates enrolled · Passing Threshold: {Math.round(maxMarks * 0.4)} Marks (40%)
              </CardDescription>
            </div>
            <div className="w-full sm:w-64 min-w-0">
              <SearchInput
                size="sm"
                placeholder="Search candidate name, roll..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onClear={() => setSearchQuery('')}
              />
            </div>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="sp-data-table w-full text-xs text-left">
              <thead>
                <tr>
                  <th className="p-3.5">Roll Number</th>
                  <th className="p-3.5">Student Name</th>
                  <th className="p-3.5">Attendance Status</th>
                  <th className="p-3.5">Obtained Marks / {maxMarks}</th>
                  <th className="p-3.5">Percentage</th>
                  <th className="p-3.5">Grade</th>
                  <th className="p-3.5">Evaluation Status</th>
                  <th className="p-3.5">Teacher Remarks</th>
                </tr>
              </thead>
              <tbody>
                {classStudents.map((std) => {
                  const state = marksState[std.id] || { obtained: 0, isAbsent: false, remarks: '' };
                  const obtained = state.isAbsent ? 0 : state.obtained;
                  const pct = Math.round((obtained / maxMarks) * 100);
                  const grade = calculateGrade(pct);
                  const isPassed = !state.isAbsent && pct >= 40;

                  return (
                    <tr key={std.id}>
                      <td className="p-3.5 font-mono font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">{std.rollNo}</td>
                      <td className="p-3.5">
                        <span className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] block">{std.name}</span>
                        <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] block">Father: {std.fatherName}</span>
                      </td>

                      {/* Absent Toggle */}
                      <td className="p-3.5">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={state.isAbsent}
                            onChange={() => handleToggleAbsent(std.id)}
                            className="rounded accent-[#E11D48]"
                          />
                          <span className={state.isAbsent ? 'font-bold text-[#E11D48] dark:text-rose-400' : 'text-[#6B7280] dark:text-[#9CA3AF]'}>
                            {state.isAbsent ? 'Absent' : 'Present'}
                          </span>
                        </label>
                      </td>

                      {/* Obtained Marks Input */}
                      <td className="p-3.5">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min="0"
                            max={maxMarks}
                            disabled={state.isAbsent}
                            value={state.isAbsent ? 0 : state.obtained}
                            onChange={(e) => handleUpdateMark(std.id, Number(e.target.value))}
                            className="w-20 p-1.5 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-md font-mono font-bold tabular-nums text-[#4F46E5] dark:text-[#818CF8] text-xs disabled:bg-[#F3F4F6] dark:disabled:bg-[#181627] disabled:text-[#9CA3AF]"
                          />
                          <span className="text-[#6B7280] dark:text-[#9CA3AF] font-mono tabular-nums">/ {maxMarks}</span>
                        </div>
                      </td>

                      {/* Percentage */}
                      <td className="p-3.5 font-mono font-semibold tabular-nums text-[#1E1B2E] dark:text-[#F3F4F6]">
                        {state.isAbsent ? '—' : `${pct}%`}
                      </td>

                      {/* Grade */}
                      <td className="p-3.5 font-mono font-bold">
                        <span
                          className={`px-2 py-0.5 rounded text-[11px] ${
                            grade === 'A+' || grade === 'A'
                              ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : grade === 'B' || grade === 'C'
                              ? 'bg-[#EEF2FF] dark:bg-indigo-500/15 text-[#4F46E5] dark:text-[#818CF8]'
                              : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {state.isAbsent ? 'F' : grade}
                        </span>
                      </td>

                      {/* Status */}
                      <td className="p-3.5">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                            state.isAbsent
                              ? 'bg-[#F3F4F6] dark:bg-[#221F35] text-[#6B7280] dark:text-[#9CA3AF]'
                              : isPassed
                              ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              : 'bg-rose-50 dark:bg-rose-500/15 text-rose-700 dark:text-rose-300'
                          }`}
                        >
                          {state.isAbsent ? 'Absent' : isPassed ? 'Passed' : 'Failed'}
                        </span>
                      </td>

                      {/* Remarks */}
                      <td className="p-3.5">
                        <input
                          type="text"
                          placeholder="Add evaluation remarks..."
                          value={state.remarks}
                          onChange={(e) =>
                            setMarksState((prev) => ({
                              ...prev,
                              [std.id]: { ...prev[std.id], remarks: e.target.value },
                            }))
                          }
                          className="w-48 p-1.5 bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-md text-[11px]"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
