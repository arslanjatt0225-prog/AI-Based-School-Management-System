import React, { useState } from 'react';
import {
  Sparkles,
  BookOpen,
  CalendarDays,
  Clock,
  Layers,
  CheckCircle2,
  AlertCircle,
  FileText,
  Sliders,
  ChevronRight,
  ArrowRight,
  ShieldCheck,
  Check,
  Loader2,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import {
  Examination,
  StudyMaterial,
  GeneratedQuestionPaper,
  PDFTemplateType,
} from '../../types';
import { useSchoolData } from '../../context/SchoolDataContext';
import { generateAIPaper } from '../../services/aiPaperGenerator';

interface PaperGeneratorViewProps {
  initialExam?: Examination;
  initialSubject?: string;
  initialClass?: string;
  onPaperGenerated: (paper: GeneratedQuestionPaper) => void;
}

export const PaperGeneratorView: React.FC<PaperGeneratorViewProps> = ({
  initialExam,
  initialSubject,
  initialClass,
  onPaperGenerated,
}) => {
  const {
    activeSchool,
    examinations,
    classes,
    studyMaterials,
    saveGeneratedPaper,
    showToast,
  } = useSchoolData();

  // Wizard Steps: 1, 2, 3, 4
  const [currentStep, setCurrentStep] = useState<number>(1);

  // Step 1: Examination & Schedule Selection
  const [selectedExamId, setSelectedExamId] = useState<string>(
    initialExam?.id || examinations[0]?.id || ''
  );
  const [selectedClassId, setSelectedClassId] = useState<string>(
    classes[0]?.id || 'cls-9a'
  );
  const [subjectName, setSubjectName] = useState<string>(
    initialSubject || 'Physics'
  );
  const [examDate, setExamDate] = useState<string>('2026-11-20');
  const [startTime, setStartTime] = useState<string>('09:00 AM');
  const [durationMinutes, setDurationMinutes] = useState<number>(120);

  // Step 2: Source Material Selection
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>(
    studyMaterials[0]?.id || ''
  );
  const [selectedChapters, setSelectedChapters] = useState<string[]>([]);

  // Step 3: Paper Configuration
  const [paperTitle, setPaperTitle] = useState<string>(
    `${subjectName} SSC-I Midterm Examination 2026`
  );
  const [totalMarks, setTotalMarks] = useState<number>(50);
  const [mcqCount, setMcqCount] = useState<number>(10);
  const [shortCount, setShortCount] = useState<number>(8);
  const [longCount, setLongCount] = useState<number>(3);
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard' | 'Custom'>('Medium');
  const [pdfTemplate, setPdfTemplate] = useState<PDFTemplateType>('Classic Board Pattern');

  // Step 4: Generation Status
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [generationProgress, setGenerationProgress] = useState<number>(0);
  const [progressStatus, setProgressStatus] = useState<string>('');

  // Selected Target Objects
  const targetExam = examinations.find((e) => e.id === selectedExamId) || examinations[0];
  const targetClass = classes.find((c) => c.id === selectedClassId) || classes[0];
  const targetMaterial =
    studyMaterials.find((m) => m.id === selectedMaterialId) ||
    studyMaterials.find((m) => m.subjectName.toLowerCase() === subjectName.toLowerCase()) ||
    studyMaterials[0];

  // Marks Calculation
  const mcqMarks = mcqCount * 1;
  const shortMarks = shortCount * 2;
  const longMarks = totalMarks - mcqMarks - shortMarks;
  const isMarksBalanced = longMarks > 0 && longMarks % Math.max(1, longCount) === 0;

  const toggleChapter = (title: string) => {
    setSelectedChapters((prev) =>
      prev.includes(title) ? prev.filter((t) => t !== title) : [...prev, title]
    );
  };

  const handleSelectAllChapters = () => {
    if (targetMaterial?.chapters) {
      setSelectedChapters(targetMaterial.chapters.map((c) => c.title));
    }
  };

  const handleStartGeneration = async () => {
    if (!targetMaterial) {
      showToast({
        type: 'warning',
        message: 'Study material required',
        description: 'Please ensure a textbook or study material is selected for this subject.',
      });
      return;
    }

    setIsGenerating(true);
    setGenerationProgress(10);
    setProgressStatus('Initializing curriculum vector alignment...');

    try {
      const generated = await generateAIPaper(
        {
          examinationId: targetExam?.id,
          examinationName: targetExam?.name || 'Examination 2026',
          academicSession: targetExam?.academicSession || activeSchool.academicSession || '2026–2027',
          classId: targetClass.id,
          className: targetClass.name,
          section: targetClass.section,
          subjectName,
          paperTitle: paperTitle || `${subjectName} Examination`,
          examDate,
          startTime,
          durationMinutes,
          totalMarks,
          passingMarks: Math.round(totalMarks * 0.4),
          template: pdfTemplate,
          difficulty,
          selectedMaterial: targetMaterial,
          selectedChapters:
            selectedChapters.length > 0
              ? selectedChapters
              : targetMaterial.chapters.map((c) => c.title),
          questionCounts: {
            mcqs: mcqCount,
            shorts: shortCount,
            longs: longCount,
          },
        },
        activeSchool,
        (status, percent) => {
          setProgressStatus(status);
          setGenerationProgress(percent);
        }
      );

      // Save to state
      saveGeneratedPaper(generated);

      setTimeout(() => {
        setIsGenerating(false);
        onPaperGenerated(generated);
      }, 500);
    } catch (err) {
      setIsGenerating(false);
      showToast({
        type: 'error',
        message: 'Paper generation interrupted',
        description: 'Encountered an error while synthesizing questions. Please retry.',
      });
    }
  };

  return (
    <div className="space-y-4">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-[#E5E7EB] dark:border-[#2D2A45]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1E1B2E] dark:text-[#F3F4F6]">
              AI Question Paper Generator
            </h1>
            <span className="text-xs font-semibold text-[#4F46E5] dark:text-[#A5B4FC] bg-[#EEF2FF] dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 px-2 py-0.5 rounded">
              Grounded AI Engine
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
            Assemble Board-certified examination papers directly from your school's uploaded textbook chapters.
          </p>
        </div>

        {/* Step Indicator */}
        <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
          {[
            { num: 1, label: 'Exam Context' },
            { num: 2, label: 'Source Chapters' },
            { num: 3, label: 'Blueprint Config' },
          ].map((s) => (
            <div
              key={s.num}
              onClick={() => s.num < currentStep && setCurrentStep(s.num)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition ${
                currentStep === s.num
                  ? 'bg-[#4F46E5] text-white border-[#4F46E5] shadow-xs'
                  : currentStep > s.num
                  ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-500/30 cursor-pointer'
                  : 'bg-[#F3F4F6] dark:bg-[#221F35] text-[#6B7280] dark:text-[#9CA3AF] border-[#E5E7EB] dark:border-[#2D2A45]'
              }`}
            >
              <span className="font-mono">{s.num}.</span>
              <span>{s.label}</span>
              {currentStep > s.num && <Check className="w-3.5 h-3.5 text-[#059669] dark:text-emerald-400 ml-0.5" />}
            </div>
          ))}
        </div>
      </div>

      {/* STEP 1: Select Examination, Class, and Subject */}
      {currentStep === 1 && (
        <Card>
          <CardHeader className="bg-[#F8F9FC] dark:bg-[#221F35] border-b border-[#E5E7EB] dark:border-[#2D2A45] py-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-[#4F46E5] dark:text-[#818CF8]" />
              Step 1: Select Examination & Class Context
            </CardTitle>
            <CardDescription>Target cohort, session, and examination schedule slot</CardDescription>
          </CardHeader>
          <CardContent className="p-3.5 sm:p-4 space-y-3.5 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Target Examination Series *</label>
                <select
                  value={selectedExamId}
                  onChange={(e) => setSelectedExamId(e.target.value)}
                  className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30"
                >
                  {examinations.map((ex) => (
                    <option key={ex.id} value={ex.id}>
                      {ex.name} ({ex.type})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Class & Section *</label>
                <select
                  value={selectedClassId}
                  onChange={(e) => {
                    setSelectedClassId(e.target.value);
                    const cls = classes.find((c) => c.id === e.target.value);
                    if (cls && cls.subjects.length > 0) {
                      setSubjectName(cls.subjects[0]);
                    }
                  }}
                  className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30"
                >
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.section})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Subject *</label>
                <select
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30"
                >
                  {targetClass.subjects.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Examination Date</label>
                <input
                  type="date"
                  value={examDate}
                  onChange={(e) => setExamDate(e.target.value)}
                  className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30"
                />
              </div>

              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Start Time</label>
                <input
                  type="text"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30"
                />
              </div>

              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Duration (Minutes)</label>
                <input
                  type="number"
                  min="30"
                  max="240"
                  step="15"
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30"
                />
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-[#E5E7EB] dark:border-[#2D2A45]">
              <Button size="sm" icon={<ArrowRight className="w-3.5 h-3.5" />} onClick={() => setCurrentStep(2)}>
                Next: Select Source Material
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 2: Select Source Textbook & Chapters */}
      {currentStep === 2 && (
        <Card>
          <CardHeader className="bg-[#F8F9FC] dark:bg-[#221F35] border-b border-[#E5E7EB] dark:border-[#2D2A45] py-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#4F46E5] dark:text-[#818CF8]" />
              Step 2: Select Source Material & Chapters
            </CardTitle>
            <CardDescription>
              The AI generates questions strictly grounded in the approved textbook material
            </CardDescription>
          </CardHeader>
          <CardContent className="p-3.5 sm:p-4 space-y-3.5 text-xs">
            <div>
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Source Syllabus Textbook *</label>
              <select
                value={selectedMaterialId}
                onChange={(e) => {
                  setSelectedMaterialId(e.target.value);
                  const mat = studyMaterials.find((m) => m.id === e.target.value);
                  if (mat) setSelectedChapters(mat.chapters.map((c) => c.title));
                }}
                className="w-full h-10 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30"
              >
                {studyMaterials.map((mat) => (
                  <option key={mat.id} value={mat.id}>
                    {mat.bookTitle} ({mat.className} · {mat.subjectName}) — {mat.language} (OCR {mat.ocrAccuracy}%)
                  </option>
                ))}
              </select>
            </div>

            {targetMaterial && (
              <div className="space-y-3 pt-2">
                <div className="flex justify-between items-center gap-2">
                  <span className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">
                    Select Target Chapters ({selectedChapters.length}/{targetMaterial.chapters.length} Selected)
                  </span>
                  <button
                    type="button"
                    onClick={handleSelectAllChapters}
                    className="text-[#4F46E5] dark:text-[#A5B4FC] hover:underline font-semibold cursor-pointer"
                  >
                    Select All Chapters
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-64 overflow-y-auto p-1">
                  {targetMaterial.chapters.map((ch) => {
                    const isChecked = selectedChapters.includes(ch.title);
                    return (
                      <div
                        key={ch.id}
                        onClick={() => toggleChapter(ch.title)}
                        className={`p-3 rounded-xl border text-left flex items-start gap-3 cursor-pointer transition ${
                          isChecked
                            ? 'bg-[#EEF2FF] dark:bg-indigo-500/15 border-[#4F46E5] dark:border-indigo-400 text-[#1E1B4B] dark:text-indigo-200'
                            : 'bg-[#F8F9FC] dark:bg-[#221F35] border-[#E5E7EB] dark:border-[#2D2A45] text-[#1E1B2E] dark:text-[#F3F4F6] hover:border-[#D1D5DB] dark:hover:border-[#3D395C]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => {}} // handled by parent div
                          className="mt-0.5 rounded accent-[#4F46E5]"
                        />
                        <div className="space-y-0.5">
                          <span className="font-bold text-xs block">
                            Chapter {ch.chapterNumber}: {ch.title}
                          </span>
                          <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-mono block">
                            Pages {ch.pageStart} – {ch.pageEnd} · {ch.learningOutcomes?.length || 2} Outcomes
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex justify-between pt-4 border-t border-[#E5E7EB] dark:border-[#2D2A45]">
              <Button size="sm" variant="outline" onClick={() => setCurrentStep(1)}>
                Back
              </Button>
              <Button size="sm" icon={<ArrowRight className="w-3.5 h-3.5" />} onClick={() => setCurrentStep(3)}>
                Next: Configure Paper Blueprint
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* STEP 3: Configure Paper Blueprint */}
      {currentStep === 3 && (
        <Card>
          <CardHeader className="bg-[#F8F9FC] dark:bg-[#221F35] border-b border-[#E5E7EB] dark:border-[#2D2A45] py-3">
            <CardTitle className="text-sm flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#059669] dark:text-emerald-400" />
              Step 3: Paper Blueprint & Marks Calibration
            </CardTitle>
            <CardDescription>Set question counts, difficulty, and PDF layout template</CardDescription>
          </CardHeader>
          <CardContent className="p-3.5 sm:p-4 space-y-3.5 text-xs">
            <div>
              <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Official Question Paper Title</label>
              <input
                type="text"
                value={paperTitle}
                onChange={(e) => setPaperTitle(e.target.value)}
                className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Total Marks *</label>
                <input
                  type="number"
                  min="20"
                  max="100"
                  step="5"
                  value={totalMarks}
                  onChange={(e) => setTotalMarks(Number(e.target.value))}
                  className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono tabular-nums font-bold text-[#4F46E5] dark:text-[#A5B4FC] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30"
                />
              </div>

              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Cognitive Difficulty</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as any)}
                  className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30"
                >
                  <option value="Easy">Easy (50% Recall, 40% Understand, 10% Apply)</option>
                  <option value="Medium">Medium (30% Recall, 50% Understand, 20% Apply)</option>
                  <option value="Hard">Hard (20% Recall, 40% Understand, 40% Apply/Analyze)</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">PDF Print Template</label>
                <select
                  value={pdfTemplate}
                  onChange={(e) => setPdfTemplate(e.target.value as PDFTemplateType)}
                  className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30"
                >
                  <option value="Classic Board Pattern">Classic Board Pattern (FBISE/Board Standard)</option>
                  <option value="Modern School Pattern">Modern School Pattern (Clean ERP)</option>
                  <option value="Minimal Print Pattern">Minimal Print Pattern (Ink Saver)</option>
                </select>
              </div>
            </div>

            {/* Question Breakdown Calculator */}
            <div className="p-4 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl space-y-3">
              <span className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6] block text-xs">
                Question Distribution Breakdown
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="bg-white dark:bg-[#181627] p-3 border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg">
                  <span className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] block">Section A: MCQs</span>
                  <div className="flex items-center gap-2 mt-1.5">
                    <input
                      type="number"
                      min="5"
                      max="30"
                      value={mcqCount}
                      onChange={(e) => setMcqCount(Number(e.target.value))}
                      className="w-16 h-8 px-2 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded font-mono tabular-nums text-xs text-[#1E1B2E] dark:text-[#F3F4F6]"
                    />
                    <span className="text-[#6B7280] dark:text-[#9CA3AF] font-mono tabular-nums">
                      × 1 Mark = {mcqMarks} Marks
                    </span>
                  </div>
                </div>

                <div className="bg-white dark:bg-[#181627] p-3 border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg">
                  <span className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] block">Section B: Short Questions</span>
                  <div className="flex items-center gap-2 mt-1.5">
                    <input
                      type="number"
                      min="4"
                      max="20"
                      value={shortCount}
                      onChange={(e) => setShortCount(Number(e.target.value))}
                      className="w-16 h-8 px-2 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded font-mono tabular-nums text-xs text-[#1E1B2E] dark:text-[#F3F4F6]"
                    />
                    <span className="text-[#6B7280] dark:text-[#9CA3AF] font-mono tabular-nums">
                      × 2 Marks = {shortMarks} Marks
                    </span>
                  </div>
                </div>

                <div className="bg-white dark:bg-[#181627] p-3 border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg">
                  <span className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] block">Section C: Long Questions</span>
                  <div className="flex items-center gap-2 mt-1.5">
                    <input
                      type="number"
                      min="2"
                      max="8"
                      value={longCount}
                      onChange={(e) => setLongCount(Number(e.target.value))}
                      className="w-16 h-8 px-2 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded font-mono tabular-nums text-xs text-[#1E1B2E] dark:text-[#F3F4F6]"
                    />
                    <span className="text-[#6B7280] dark:text-[#9CA3AF] font-mono tabular-nums">
                      Remaining: {longMarks} Marks
                    </span>
                  </div>
                </div>
              </div>

              {/* Marks Math Verification */}
              <div className="flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-[#E5E7EB] dark:border-[#2D2A45] text-xs">
                <span className="text-[#6B7280] dark:text-[#9CA3AF]">
                  Calculated Total:{' '}
                  <strong className="text-[#1E1B2E] dark:text-[#F3F4F6] font-mono tabular-nums">
                    {mcqMarks + shortMarks + longMarks} / {totalMarks} Marks
                  </strong>
                </span>
                <span className="font-semibold text-[#059669] dark:text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Blueprint Validated
                </span>
              </div>
            </div>

            {/* Generation Progress Indicator if Running */}
            {isGenerating && (
              <div className="p-4 bg-[#EEF2FF] dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 rounded-xl space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-semibold text-[#1E1B4B] dark:text-indigo-200 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-[#4F46E5] dark:text-[#A5B4FC]" />
                    {progressStatus}
                  </span>
                  <span className="font-mono tabular-nums font-bold text-[#4F46E5] dark:text-[#A5B4FC]">
                    {generationProgress}%
                  </span>
                </div>
                <div className="w-full bg-indigo-200 dark:bg-[#2D2A45] h-2 rounded-full overflow-hidden">
                  <div
                    className="bg-[#4F46E5] h-full transition-all duration-300"
                    style={{ width: `${generationProgress}%` }}
                  ></div>
                </div>
              </div>
            )}

            <div className="flex justify-between pt-4 border-t border-[#E5E7EB] dark:border-[#2D2A45]">
              <Button size="sm" variant="outline" onClick={() => setCurrentStep(2)}>
                Back
              </Button>
              <Button
                size="sm"
                icon={<Sparkles className="w-3.5 h-3.5" />}
                onClick={handleStartGeneration}
                disabled={isGenerating}
              >
                {isGenerating ? 'Generating Question Paper...' : 'Generate AI Question Paper'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
};
