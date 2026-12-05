import React, { useState } from 'react';
import {
  FileText,
  Sliders,
  CheckCircle2,
  AlertCircle,
  FileBox,
  Printer,
  Sparkles,
  Layers,
  Clock,
  Award,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { mockBlueprints, mockQuestions } from '../../services/mockData';
import { PaperBlueprint } from '../../types';

export const PaperBlueprintBuilder: React.FC = () => {
  const [selectedBlueprint, setSelectedBlueprint] = useState<PaperBlueprint>(mockBlueprints[0]);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [isAssembling, setIsAssembling] = useState(false);
  const [assembledStatus, setAssembledStatus] = useState(selectedBlueprint.status);

  // Form states
  const [title, setTitle] = useState(selectedBlueprint.title);
  const [totalMarks, setTotalMarks] = useState(selectedBlueprint.totalMarks);
  const [duration, setDuration] = useState(selectedBlueprint.durationMinutes);
  const [boardPattern, setBoardPattern] = useState(selectedBlueprint.boardPattern);
  const [easyRatio, setEasyRatio] = useState(selectedBlueprint.difficultyRatio.easy);
  const [mediumRatio, setMediumRatio] = useState(selectedBlueprint.difficultyRatio.medium);
  const [hardRatio, setHardRatio] = useState(selectedBlueprint.difficultyRatio.hard);
  const [excludePrevious, setExcludePrevious] = useState(selectedBlueprint.excludePreviousExamPapers);

  const difficultySum = easyRatio + mediumRatio + hardRatio;
  const isRatioValid = difficultySum === 100;

  const handleAssemblePaper = () => {
    setIsAssembling(true);
    setTimeout(() => {
      setIsAssembling(false);
      setAssembledStatus('assembled');
      setShowPreviewModal(true);
    }, 600);
  };

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <PageHeader
        kicker="Board Calibration · Module C3"
        title="Paper Blueprint & Assembly Builder"
        description="Configure curriculum weightage matrix, cognitive difficulty balance, and assemble full printable examination papers."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              icon={<Printer className="w-3.5 h-3.5" />}
              onClick={() => setShowPreviewModal(true)}
            >
              Printable Paper Preview
            </Button>
            <Button
              size="sm"
              icon={<Sparkles className="w-3.5 h-3.5" />}
              onClick={handleAssemblePaper}
              disabled={!isRatioValid || isAssembling}
            >
              {isAssembling ? 'Assembling Paper...' : 'Assemble Paper (AI)'}
            </Button>
          </>
        }
      />

      {/* Main Grid: Blueprint Configuration (7 cols) + Summary Matrix (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column (7 cols): Blueprint Parameters Form */}
        <div className="lg:col-span-7 space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="text-sm">Blueprint Parameters</CardTitle>
              <CardDescription>Setup standard board specifications and duration</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Examination Title</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full h-9 px-3 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg font-medium text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Board Pattern</label>
                  <select
                    value={boardPattern}
                    onChange={(e) => setBoardPattern(e.target.value as any)}
                    className="w-full h-9 px-2.5 border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg bg-white dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
                  >
                    <option value="Federal Board Pattern">Federal Board (FBISE)</option>
                    <option value="Cambridge Pattern">Cambridge CAIE</option>
                    <option value="Standard School Pattern">Standard School Model</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Total Marks</label>
                  <input
                    type="number"
                    value={totalMarks}
                    onChange={(e) => setTotalMarks(Number(e.target.value))}
                    className="w-full h-9 px-3 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg font-mono font-bold tabular-nums text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">Duration (Minutes)</label>
                  <input
                    type="number"
                    value={duration}
                    onChange={(e) => setDuration(Number(e.target.value))}
                    className="w-full h-9 px-3 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg font-mono tabular-nums text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
                  />
                </div>
              </div>

              {/* Chapter Weightage Table */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">Chapter Weightage Allocations</label>
                  <span className="font-mono text-[#4F46E5] dark:text-[#818CF8] font-medium">100% Total Coverage</span>
                </div>
                <div className="border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl overflow-x-auto">
                  <table className="sp-data-table w-full text-left text-xs">
                    <thead>
                      <tr>
                        <th className="p-2.5">Chapter Title</th>
                        <th className="p-2.5 text-right">Weightage</th>
                        <th className="p-2.5 text-right">Assigned Marks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedBlueprint.chapterWeightage.map((ch, idx) => (
                        <tr key={idx}>
                          <td className="p-2.5 font-medium text-[#1E1B2E] dark:text-[#F3F4F6]">{ch.chapterTitle}</td>
                          <td className="p-2.5 text-right font-mono tabular-nums text-[#4F46E5] dark:text-[#818CF8]">{ch.weightagePercent}%</td>
                          <td className="p-2.5 text-right font-mono font-bold tabular-nums text-[#1E1B2E] dark:text-[#F3F4F6]">{ch.marks}m</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Cognitive Difficulty Sliders */}
              <div className="p-4 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">Difficulty Ratio Balance</span>
                  <span
                    className={`font-mono text-[11px] font-bold tabular-nums ${
                      isRatioValid ? 'text-[#059669] dark:text-emerald-400' : 'text-[#E11D48] dark:text-rose-400'
                    }`}
                  >
                    Sum: {difficultySum}% {isRatioValid ? '(Valid 100%)' : '(Must sum to 100%)'}
                  </span>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-emerald-700 dark:text-emerald-300 font-medium">Easy ({easyRatio}%)</span>
                    <span className="text-amber-700 dark:text-amber-300 font-medium">Medium ({mediumRatio}%)</span>
                    <span className="text-rose-700 dark:text-rose-300 font-medium">Hard ({hardRatio}%)</span>
                  </div>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      value={easyRatio}
                      onChange={(e) => setEasyRatio(Number(e.target.value))}
                      className="w-1/3 h-8 px-2 bg-white dark:bg-[#181627] text-[#1E1B2E] dark:text-[#F3F4F6] border border-emerald-300 dark:border-emerald-500/40 rounded-lg font-mono text-center tabular-nums"
                    />
                    <input
                      type="number"
                      value={mediumRatio}
                      onChange={(e) => setMediumRatio(Number(e.target.value))}
                      className="w-1/3 h-8 px-2 bg-white dark:bg-[#181627] text-[#1E1B2E] dark:text-[#F3F4F6] border border-amber-300 dark:border-amber-500/40 rounded-lg font-mono text-center tabular-nums"
                    />
                    <input
                      type="number"
                      value={hardRatio}
                      onChange={(e) => setHardRatio(Number(e.target.value))}
                      className="w-1/3 h-8 px-2 bg-white dark:bg-[#181627] text-[#1E1B2E] dark:text-[#F3F4F6] border border-rose-300 dark:border-rose-500/40 rounded-lg font-mono text-center tabular-nums"
                    />
                  </div>
                </div>
              </div>

              {/* Exclusion Toggle */}
              <div className="flex items-center justify-between gap-3 p-3 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl">
                <div>
                  <p className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">Exclude Past 3 Years Exam Items</p>
                  <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                    Prevents question repetition and guarantees novel assessment
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={excludePrevious}
                  onChange={(e) => setExcludePrevious(e.target.checked)}
                  className="w-4 h-4 accent-[#4F46E5] cursor-pointer shrink-0"
                />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column (5 cols): Paper Structure & Marks Breakdown */}
        <div className="lg:col-span-5 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Paper Assembly Blueprint Matrix</CardTitle>
              <CardDescription>Sectional structure & mark distributions</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              {/* Sectional Breakdown Cards */}
              <div className="space-y-2.5">
                <div className="p-3 bg-[#EEF2FF]/70 dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 rounded-lg">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">Section A: Objective (MCQs)</span>
                    <span className="font-mono text-[#4F46E5] dark:text-[#818CF8] font-bold tabular-nums">15 Marks</span>
                  </div>
                  <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                    15 compulsory items · 20 minutes duration · 4 options with single key
                  </p>
                </div>

                <div className="p-3 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">Section B: Short Conceptual Questions</span>
                    <span className="font-mono text-[#1E1B2E] dark:text-[#F3F4F6] font-bold tabular-nums">36 Marks</span>
                  </div>
                  <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                    Attempt 9 out of 12 questions · 4 marks each · Bloom Understanding/Applying
                  </p>
                </div>

                <div className="p-3 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">Section C: Descriptive / Numerical Problems</span>
                    <span className="font-mono text-[#1E1B2E] dark:text-[#F3F4F6] font-bold tabular-nums">24 Marks</span>
                  </div>
                  <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
                    Attempt 3 out of 4 questions · 8 marks each (Theory 4m + Numerical 4m)
                  </p>
                </div>
              </div>

              {/* Marks Summary Box */}
              <div className="p-4 bg-gradient-to-br from-[#1E1B4B] to-[#312E81] text-white rounded-xl space-y-2 font-mono border border-[#3730A3]">
                <div className="flex items-center justify-between text-[11px] text-indigo-200">
                  <span>TOTAL EXAMINATION MARKS</span>
                  <span className="text-emerald-400 font-bold">VALIDATED</span>
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-3xl font-extrabold tabular-nums">75 Marks</span>
                  <span className="text-xs text-indigo-200">150 Minutes (2.5 hrs)</span>
                </div>
                <p className="text-[11px] text-indigo-200/80 font-sans pt-1 border-t border-white/15">
                  Compliant with Federal Board (FBISE) SSC-II Examination Blueprint.
                </p>
              </div>

              <Button
                variant="outline"
                className="w-full"
                onClick={() => setShowPreviewModal(true)}
              >
                Inspect Full Paper Layout
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Full Examination Paper Preview Modal (Print-Ready) */}
      {showPreviewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-[#0F0E1A]/75 backdrop-blur-xs">
          <div className="w-full max-w-4xl bg-white dark:bg-[#181627] rounded-xl shadow-2xl border border-[#E5E7EB] dark:border-[#2D2A45] max-h-[92dvh] flex flex-col overflow-hidden">
            {/* Modal Action Bar */}
            <div className="px-4 sm:px-6 py-3 border-b border-[#E5E7EB] dark:border-[#2D2A45] flex flex-wrap items-center justify-between gap-2 bg-[#F8F9FC] dark:bg-[#221F35] no-print">
              <div>
                <h3 className="font-bold text-sm text-[#1E1B2E] dark:text-[#F3F4F6]">Examination Paper Print Preview</h3>
                <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">Formatted according to Board Printing Standards</p>
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  icon={<Printer className="w-3.5 h-3.5" />}
                  onClick={() => window.print()}
                >
                  Print Paper
                </Button>
                <Button size="sm" onClick={() => setShowPreviewModal(false)}>
                  Close
                </Button>
              </div>
            </div>

            {/* Printable Paper Content — intentionally crisp white paper canvas */}
            <div className="p-4 sm:p-8 overflow-y-auto space-y-6 printable-card bg-white text-xs font-serif leading-relaxed text-black">
              {/* Paper Header */}
              <div className="text-center border-b-2 border-black pb-4 space-y-1">
                <h2 className="text-base font-bold uppercase tracking-wider">
                  Beaconhouse Model School (Islamabad Campus)
                </h2>
                <h3 className="text-sm font-semibold">
                  FIRST TERM EXAMINATION 2026 · PHYSICS SSC-II (GRADE 10)
                </h3>
                <div className="flex flex-wrap justify-between gap-2 text-xs pt-2 font-mono">
                  <span>Time Allowed: 2 Hours 30 Minutes</span>
                  <span>Total Marks: 75</span>
                </div>
              </div>

              {/* Student Details Fields */}
              <div className="flex flex-wrap justify-between gap-2 border-b border-gray-300 pb-3 font-sans text-xs">
                <span>Roll No: ________________</span>
                <span>Candidate Name: ________________________</span>
                <span>Section: _______</span>
              </div>

              {/* Section A */}
              <div className="space-y-3">
                <div className="flex flex-wrap justify-between gap-2 font-bold border-b border-black pb-1 uppercase font-sans">
                  <span>SECTION — A (Marks 15)</span>
                  <span>Time: 20 Minutes</span>
                </div>
                <p className="italic font-sans text-[11px]">
                  Note: All questions from Section 'A' are compulsory. Four options are provided for each question.
                </p>

                <div className="space-y-3 font-sans">
                  <div className="space-y-1">
                    <p className="font-medium">
                      Q1. Which component of weight provides the restoring force for the oscillating bob of a simple pendulum?
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-1 pl-2 sm:pl-4 text-xs font-serif">
                      <span>(A) mg cos(θ)</span>
                      <span>(B) mg sin(θ)</span>
                      <span>(C) mg tan(θ)</span>
                      <span>(D) mv² / r</span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <p className="font-medium">
                      Q2. If the separation distance between two identical point charges is doubled, the electrostatic force between them becomes:
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-1 pl-2 sm:pl-4 text-xs font-serif">
                      <span>(A) Doubled</span>
                      <span>(B) Halved</span>
                      <span>(C) One-fourth</span>
                      <span>(D) Four times</span>
                    </div>
                  </div>

                  <div className="space-y-1">
                    <p className="font-medium">
                      Q3. The standard audible frequency range for an average healthy human ear is:
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-1 pl-2 sm:pl-4 text-xs font-serif">
                      <span>(A) 10 Hz to 10 kHz</span>
                      <span>(B) 20 Hz to 20 kHz</span>
                      <span>(C) 50 Hz to 50 kHz</span>
                      <span>(D) 100 Hz to 25 kHz</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Section B */}
              <div className="space-y-3 pt-2">
                <div className="flex justify-between font-bold border-b border-black pb-1 uppercase font-sans">
                  <span>SECTION — B (Marks 36)</span>
                  <span>Short Questions</span>
                </div>
                <p className="italic font-sans text-[11px]">
                  Note: Attempt any NINE questions from Section 'B'. All questions carry equal marks (4 marks each).
                </p>
                <div className="space-y-2 pl-2">
                  <p>1. Differentiate between transverse and longitudinal waves with one physical example each. (4m)</p>
                  <p>2. A vibrator in a ripple tank produces waves with frequency 30 Hz and wavelength 4.5 cm. Calculate velocity. (4m)</p>
                  <p>3. State Snell's Law and explain the physical significance of the refractive index of glass. (4m)</p>
                  <p>4. Explain Coulomb's Law of electrostatics and state the SI unit of electric charge. (4m)</p>
                  <p>5. What is Simple Harmonic Motion? State two necessary conditions for a body to execute SHM. (4m)</p>
                </div>
              </div>

              {/* Section C */}
              <div className="space-y-3 pt-2">
                <div className="flex justify-between font-bold border-b border-black pb-1 uppercase font-sans">
                  <span>SECTION — C (Marks 24)</span>
                  <span>Long / Descriptive Questions</span>
                </div>
                <p className="italic font-sans text-[11px]">
                  Note: Attempt any THREE questions from Section 'C'. All questions carry equal marks (8 marks each).
                </p>
                <div className="space-y-2 pl-2">
                  <p>
                    Q3. (a) Explain the conditions required for Total Internal Reflection. Describe with a labeled diagram how an optical fiber transmits light data. (4m)<br />
                    (b) A concave mirror has a focal length of 15 cm. If an object is placed 30 cm from the mirror, find the image distance and nature. (4m)
                  </p>
                  <p>
                    Q4. (a) Define capacitance. Derive equivalent capacitance formulas for series and parallel combinations. (4m)<br />
                    (b) Two capacitors of 6 µF and 12 µF are connected in series across a 12V battery. Find charge on each capacitor. (4m)
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
