import React, { useState } from 'react';
import {
  Sparkles,
  BookOpen,
  CheckCircle2,
  AlertCircle,
  FileText,
  Plus,
  Trash2,
  Copy,
  Check,
  HelpCircle,
  ArrowRight,
  Bookmark,
  Layers,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { mockQuestions, mockTextbooks } from '../../services/mockData';
import { QuestionItem } from '../../types';
import { useSchoolData } from '../../context/SchoolDataContext';

export const QuestionGenerationView: React.FC = () => {
  const { showToast } = useSchoolData();
  const [selectedBook, setSelectedBook] = useState('tb-phy-10');
  const [selectedChapter, setSelectedChapter] = useState('ch-phy-10');
  const [questionType, setQuestionType] = useState<'mcq' | 'short' | 'long'>('mcq');
  const [difficulty, setDifficulty] = useState<'Easy' | 'Medium' | 'Hard'>('Medium');
  const [bloomLevel, setBloomLevel] = useState<QuestionItem['bloomLevel']>('Understanding');
  const [questionCount, setQuestionCount] = useState(3);

  const [questionsList, setQuestionsList] = useState<QuestionItem[]>(mockQuestions);
  const [isGenerating, setIsGenerating] = useState(false);
  const [activeQuestion, setActiveQuestion] = useState<QuestionItem>(mockQuestions[0]);
  const [notification, setNotification] = useState<string | null>(null);

  const triggerMockGenerate = () => {
    setIsGenerating(true);
    setTimeout(() => {
      setIsGenerating(false);
      const newQuestion: QuestionItem = {
        id: `q-gen-${Date.now()}`,
        textbookId: selectedBook,
        chapterId: selectedChapter,
        chapterTitle: 'Simple Harmonic Motion and Waves',
        pageRef: 12,
        sourcePassageSnippet:
          'A wave is a disturbance in the medium which causes the particles of the medium to undergo vibratory motion about their mean position in equal intervals of time. Longitudinal waves consist of compressions and rarefactions.',
        type: questionType,
        difficulty: difficulty,
        bloomLevel: bloomLevel,
        marks: questionType === 'mcq' ? 1 : questionType === 'short' ? 4 : 6,
        questionText:
          questionType === 'mcq'
            ? 'In a longitudinal mechanical wave propagating through air, the regions where particles are crowded together are called:'
            : questionType === 'short'
            ? 'State the definition of a mechanical wave and explain why compressions and rarefactions form in longitudinal waves.'
            : 'Formulate a comprehensive mathematical model for mechanical wave propagation (v = fλ) with experimental laboratory proof using a ripple tank.',
        options:
          questionType === 'mcq'
            ? ['Rarefactions', 'Compressions', 'Crests', 'Troughs']
            : undefined,
        correctOptionIndex: questionType === 'mcq' ? 1 : undefined,
        expectedAnswer:
          'Regions where particles are crowded together with higher pressure are called Compressions, whereas regions of lower pressure where particles are spread apart are called Rarefactions.',
        markingScheme: [
          '1 mark: Correct identification of compression region',
          '1 mark: Physical relation to pressure density',
        ],
        validationStatus: 'verified',
        discriminationIndex: 0.46,
        difficultyIndex: 0.62,
      };
      setQuestionsList([newQuestion, ...questionsList]);
      setActiveQuestion(newQuestion);
      setNotification('Generated 1 new source-grounded question linked to Page 12.');
      setTimeout(() => setNotification(null), 4000);
    }, 700);
  };

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <PageHeader
        kicker="Curriculum Grounded · Module C2"
        title="Source-Grounded Question Generation"
        description="Synthesize verifiable MCQs, short questions, and long questions strictly anchored to textbook chapters and passages."
      />

      {notification && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-lg flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300">
          <span className="flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            {notification}
          </span>
        </div>
      )}

      {/* Main Grid: Generator Controls (4 cols) + Interactive Question Editor & Source Inspector (8 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column (4 cols): AI Prompt Parameter Form */}
        <div className="lg:col-span-4 space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Generation Parameters</CardTitle>
              <CardDescription>Select textbook grounding target</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3.5 text-xs">
              {/* Textbook Select */}
              <div>
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Textbook Source</label>
                <select
                  value={selectedBook}
                  onChange={(e) => setSelectedBook(e.target.value)}
                  className="w-full h-9 px-3 border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] font-medium focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
                >
                  {mockTextbooks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.title}
                    </option>
                  ))}
                </select>
              </div>

              {/* Chapter Select */}
              <div>
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Target Chapter</label>
                <select
                  value={selectedChapter}
                  onChange={(e) => setSelectedChapter(e.target.value)}
                  className="w-full h-9 px-3 border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
                >
                  <option value="ch-phy-10">Ch 10: Simple Harmonic Motion & Waves</option>
                  <option value="ch-phy-11">Ch 11: Sound</option>
                  <option value="ch-phy-12">Ch 12: Geometrical Optics</option>
                  <option value="ch-phy-13">Ch 13: Electrostatics</option>
                </select>
              </div>

              {/* Question Type Filter Tabs */}
              <div>
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Question Type</label>
                <div className="grid grid-cols-3 gap-1 p-1 bg-[#F3F4F6] dark:bg-[#221F35] rounded-lg text-center">
                  {(['mcq', 'short', 'long'] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => setQuestionType(t)}
                      className={`py-1.5 rounded-md font-medium transition uppercase cursor-pointer ${
                        questionType === t
                          ? 'bg-white dark:bg-[#181627] text-[#1E1B2E] dark:text-[#F3F4F6] shadow-xs font-bold'
                          : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              {/* Difficulty & Bloom Taxonomy */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Difficulty</label>
                  <select
                    value={difficulty}
                    onChange={(e) => setDifficulty(e.target.value as any)}
                    className="w-full h-9 px-2.5 border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
                  >
                    <option value="Easy">Easy</option>
                    <option value="Medium">Medium</option>
                    <option value="Hard">Hard</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Bloom Taxonomy</label>
                  <select
                    value={bloomLevel}
                    onChange={(e) => setBloomLevel(e.target.value as any)}
                    className="w-full h-9 px-2.5 border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
                  >
                    <option value="Remembering">Remembering</option>
                    <option value="Understanding">Understanding</option>
                    <option value="Applying">Applying</option>
                    <option value="Analyzing">Analyzing</option>
                    <option value="Evaluating">Evaluating</option>
                    <option value="Creating">Creating</option>
                  </select>
                </div>
              </div>

              {/* Number of Items */}
              <div>
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
                  Batch Quantity: <span className="font-mono text-[#4F46E5] dark:text-[#818CF8] tabular-nums">{questionCount} Items</span>
                </label>
                <input
                  type="range"
                  min={1}
                  max={5}
                  value={questionCount}
                  onChange={(e) => setQuestionCount(Number(e.target.value))}
                  className="w-full cursor-pointer accent-[#4F46E5]"
                />
              </div>

              {/* Generate Trigger Button */}
              <Button
                className="w-full mt-2"
                onClick={triggerMockGenerate}
                disabled={isGenerating}
                icon={<Sparkles className="w-4 h-4" />}
              >
                {isGenerating ? 'Synthesizing Grounded Items...' : 'Generate Questions with AI'}
              </Button>
            </CardContent>
          </Card>

          {/* Quick List of Available Questions */}
          <Card>
            <CardHeader className="py-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xs uppercase tracking-wider text-[#6B7280] dark:text-[#9CA3AF]">
                  Generated & Banked Items
                </CardTitle>
                <span className="text-[11px] font-mono text-[#4F46E5] dark:text-[#818CF8] tabular-nums">{questionsList.length} Items</span>
              </div>
            </CardHeader>
            <CardContent className="p-2.5 space-y-1.5 max-h-72 overflow-y-auto">
              {questionsList.map((q) => {
                const isSelected = q.id === activeQuestion.id;
                return (
                  <div
                    key={q.id}
                    onClick={() => setActiveQuestion(q)}
                    className={`p-2.5 rounded-lg border text-xs cursor-pointer transition ${
                      isSelected
                        ? 'border-[#4F46E5] bg-[#EEF2FF]/70 dark:bg-indigo-500/15 dark:border-indigo-400'
                        : 'border-[#E5E7EB] dark:border-[#2D2A45] hover:bg-[#F8F9FC] dark:hover:bg-[#221F35]'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-mono font-bold uppercase text-[#4F46E5] dark:text-[#818CF8]">{q.type}</span>
                      <span className="text-[#6B7280] dark:text-[#9CA3AF] font-mono tabular-nums">Page {q.pageRef} · {q.marks}m</span>
                    </div>
                    <p className="font-medium text-[#1E1B2E] dark:text-[#F3F4F6] mt-1 line-clamp-2">{q.questionText}</p>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>

        {/* Right Column (8 cols): Interactive Editor & Source Passage Citation */}
        <div className="lg:col-span-8 space-y-4">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-sm sm:text-base">Question Workspace & Proof Anchor</CardTitle>
                  <span className="text-[11px] font-mono text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 px-2 py-0.5 rounded">
                    Verified Grounded
                  </span>
                </div>
                <CardDescription>
                  {activeQuestion.chapterTitle} · {activeQuestion.difficulty} · {activeQuestion.bloomLevel} Level
                </CardDescription>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setQuestionsList((prev) =>
                      prev.some((q) => q.id === activeQuestion.id)
                        ? prev.map((q) => (q.id === activeQuestion.id ? activeQuestion : q))
                        : [activeQuestion, ...prev]
                    );
                    showToast({
                      type: 'success',
                      message: 'Question saved to tenant question bank.',
                      description: `Anchored to ${activeQuestion.chapterTitle} (Page ${activeQuestion.pageRef}).`,
                    });
                  }}
                >
                  Save to Bank
                </Button>
              </div>
            </CardHeader>

            <CardContent className="space-y-4 text-xs">
              {/* Grounded Textbook Passage Citation Strip */}
              <div className="p-4 bg-gradient-to-br from-[#1E1B4B] to-[#312E81] text-indigo-100 rounded-xl space-y-2 border border-[#3730A3]">
                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-indigo-200 border-b border-white/10 pb-1.5 font-mono">
                  <span className="flex items-center gap-1.5 text-indigo-300 font-semibold">
                    <Bookmark className="w-3.5 h-3.5" />
                    SOURCE PASSAGE CITATION: PAGE {activeQuestion.pageRef}
                  </span>
                  <span>FBISE TEXTBOOK PASSAGE</span>
                </div>
                <blockquote className="italic text-indigo-100/90 leading-relaxed font-sans">
                  "{activeQuestion.sourcePassageSnippet}"
                </blockquote>
              </div>

              {/* Editable Question Statement */}
              <div>
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
                  Question Statement ({activeQuestion.marks} Marks)
                </label>
                <textarea
                  value={activeQuestion.questionText}
                  onChange={(e) =>
                    setActiveQuestion({ ...activeQuestion, questionText: e.target.value })
                  }
                  rows={3}
                  className="w-full p-3 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5] font-medium text-[#1E1B2E] dark:text-[#F3F4F6] text-xs leading-relaxed"
                />
              </div>

              {/* Urdu Question Text if applicable */}
              {activeQuestion.questionTextUrdu && (
                <div className="text-right" dir="rtl">
                  <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1 text-left" dir="ltr">
                    Urdu Statement Preview (اردو متن)
                  </label>
                  <p className="p-3 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl font-serif text-sm leading-loose text-[#1E1B2E] dark:text-[#F3F4F6]">
                    {activeQuestion.questionTextUrdu}
                  </p>
                </div>
              )}

              {/* MCQ Options Display */}
              {activeQuestion.type === 'mcq' && activeQuestion.options && (
                <div className="space-y-2">
                  <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">
                    Four Multiple Choice Options (Marked Key)
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {activeQuestion.options.map((opt, idx) => {
                      const isCorrect = idx === activeQuestion.correctOptionIndex;
                      return (
                        <div
                          key={idx}
                          onClick={() => setActiveQuestion({ ...activeQuestion, correctOptionIndex: idx })}
                          className={`p-2.5 rounded-lg border flex items-center justify-between cursor-pointer transition ${
                            isCorrect
                              ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-500/15 dark:border-emerald-400 shadow-xs'
                              : 'border-[#E5E7EB] dark:border-[#2D2A45] hover:bg-[#F8F9FC] dark:hover:bg-[#221F35]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`w-5 h-5 rounded-full flex items-center justify-center font-bold text-[10px] shrink-0 ${
                                isCorrect
                                  ? 'bg-[#059669] text-white'
                                  : 'bg-[#F3F4F6] dark:bg-[#221F35] text-[#6B7280] dark:text-[#9CA3AF]'
                              }`}
                            >
                              {String.fromCharCode(65 + idx)}
                            </span>
                            <span className="font-medium text-[#1E1B2E] dark:text-[#F3F4F6] truncate">{opt}</span>
                          </div>
                          {isCorrect && (
                            <span className="text-[10px] text-emerald-700 dark:text-emerald-300 font-bold font-mono shrink-0 ml-2">
                              CORRECT KEY
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Model Answer / Rubric */}
              <div>
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
                  Expected Answer & Marking Rubric
                </label>
                <div className="p-3 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl space-y-2 text-xs">
                  <p className="text-[#1E1B2E] dark:text-[#F3F4F6] leading-relaxed">{activeQuestion.expectedAnswer}</p>
                  {activeQuestion.markingScheme && (
                    <div className="pt-2 border-t border-[#E5E7EB] dark:border-[#2D2A45] space-y-1">
                      <p className="text-[11px] font-semibold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider">
                        Marking Breakdown:
                      </p>
                      {activeQuestion.markingScheme.map((scheme, sIdx) => (
                        <p key={sIdx} className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-mono">
                          • {scheme}
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Psychometric Difficulty Indicator */}
              <div className="flex flex-wrap items-center justify-between gap-2 p-3 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">Historical Calibration:</span>
                  <span className="font-mono tabular-nums">Difficulty p = {activeQuestion.difficultyIndex || 0.65}</span>
                  <span>·</span>
                  <span className="font-mono tabular-nums">Discrimination D = {activeQuestion.discriminationIndex || 0.48}</span>
                </div>
                <span className="text-emerald-700 dark:text-emerald-300 font-semibold font-mono">Ideal Item</span>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
