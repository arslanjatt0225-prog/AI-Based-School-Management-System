import React, { useState } from 'react';
import {
  FileText,
  Printer,
  Download,
  CheckCircle2,
  AlertTriangle,
  Plus,
  Trash2,
  Edit2,
  RefreshCw,
  Sparkles,
  ArrowLeft,
  Eye,
  ShieldCheck,
  Send,
  HelpCircle,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { GeneratedQuestionPaper, GeneratedQuestion, PaperSection, School } from '../../types';
import { useSchoolData } from '../../context/SchoolDataContext';
import { PaperPDFPreviewModal } from './PaperPDFPreviewModal';

interface PaperReviewEditorProps {
  paper: GeneratedQuestionPaper;
  onBack: () => void;
  onPaperUpdated?: (updated: GeneratedQuestionPaper) => void;
}

export const PaperReviewEditor: React.FC<PaperReviewEditorProps> = ({
  paper,
  onBack,
  onPaperUpdated,
}) => {
  const {
    activeSchool,
    saveGeneratedPaper,
    approveGeneratedPaper,
    publishGeneratedPaper,
    teachers,
  } = useSchoolData();

  const [currentPaper, setCurrentPaper] = useState<GeneratedQuestionPaper>(paper);
  const [editingQuestion, setEditingQuestion] = useState<GeneratedQuestion | null>(null);
  const [isAddQuestionModalOpen, setIsAddQuestionModalOpen] = useState(false);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
  const [approverName, setApproverName] = useState(
    teachers[0]?.name || 'Prof. Muhammad Kamran (Head of Science)'
  );

  // Calculate live marks
  const calculatedTotalMarks = currentPaper.questions.reduce((acc, q) => acc + (Number(q.marks) || 0), 0);
  const marksMatch = calculatedTotalMarks === currentPaper.totalMarks;

  const handleUpdateQuestion = (updated: GeneratedQuestion) => {
    const updatedQuestions = currentPaper.questions.map((q) => (q.id === updated.id ? updated : q));
    const newPaper = { ...currentPaper, questions: updatedQuestions };
    setCurrentPaper(newPaper);
    setEditingQuestion(null);
    onPaperUpdated?.(newPaper);
  };

  const handleDeleteQuestion = (id: string) => {
    const updatedQuestions = currentPaper.questions.filter((q) => q.id !== id);
    const newPaper = { ...currentPaper, questions: updatedQuestions };
    setCurrentPaper(newPaper);
    onPaperUpdated?.(newPaper);
  };

  const handleAddQuestion = (newQ: Omit<GeneratedQuestion, 'id'>) => {
    const id = `q-man-${Date.now()}`;
    const questionToAdd: GeneratedQuestion = {
      ...newQ,
      id,
      questionNumber: currentPaper.questions.length + 1,
    };
    const newPaper = {
      ...currentPaper,
      questions: [...currentPaper.questions, questionToAdd],
    };
    setCurrentPaper(newPaper);
    setIsAddQuestionModalOpen(false);
    onPaperUpdated?.(newPaper);
  };

  const handleSaveDraft = () => {
    saveGeneratedPaper(currentPaper);
  };

  const handleApprovePaper = () => {
    approveGeneratedPaper(currentPaper.id, approverName);
    setCurrentPaper({ ...currentPaper, status: 'Approved', approvedBy: approverName });
    setIsApproveModalOpen(false);
  };

  const handlePublishPaper = () => {
    publishGeneratedPaper(currentPaper.id);
    setCurrentPaper({ ...currentPaper, status: 'Published' });
  };

  return (
    <div className="space-y-4">
      {/* Top Action Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#E5E7EB] dark:border-[#2D2A45]">
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" size="sm" icon={<ArrowLeft className="w-3.5 h-3.5" />} onClick={onBack}>
            Back to Exams
          </Button>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[#1E1B2E] dark:text-[#F3F4F6]">
                {currentPaper.paperTitle}
              </h1>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase ${
                  currentPaper.status === 'Published'
                    ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-500/30'
                    : currentPaper.status === 'Approved'
                    ? 'bg-[#EEF2FF] dark:bg-indigo-500/15 text-[#4F46E5] dark:text-[#A5B4FC] border border-indigo-200 dark:border-indigo-500/30'
                    : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-500/30'
                }`}
              >
                {currentPaper.status}
              </span>
            </div>
            <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">
              {currentPaper.className} ({currentPaper.section}) · {currentPaper.subjectName} · Total: {currentPaper.totalMarks} Marks · Duration: {currentPaper.durationMinutes} Mins
            </p>
          </div>
        </div>

        {/* Right Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            icon={<Eye className="w-3.5 h-3.5" />}
            onClick={() => setIsPreviewModalOpen(true)}
          >
            Preview & Print PDF
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleSaveDraft}
          >
            Save Draft
          </Button>

          {currentPaper.status === 'Draft' || currentPaper.status === 'Pending Approval' ? (
            <Button
              size="sm"
              icon={<ShieldCheck className="w-3.5 h-3.5" />}
              onClick={() => setIsApproveModalOpen(true)}
              disabled={!marksMatch}
            >
              Approve Paper
            </Button>
          ) : currentPaper.status === 'Approved' ? (
            <Button
              size="sm"
              icon={<Send className="w-3.5 h-3.5" />}
              onClick={handlePublishPaper}
            >
              Publish for Examination
            </Button>
          ) : (
            <span className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 px-2.5 py-1 border border-emerald-200 dark:border-emerald-500/30 rounded-lg">
              Published & Ready
            </span>
          )}
        </div>
      </div>

      {/* Marks Calculation & Warning Bar */}
      {!marksMatch ? (
        <div className="p-3 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs text-amber-900 dark:text-amber-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#D97706] dark:text-amber-400 shrink-0" />
            <span>
              <strong>Blueprint Marks Mismatch:</strong> The sum of question marks ({calculatedTotalMarks}) does not match the configured paper total ({currentPaper.totalMarks}). Please adjust marks before approving.
            </span>
          </div>
          <span className="font-mono tabular-nums font-bold bg-amber-200/80 dark:bg-amber-500/20 px-2 py-0.5 rounded text-amber-900 dark:text-amber-200">
            Delta: {calculatedTotalMarks - currentPaper.totalMarks > 0 ? `+${calculatedTotalMarks - currentPaper.totalMarks}` : calculatedTotalMarks - currentPaper.totalMarks}
          </span>
        </div>
      ) : (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-800 dark:text-emerald-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-[#059669] dark:text-emerald-400 shrink-0" />
            <span>
              <strong>Marks Verified:</strong> Question marks tally precisely to {currentPaper.totalMarks} marks across {currentPaper.questions.length} questions.
            </span>
          </div>
          <span className="text-xs font-mono tabular-nums font-bold text-[#059669] dark:text-emerald-400">
            100% Calibrated
          </span>
        </div>
      )}

      {/* Questions Review List */}
      <div className="space-y-4">
        {currentPaper.sections.map((sec) => {
          const sectionQuestions = currentPaper.questions.filter(
            (q) => q.sectionId === sec.id || q.sectionName === sec.name
          );

          return (
            <Card key={sec.id}>
              <CardHeader className="bg-[#F8F9FC] dark:bg-[#221F35] border-b border-[#E5E7EB] dark:border-[#2D2A45] py-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <CardTitle className="text-sm font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">{sec.name}</CardTitle>
                    <CardDescription className="text-xs">{sec.instructions}</CardDescription>
                  </div>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="font-mono tabular-nums font-bold text-[#4F46E5] dark:text-[#A5B4FC]">
                      {sec.totalMarks} Marks
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      icon={<Plus className="w-3.5 h-3.5" />}
                      onClick={() => setIsAddQuestionModalOpen(true)}
                    >
                      Add Question
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="divide-y divide-[#E5E7EB] dark:divide-[#2D2A45] p-0">
                {sectionQuestions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="p-4 hover:bg-[#F8F9FC]/70 dark:hover:bg-[#221F35]/50 transition text-xs space-y-2"
                  >
                    {/* Header Row */}
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="flex items-start gap-2">
                        <span className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6] font-mono tabular-nums text-xs mt-0.5 shrink-0">
                          Q{q.questionNumber || idx + 1}.
                        </span>
                        <div className="space-y-1">
                          <p className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] leading-relaxed text-xs">
                            {q.questionText}
                          </p>
                          {q.questionTextUrdu && (
                            <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] italic">
                              {q.questionTextUrdu}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Right Controls */}
                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <span className="font-mono tabular-nums font-bold px-2 py-0.5 bg-[#F3F4F6] dark:bg-[#221F35] rounded text-[#1E1B2E] dark:text-[#F3F4F6]">
                          {q.marks} Mark{q.marks > 1 ? 's' : ''}
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          icon={<Edit2 className="w-3.5 h-3.5" />}
                          onClick={() => setEditingQuestion(q)}
                        >
                          Edit
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-[#E11D48] dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15"
                          icon={<Trash2 className="w-3.5 h-3.5" />}
                          onClick={() => handleDeleteQuestion(q.id)}
                        >
                          Delete
                        </Button>
                      </div>
                    </div>

                    {/* MCQ Options */}
                    {q.type === 'mcq' && q.options && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 pl-6 pt-1">
                        {q.options.map((opt, oIdx) => {
                          const isCorrect = q.correctOptionIndex === oIdx;
                          const letters = ['(a)', '(b)', '(c)', '(d)'];
                          return (
                            <div
                              key={oIdx}
                              className={`p-2 rounded-lg border text-xs flex items-center justify-between gap-2 ${
                                isCorrect
                                  ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-800 dark:text-emerald-200 font-semibold'
                                  : 'bg-white dark:bg-[#221F35] border-[#E5E7EB] dark:border-[#2D2A45] text-[#1E1B2E] dark:text-[#F3F4F6]'
                              }`}
                            >
                              <span>
                                {letters[oIdx]} {opt}
                              </span>
                              {isCorrect && <CheckCircle2 className="w-3 h-3 text-[#059669] dark:text-emerald-400 shrink-0" />}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Subjective Model Answer & Marking Scheme */}
                    {q.type !== 'mcq' && (
                      <div className="ml-6 pt-1 space-y-1 bg-[#F8F9FC] dark:bg-[#221F35] p-2.5 rounded-lg border border-[#E5E7EB] dark:border-[#2D2A45]">
                        <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                          <strong className="text-[#1E1B2E] dark:text-[#F3F4F6]">Expected Model Answer:</strong> {q.expectedAnswer}
                        </p>
                        {q.markingScheme && q.markingScheme.length > 0 && (
                          <div className="text-[11px] text-[#D97706] dark:text-amber-300">
                            <strong>Marking Rubric:</strong> {q.markingScheme.join(' · ')}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Source Provenance Footer */}
                    <div className="pl-6 text-[10px] text-[#6B7280] dark:text-[#9CA3AF] flex flex-wrap items-center gap-3 pt-1">
                      <span>Chapter: {q.chapterTitle}</span>
                      <span>·</span>
                      <span className="font-mono tabular-nums">Page: {q.sourcePage}</span>
                      <span>·</span>
                      <span>Difficulty: {q.difficulty}</span>
                      <span>·</span>
                      <span>Outcome: {q.learningOutcome}</span>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Edit Question Modal */}
      {editingQuestion && (
        <Modal
          isOpen={true}
          onClose={() => setEditingQuestion(null)}
          title={`Edit Question Q${editingQuestion.questionNumber}`}
          description="Adjust question wording, marks, difficulty, and expected answer options."
          maxWidth="lg"
        >
          <div className="space-y-4 text-xs">
            <div>
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Question Text</label>
              <textarea
                rows={3}
                value={editingQuestion.questionText}
                onChange={(e) => setEditingQuestion({ ...editingQuestion, questionText: e.target.value })}
                className="w-full p-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Marks</label>
                <input
                  type="number"
                  min="1"
                  max="20"
                  value={editingQuestion.marks}
                  onChange={(e) => setEditingQuestion({ ...editingQuestion, marks: Number(e.target.value) })}
                  className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30"
                />
              </div>
              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Difficulty</label>
                <select
                  value={editingQuestion.difficulty}
                  onChange={(e) => setEditingQuestion({ ...editingQuestion, difficulty: e.target.value as any })}
                  className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30"
                >
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </div>
            </div>

            {/* Options for MCQs */}
            {editingQuestion.type === 'mcq' && editingQuestion.options && (
              <div className="space-y-2">
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">
                  Options (Select radio for correct answer)
                </label>
                {editingQuestion.options.map((opt, oIdx) => (
                  <div key={oIdx} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="correct-option"
                      checked={editingQuestion.correctOptionIndex === oIdx}
                      onChange={() => setEditingQuestion({ ...editingQuestion, correctOptionIndex: oIdx })}
                      className="accent-[#4F46E5]"
                    />
                    <input
                      type="text"
                      value={opt}
                      onChange={(e) => {
                        const newOpts = [...(editingQuestion.options || [])];
                        newOpts[oIdx] = e.target.value;
                        setEditingQuestion({ ...editingQuestion, options: newOpts });
                      }}
                      className="flex-1 h-8 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6]"
                    />
                  </div>
                ))}
              </div>
            )}

            {/* Expected Answer for Subjective */}
            {editingQuestion.type !== 'mcq' && (
              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Expected Model Answer</label>
                <textarea
                  rows={2}
                  value={editingQuestion.expectedAnswer}
                  onChange={(e) => setEditingQuestion({ ...editingQuestion, expectedAnswer: e.target.value })}
                  className="w-full p-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30"
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-4 border-t border-[#E5E7EB] dark:border-[#2D2A45]">
              <Button variant="outline" size="sm" onClick={() => setEditingQuestion(null)}>
                Cancel
              </Button>
              <Button size="sm" onClick={() => handleUpdateQuestion(editingQuestion)}>
                Save Changes
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* Add Question Modal */}
      {isAddQuestionModalOpen && (
        <Modal
          isOpen={isAddQuestionModalOpen}
          onClose={() => setIsAddQuestionModalOpen(false)}
          title="Add Custom Question to Paper"
          description="Incorporate custom faculty-authored questions with source references."
          maxWidth="lg"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const form = e.target as HTMLFormElement;
              const type = (form.elements.namedItem('qtype') as HTMLSelectElement).value as any;
              const text = (form.elements.namedItem('qtext') as HTMLTextAreaElement).value;
              const marks = Number((form.elements.namedItem('qmarks') as HTMLInputElement).value);
              const section = (form.elements.namedItem('qsection') as HTMLSelectElement).value;

              handleAddQuestion({
                sectionId: section,
                sectionName: currentPaper.sections.find((s) => s.id === section)?.name || 'Section',
                questionNumber: currentPaper.questions.length + 1,
                type,
                questionText: text,
                expectedAnswer: 'Faculty verified answer.',
                markingScheme: ['Full marks for accurate explanation.'],
                marks,
                difficulty: 'Medium',
                chapterTitle: currentPaper.selectedChapters[0] || 'Curriculum',
                sourceTextbook: `${currentPaper.subjectName} Textbook`,
                sourcePage: 10,
                learningOutcome: 'Custom faculty assessment outcome.',
                options: type === 'mcq' ? ['Option A', 'Option B', 'Option C', 'Option D'] : undefined,
                correctOptionIndex: type === 'mcq' ? 0 : undefined,
              });
            }}
            className="space-y-4 text-xs"
          >
            <div>
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Target Section</label>
              <select
                name="qsection"
                className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6]"
              >
                {currentPaper.sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Question Type</label>
                <select
                  name="qtype"
                  className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6]"
                >
                  <option value="short">Short Question (2 Marks)</option>
                  <option value="long">Long Question (8 Marks)</option>
                  <option value="mcq">MCQ (1 Mark)</option>
                </select>
              </div>
              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Marks</label>
                <input
                  type="number"
                  name="qmarks"
                  defaultValue="2"
                  min="1"
                  max="20"
                  className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono text-[#1E1B2E] dark:text-[#F3F4F6]"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Question Text</label>
              <textarea
                name="qtext"
                rows={3}
                required
                placeholder="Enter clear, concise question prompt..."
                className="w-full p-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] placeholder:text-[#6B7280] dark:placeholder:text-[#9CA3AF]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-[#E5E7EB] dark:border-[#2D2A45]">
              <Button type="button" variant="outline" size="sm" onClick={() => setIsAddQuestionModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" size="sm">
                Insert Question
              </Button>
            </div>
          </form>
        </Modal>
      )}

      {/* Approval Confirmation Modal */}
      {isApproveModalOpen && (
        <Modal
          isOpen={isApproveModalOpen}
          onClose={() => setIsApproveModalOpen(false)}
          title="Approve Examination Question Paper"
          description="Certified approval verifies that question quality, answer keys, marks, and syllabus compliance have been verified by authorized faculty."
          maxWidth="md"
        >
          <div className="space-y-4 text-xs">
            <div className="p-3 bg-[#EEF2FF] dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 rounded-xl text-[#1E1B4B] dark:text-indigo-200">
              <p className="font-semibold">{currentPaper.paperTitle}</p>
              <p className="text-[11px] text-[#4F46E5] dark:text-[#A5B4FC] mt-0.5">
                Total Marks: {currentPaper.totalMarks} · Questions: {currentPaper.questions.length} · Duration: {currentPaper.durationMinutes} Minutes
              </p>
            </div>

            <div>
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
                Approving Faculty Member / Examination Incharge
              </label>
              <select
                value={approverName}
                onChange={(e) => setApproverName(e.target.value)}
                className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6]"
              >
                {teachers.map((t) => (
                  <option key={t.id} value={`${t.name} (${t.qualification || 'Faculty'})`}>
                    {t.name} ({t.qualification || 'Faculty'}) — {t.department}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-4 border-t border-[#E5E7EB] dark:border-[#2D2A45]">
              <Button variant="outline" size="sm" onClick={() => setIsApproveModalOpen(false)}>
                Cancel
              </Button>
              <Button size="sm" icon={<ShieldCheck className="w-3.5 h-3.5" />} onClick={handleApprovePaper}>
                Confirm Formal Approval
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* PDF Print Preview Modal */}
      <PaperPDFPreviewModal
        isOpen={isPreviewModalOpen}
        onClose={() => setIsPreviewModalOpen(false)}
        paper={currentPaper}
        school={activeSchool}
      />
    </div>
  );
};
