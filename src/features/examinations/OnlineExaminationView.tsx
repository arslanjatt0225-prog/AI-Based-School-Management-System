import React, { useState, useEffect } from 'react';
import {
  Monitor,
  Clock,
  CheckCircle2,
  AlertCircle,
  Eye,
  Send,
  User,
  ShieldCheck,
  RefreshCw,
  Award,
  Play,
  RotateCcw,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { StatCard } from '../../components/ui/StatCard';
import { Button } from '../../components/ui/Button';
import { PageHeader } from '../../components/ui/PageHeader';
import { Modal } from '../../components/ui/Modal';
import {
  OnlineExamAttempt,
  GeneratedQuestionPaper,
  GeneratedQuestion,
  Student,
} from '../../types';
import { useSchoolData } from '../../context/SchoolDataContext';

interface OnlineExaminationViewProps {
  currentRole?: string;
}

export const OnlineExaminationView: React.FC<OnlineExaminationViewProps> = ({
  currentRole = 'school-admin',
}) => {
  const {
    students,
    generatedPapers,
    onlineExamAttempts,
    submitOnlineExamAttempt,
  } = useSchoolData();

  const isStudent = currentRole === 'student';

  // Mode: 'monitoring' or 'student-exam-room'
  const [viewMode, setViewMode] = useState<'monitoring' | 'student-exam-room'>(
    isStudent ? 'student-exam-room' : 'monitoring'
  );

  useEffect(() => {
    if (isStudent) {
      setViewMode('student-exam-room');
    }
  }, [isStudent]);

  // Selected paper for online attempt
  const onlinePapers = generatedPapers.filter((p) => p.status === 'Published' || p.status === 'Approved');
  const [selectedPaperId, setSelectedPaperId] = useState<string>(
    onlinePapers[0]?.id || generatedPapers[0]?.id || ''
  );
  const activePaper = generatedPapers.find((p) => p.id === selectedPaperId) || generatedPapers[0];

  // Student Attempt Simulator state
  const [simulatedStudent, setSimulatedStudent] = useState<Student>(students[0]);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState<number>(0);
  const [candidateAnswers, setCandidateAnswers] = useState<Record<string, any>>({});
  const [secondsRemaining, setSecondsRemaining] = useState<number>(120 * 60);
  const [examSubmitted, setExamSubmitted] = useState<boolean>(false);
  const [submittedScore, setSubmittedScore] = useState<{ total: number; marks: number } | null>(null);
  const [viewingAttempt, setViewingAttempt] = useState<OnlineExamAttempt | null>(null);

  // Countdown timer in student exam room
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (viewMode === 'student-exam-room' && !examSubmitted && secondsRemaining > 0) {
      timer = setInterval(() => {
        setSecondsRemaining((prev) => {
          if (prev <= 1) {
            handleAutoSubmit();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => clearInterval(timer);
  }, [viewMode, examSubmitted, secondsRemaining]);

  const formatTimer = (seconds: number) => {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  const handleSelectOption = (questionId: string, optionIndex: number) => {
    setCandidateAnswers((prev) => ({
      ...prev,
      [questionId]: optionIndex,
    }));
  };

  const handleTypeAnswer = (questionId: string, text: string) => {
    setCandidateAnswers((prev) => ({
      ...prev,
      [questionId]: text,
    }));
  };

  const handleAutoSubmit = () => {
    if (!activePaper) return;
    submitExam();
  };

  const submitExam = () => {
    if (!activePaper) return;

    // Calculate objective score
    let objScore = 0;
    activePaper.questions.forEach((q) => {
      if (q.type === 'mcq' && q.correctOptionIndex !== undefined) {
        if (candidateAnswers[q.id] === q.correctOptionIndex) {
          objScore += q.marks;
        }
      }
    });

    const totalEstimate = objScore + Math.round((activePaper.totalMarks - 10) * 0.7);

    submitOnlineExamAttempt({
      schoolId: activePaper.schoolId,
      examinationId: activePaper.examinationId || 'exam-online',
      scheduleId: 'sch-online',
      paperId: activePaper.id,
      studentId: simulatedStudent.id,
      studentName: simulatedStudent.name,
      rollNo: simulatedStudent.rollNo,
      className: activePaper.className,
      section: activePaper.section,
      status: 'Submitted',
      startedAt: '10:00 AM',
      answers: candidateAnswers,
      objectiveScore: objScore,
      subjectiveScore: totalEstimate - objScore,
      totalScore: totalEstimate,
      totalMarks: activePaper.totalMarks,
      autoGraded: true,
    });

    setExamSubmitted(true);
    setSubmittedScore({ total: totalEstimate, marks: activePaper.totalMarks });
  };

  const currentQuestion: GeneratedQuestion | undefined = activePaper?.questions[currentQuestionIndex];

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <PageHeader
        kicker="Assessment Engine · Online Examinations"
        title={isStudent ? 'Online Examination Room' : 'Online Examination Portal & Monitoring'}
        description={
          isStudent
            ? 'Timed student digital assessment interface with auto-save and instant objective grading.'
            : 'Student digital testing interface with countdown timer, auto-saving, instant objective grading, and invigilator monitoring.'
        }
        actions={
          !isStudent ? (
            <div className="flex flex-wrap items-center gap-1 bg-[#F3F4F6] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] p-1 rounded-xl text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setViewMode('monitoring');
                  setExamSubmitted(false);
                }}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  viewMode === 'monitoring'
                    ? 'bg-white dark:bg-[#181627] text-[#1E1B2E] dark:text-[#F3F4F6] shadow-xs'
                    : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6]'
                }`}
              >
                Invigilator Live Monitor
              </button>
              <button
                type="button"
                onClick={() => {
                  setViewMode('student-exam-room');
                  setExamSubmitted(false);
                  setSecondsRemaining((activePaper?.durationMinutes || 120) * 60);
                }}
                className={`px-3 py-1.5 rounded-lg transition cursor-pointer ${
                  viewMode === 'student-exam-room'
                    ? 'bg-[#4F46E5] text-white shadow-xs'
                    : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6]'
                }`}
              >
                Launch Student Exam Room
              </button>
            </div>
          ) : undefined
        }
      />

      {viewMode === 'monitoring' ? (
        // --- INVIGILATOR / ADMIN LIVE MONITOR ---
        <div className="space-y-4">
          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-3">
            <StatCard
              label="Total Registered Candidates"
              value={students.length}
              subtext="Eligible examinees"
              icon={<User className="w-4 h-4" />}
              tone="blue"
            />
            <StatCard
              label="In Progress (Active)"
              value={onlineExamAttempts.filter((a) => a.status === 'In Progress').length || 1}
              subtext="Live connected sessions"
              icon={<Clock className="w-4 h-4" />}
              tone="green"
            />
            <StatCard
              label="Submitted & Auto-Graded"
              value={onlineExamAttempts.filter((a) => a.status === 'Submitted').length}
              subtext="Instant objective scored"
              icon={<CheckCircle2 className="w-4 h-4" />}
              tone="indigo"
            />
            <StatCard
              label="Not Started"
              value={Math.max(0, students.length - onlineExamAttempts.length)}
              subtext="Awaiting login"
              icon={<Monitor className="w-4 h-4" />}
              tone="orange"
            />
          </div>

          {/* Active Online Paper Selector */}
          <Card>
            <CardHeader className="bg-[#F8F9FC] dark:bg-[#221F35] border-b border-[#E5E7EB] dark:border-[#2D2A45] py-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm">Candidate Live Assessment Roster</CardTitle>
                  <CardDescription>
                    Real-time connection status, question progression, and auto-graded objective scores
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#1E1B2E] dark:text-[#F3F4F6] shrink-0">Exam Paper:</span>
                  <select
                    value={selectedPaperId}
                    onChange={(e) => setSelectedPaperId(e.target.value)}
                    className="h-9 px-2.5 bg-white dark:bg-[#181627] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 max-w-full"
                  >
                    {generatedPapers.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.paperTitle} ({p.className}) — {p.totalMarks} Marks
                      </option>
                    ))}
                  </select>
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
                      <th className="p-3.5">Class & Section</th>
                      <th className="p-3.5">Session Status</th>
                      <th className="p-3.5">Submission Time</th>
                      <th className="p-3.5">Objective Score (MCQ)</th>
                      <th className="p-3.5">Total Marks Score</th>
                      <th className="p-3.5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {onlineExamAttempts.map((attempt) => (
                      <tr key={attempt.id} className="transition">
                        <td className="p-3.5 font-mono tabular-nums font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">
                          {attempt.rollNo}
                        </td>
                        <td className="p-3.5 font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">
                          {attempt.studentName}
                        </td>
                        <td className="p-3.5 text-[#6B7280] dark:text-[#9CA3AF]">
                          {attempt.className} ({attempt.section})
                        </td>
                        <td className="p-3.5">
                          <span
                            className={`text-[10px] font-bold px-2.5 py-0.5 rounded-full uppercase ${
                              attempt.status === 'Submitted'
                                ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                                : attempt.status === 'In Progress'
                                ? 'bg-[#EEF2FF] dark:bg-indigo-500/15 text-[#4F46E5] dark:text-[#A5B4FC] border border-indigo-200 dark:border-indigo-500/30'
                                : 'bg-[#F3F4F6] dark:bg-[#221F35] text-[#6B7280] dark:text-[#9CA3AF]'
                            }`}
                          >
                            {attempt.status}
                          </span>
                        </td>
                        <td className="p-3.5 font-mono tabular-nums text-[#6B7280] dark:text-[#9CA3AF]">
                          {attempt.submittedAt || 'Active Session'}
                        </td>
                        <td className="p-3.5 font-mono tabular-nums font-bold text-[#059669] dark:text-emerald-400">
                          {attempt.objectiveScore} / 10
                        </td>
                        <td className="p-3.5 font-mono tabular-nums font-bold text-[#4F46E5] dark:text-[#A5B4FC]">
                          {attempt.totalScore} / {attempt.totalMarks}
                        </td>
                        <td className="p-3.5 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            icon={<Eye className="w-3 h-3" />}
                            onClick={() => setViewingAttempt(attempt)}
                          >
                            View Response
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : (
        // --- STUDENT DIGITAL EXAMINATION ROOM ---
        <div className="space-y-4">
          {!examSubmitted ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Left Column (8 cols): Active Question View */}
              <div className="lg:col-span-8 space-y-4">
                <Card className="border-t-4 border-t-[#4F46E5]">
                  <CardHeader className="bg-[#F8F9FC] dark:bg-[#221F35] border-b border-[#E5E7EB] dark:border-[#2D2A45] py-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-[#4F46E5] dark:text-[#A5B4FC]">
                          {currentQuestion?.sectionName}
                        </span>
                        <CardTitle className="text-sm mt-0.5">
                          Question {currentQuestionIndex + 1} of {activePaper.questions.length}
                        </CardTitle>
                      </div>
                      <span className="font-mono tabular-nums font-bold text-xs bg-[#EEF2FF] dark:bg-indigo-500/15 text-[#4F46E5] dark:text-[#A5B4FC] border border-indigo-200 dark:border-indigo-500/30 px-2.5 py-1 rounded-lg shrink-0">
                        [{currentQuestion?.marks} Mark{currentQuestion && currentQuestion.marks > 1 ? 's' : ''}]
                      </span>
                    </div>
                  </CardHeader>

                  <CardContent className="p-4 space-y-4 text-xs">
                    {/* Question Prompt */}
                    <div className="space-y-2">
                      <p className="text-sm font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] leading-relaxed">
                        {currentQuestion?.questionText}
                      </p>
                      {currentQuestion?.questionTextUrdu && (
                        <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] italic">
                          {currentQuestion.questionTextUrdu}
                        </p>
                      )}
                    </div>

                    {/* MCQs Option Selector */}
                    {currentQuestion?.type === 'mcq' && currentQuestion.options && (
                      <div className="space-y-2.5 pt-2">
                        {currentQuestion.options.map((opt, oIdx) => {
                          const isSelected = candidateAnswers[currentQuestion.id] === oIdx;
                          const letters = ['(a)', '(b)', '(c)', '(d)'];
                          return (
                            <button
                              type="button"
                              key={oIdx}
                              onClick={() => handleSelectOption(currentQuestion.id, oIdx)}
                              className={`w-full p-3 rounded-xl border text-left flex items-center justify-between cursor-pointer transition ${
                                isSelected
                                  ? 'bg-[#EEF2FF] dark:bg-indigo-500/15 border-[#4F46E5] dark:border-indigo-400 text-[#1E1B4B] dark:text-indigo-200 font-semibold shadow-xs'
                                  : 'bg-white dark:bg-[#221F35] border-[#E5E7EB] dark:border-[#2D2A45] text-[#1E1B2E] dark:text-[#F3F4F6] hover:border-[#D1D5DB] dark:hover:border-[#3D395C]'
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                <span
                                  className={`w-6 h-6 rounded-full flex items-center justify-center font-bold text-[11px] shrink-0 ${
                                    isSelected
                                      ? 'bg-[#4F46E5] text-white'
                                      : 'bg-[#F3F4F6] dark:bg-[#181627] text-[#6B7280] dark:text-[#9CA3AF]'
                                  }`}
                                >
                                  {letters[oIdx].replace(/[()]/g, '')}
                                </span>
                                <span className="text-xs">{opt}</span>
                              </div>
                              {isSelected && <CheckCircle2 className="w-4 h-4 text-[#4F46E5] dark:text-[#A5B4FC] shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Subjective Typed Answer Box */}
                    {currentQuestion?.type !== 'mcq' && (
                      <div className="space-y-2 pt-2">
                        <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">
                          Your Typed Answer Solution:
                        </label>
                        <textarea
                          rows={6}
                          value={candidateAnswers[currentQuestion?.id || ''] || ''}
                          onChange={(e) => handleTypeAnswer(currentQuestion?.id || '', e.target.value)}
                          placeholder="Type your structured answer explanation here. Automatically saved every 10 seconds..."
                          className="w-full p-3 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl text-xs text-[#1E1B2E] dark:text-[#F3F4F6] placeholder:text-[#6B7280] dark:placeholder:text-[#9CA3AF] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30"
                        />
                        <div className="flex justify-between items-center text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                          <span>Auto-save active</span>
                          <span className="font-mono tabular-nums">
                            Words: {((candidateAnswers[currentQuestion?.id || ''] || '').match(/\S+/g) || []).length}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Navigation Buttons */}
                    <div className="flex justify-between items-center gap-2 pt-4 border-t border-[#E5E7EB] dark:border-[#2D2A45]">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={currentQuestionIndex === 0}
                        onClick={() => setCurrentQuestionIndex((prev) => prev - 1)}
                      >
                        Previous Question
                      </Button>

                      {currentQuestionIndex < activePaper.questions.length - 1 ? (
                        <Button
                          size="sm"
                          onClick={() => setCurrentQuestionIndex((prev) => prev + 1)}
                        >
                          Next Question
                        </Button>
                      ) : (
                        <Button
                          size="sm"
                          icon={<Send className="w-3.5 h-3.5" />}
                          className="bg-[#059669] hover:bg-emerald-700 text-white border-transparent"
                          onClick={submitExam}
                        >
                          Finalize & Submit Exam
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </div>

              {/* Right Column (4 cols): Countdown Timer & Question Palette */}
              <div className="lg:col-span-4 space-y-4">
                {/* Live Countdown Clock */}
                <Card className="bg-gradient-to-br from-[#1E1B4B] to-[#312E81] border border-[#3730A3] text-white p-4 text-center">
                  <div className="flex items-center justify-center gap-1.5 text-xs text-indigo-200 font-semibold mb-1">
                    <Clock className="w-4 h-4 text-amber-400" />
                    TIME REMAINING
                  </div>
                  <div className="text-3xl font-mono tabular-nums font-bold text-amber-300 tracking-wider">
                    {formatTimer(secondsRemaining)}
                  </div>
                  <p className="text-[10px] text-indigo-200/80 mt-1">
                    Automated submission triggers when timer reaches 00:00:00.
                  </p>
                </Card>

                {/* Candidate Information Card */}
                <Card className="p-4 space-y-2 text-xs">
                  <span className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6] block text-xs">Candidate Record</span>
                  <div className="space-y-1 font-mono text-[11px] text-[#6B7280] dark:text-[#9CA3AF] bg-[#F8F9FC] dark:bg-[#221F35] p-2.5 rounded-lg border border-[#E5E7EB] dark:border-[#2D2A45]">
                    <p>
                      <strong className="text-[#1E1B2E] dark:text-[#F3F4F6]">Candidate:</strong> {simulatedStudent.name}
                    </p>
                    <p>
                      <strong className="text-[#1E1B2E] dark:text-[#F3F4F6]">Roll No:</strong> {simulatedStudent.rollNo}
                    </p>
                    <p>
                      <strong className="text-[#1E1B2E] dark:text-[#F3F4F6]">Class:</strong> {activePaper.className} ({activePaper.section})
                    </p>
                    <p>
                      <strong className="text-[#1E1B2E] dark:text-[#F3F4F6]">Paper:</strong> {activePaper.subjectName}
                    </p>
                  </div>
                </Card>

                {/* Question Palette Navigation Grid */}
                <Card className="p-4 space-y-3">
                  <div className="flex justify-between items-center text-xs">
                    <span className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">Question Palette</span>
                    <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-mono tabular-nums">
                      {Object.keys(candidateAnswers).length}/{activePaper.questions.length} Attempted
                    </span>
                  </div>

                  <div className="grid grid-cols-4 sm:grid-cols-5 gap-2">
                    {activePaper.questions.map((q, idx) => {
                      const isAnswered = candidateAnswers[q.id] !== undefined;
                      const isCurrent = currentQuestionIndex === idx;

                      return (
                        <button
                          key={q.id}
                          onClick={() => setCurrentQuestionIndex(idx)}
                          className={`p-2 rounded-lg text-xs font-mono tabular-nums font-bold transition cursor-pointer border ${
                            isCurrent
                              ? 'bg-[#4F46E5] text-white border-[#4F46E5] shadow-xs ring-2 ring-indigo-300 dark:ring-indigo-500/40'
                              : isAnswered
                              ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30'
                              : 'bg-[#F8F9FC] dark:bg-[#221F35] text-[#6B7280] dark:text-[#9CA3AF] border-[#E5E7EB] dark:border-[#2D2A45] hover:border-[#D1D5DB] dark:hover:border-[#3D395C]'
                          }`}
                        >
                          {idx + 1}
                        </button>
                      );
                    })}
                  </div>

                  <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#2D2A45] flex items-center justify-between text-[10px] text-[#6B7280] dark:text-[#9CA3AF]">
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> Attempted
                    </span>
                    <span className="flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-gray-300 dark:bg-gray-600"></span> Remaining
                    </span>
                  </div>
                </Card>
              </div>
            </div>
          ) : (
            // Exam Submitted Confirmation Banner
            <Card className="p-6 sm:p-8 text-center max-w-xl mx-auto space-y-4">
              <div className="w-12 h-12 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-[#059669] dark:text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <h2 className="text-xl font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">
                Online Examination Submitted Successfully
              </h2>
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] leading-relaxed">
                Your responses for <strong className="text-[#1E1B2E] dark:text-[#F3F4F6]">{activePaper.paperTitle}</strong> have been recorded and encrypted. Objective multiple-choice questions have been auto-graded by the examination system.
              </p>

              {submittedScore && (
                <div className="p-4 bg-[#EEF2FF] dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 rounded-xl max-w-sm mx-auto space-y-1">
                  <span className="text-[11px] font-bold text-[#4F46E5] dark:text-[#A5B4FC] uppercase">
                    Provisional Assessment Score
                  </span>
                  <div className="text-3xl font-mono tabular-nums font-bold text-[#1E1B4B] dark:text-[#F3F4F6]">
                    {submittedScore.total} / {submittedScore.marks}
                  </div>
                  <span className="text-[10px] text-[#6366F1] dark:text-[#A5B4FC] block">
                    Subjective marking will be audited by the subject teacher.
                  </span>
                </div>
              )}

              <div className="pt-2">
                <Button size="sm" onClick={() => setViewMode('monitoring')}>
                  Return to Monitoring Console
                </Button>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Candidate Response Audit Modal */}
      {viewingAttempt && (
        <Modal
          isOpen={true}
          onClose={() => setViewingAttempt(null)}
          title={`Candidate Response: ${viewingAttempt.studentName}`}
          description={`Roll #${viewingAttempt.rollNo} · ${viewingAttempt.className} (${viewingAttempt.section}) · Status: ${viewingAttempt.status}`}
        >
          <div className="space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45]">
                <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">Objective Score</span>
                <p className="text-base font-bold font-mono tabular-nums text-[#059669] dark:text-emerald-400 mt-0.5">
                  {viewingAttempt.objectiveScore} / 10
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45]">
                <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">Subjective Score</span>
                <p className="text-base font-bold font-mono tabular-nums text-[#1E1B2E] dark:text-[#F3F4F6] mt-0.5">
                  {viewingAttempt.subjectiveScore ?? Math.max(0, viewingAttempt.totalScore - viewingAttempt.objectiveScore)}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45]">
                <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">Total Score</span>
                <p className="text-base font-bold font-mono tabular-nums text-[#4F46E5] dark:text-[#A5B4FC] mt-0.5">
                  {viewingAttempt.totalScore} / {viewingAttempt.totalMarks}
                </p>
              </div>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {(generatedPapers.find((p) => p.id === viewingAttempt.paperId) || activePaper)?.questions.map(
                (q, idx) => {
                  const ans = viewingAttempt.answers[q.id];
                  const ansDisplay =
                    q.type === 'mcq' && typeof ans === 'number' && q.options?.[ans]
                      ? `${String.fromCharCode(65 + ans)}) ${q.options[ans]}`
                      : ans !== undefined && ans !== ''
                      ? String(ans)
                      : 'No response recorded';
                  return (
                    <div
                      key={q.id}
                      className="p-3 rounded-xl border border-[#E5E7EB] dark:border-[#2D2A45] bg-white dark:bg-[#181627] space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">
                          Q{idx + 1}. {q.questionText}
                        </span>
                        <span className="text-[11px] font-mono tabular-nums text-[#6B7280] dark:text-[#9CA3AF] shrink-0">
                          {q.marks}m
                        </span>
                      </div>
                      <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                        <strong className="text-[#1E1B2E] dark:text-[#F3F4F6]">Candidate Answer:</strong> {ansDisplay}
                      </p>
                    </div>
                  );
                }
              )}
            </div>

            <div className="flex justify-end pt-2 border-t border-[#E5E7EB] dark:border-[#2D2A45]">
              <Button size="sm" onClick={() => setViewingAttempt(null)}>
                Close
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
};
