import React, { useState } from 'react';
import {
  CopyCheck,
  AlertTriangle,
  CheckCircle2,
  GitCompare,
  TrendingUp,
  FileText,
  Trash2,
  Check,
  ArrowRight,
  ShieldAlert,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';

interface DuplicateComparisonItem {
  id: string;
  similarityScore: number;
  subject: string;
  newQuestion: {
    text: string;
    type: string;
    marks: number;
    chapter: string;
    page: number;
  };
  existingBankQuestion: {
    id: string;
    text: string;
    type: string;
    marks: number;
    usedIn: string;
    difficultyPValue: number;
    discriminationD: number;
  };
  verdict: 'High Duplicate' | 'Semantic Overlap' | 'Distinct Item';
}

export const DuplicateDetectionView: React.FC = () => {
  const [duplicateItems, setDuplicateItems] = useState<DuplicateComparisonItem[]>([
    {
      id: 'dup-1',
      similarityScore: 89.4,
      subject: 'Physics Grade 10',
      newQuestion: {
        text: 'What is the standard audible frequency range for an average healthy human ear?',
        type: 'MCQ',
        marks: 1,
        chapter: 'Ch 11: Sound',
        page: 36,
      },
      existingBankQuestion: {
        id: 'q-phy-089',
        text: 'State the limits of audibility for normal human hearing in terms of sound frequency.',
        type: 'MCQ',
        marks: 1,
        usedIn: 'Mid-Term Exam 2025 (Section A)',
        difficultyPValue: 0.88,
        discriminationD: 0.22,
      },
      verdict: 'High Duplicate',
    },
    {
      id: 'dup-2',
      similarityScore: 78.2,
      subject: 'Physics Grade 10',
      newQuestion: {
        text: 'Calculate the velocity of water waves if frequency is 30 Hz and distance between consecutive crests is 4.5 cm.',
        type: 'Short',
        marks: 4,
        chapter: 'Ch 10: Simple Harmonic Motion',
        page: 19,
      },
      existingBankQuestion: {
        id: 'q-phy-044',
        text: 'A vibrator in a ripple tank vibrates at 25 Hz producing ripples with wavelength 5 cm. Compute the wave speed.',
        type: 'Short',
        marks: 4,
        usedIn: 'First Term 2024 (Section B)',
        difficultyPValue: 0.44,
        discriminationD: 0.49,
      },
      verdict: 'Semantic Overlap',
    },
  ]);

  const [activeItem, setActiveItem] = useState<DuplicateComparisonItem>(duplicateItems[0]);
  const [resolutionNotice, setResolutionNotice] = useState<string | null>(null);

  const handleResolve = (action: 'replace' | 'keep') => {
    setResolutionNotice(
      action === 'replace'
        ? `Duplicate item replaced with an alternative calibrated question from Ch 11.`
        : `Item approved and marked distinct in question bank.`
    );
    setTimeout(() => setResolutionNotice(null), 4000);
  };

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <PageHeader
        kicker="Anti-Repetition Calibration · Module C4"
        title="Duplicate Detection & Calibration"
        description="Identify semantic question duplicates against past board examination papers and calibrate difficulty indices."
      />

      {resolutionNotice && (
        <div className="p-3 bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 rounded-lg flex items-center justify-between text-xs text-emerald-800 dark:text-emerald-300">
          <span className="flex items-center gap-1.5 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            {resolutionNotice}
          </span>
        </div>
      )}

      {/* Main Comparison Interface */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column (4 cols): Duplicate Flags Queue */}
        <div className="lg:col-span-4 space-y-4">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-sm">Semantic Flags Queue</CardTitle>
                <span className="text-xs text-[#E11D48] dark:text-rose-400 font-semibold font-mono tabular-nums">
                  {duplicateItems.length} Flagged
                </span>
              </div>
              <CardDescription>Select an item to inspect side-by-side</CardDescription>
            </CardHeader>
            <CardContent className="p-2.5 space-y-2">
              {duplicateItems.map((item) => {
                const isSelected = item.id === activeItem.id;
                return (
                  <div
                    key={item.id}
                    onClick={() => setActiveItem(item)}
                    className={`p-3 rounded-xl border text-xs cursor-pointer transition ${
                      isSelected
                        ? 'border-[#4F46E5] bg-[#EEF2FF]/70 dark:bg-indigo-500/15 dark:border-indigo-400 shadow-xs'
                        : 'border-[#E5E7EB] dark:border-[#2D2A45] hover:bg-[#F8F9FC] dark:hover:bg-[#221F35]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">{item.subject}</span>
                      <span className="font-mono text-[11px] font-bold tabular-nums text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-500/15 px-1.5 py-0.5 rounded border border-amber-200 dark:border-amber-500/30">
                        {item.similarityScore}% Match
                      </span>
                    </div>
                    <p className="font-medium text-[#1E1B2E] dark:text-[#F3F4F6] mt-1.5 line-clamp-2">
                      {item.newQuestion.text}
                    </p>
                    <div className="mt-2 text-[10px] text-[#6B7280] dark:text-[#9CA3AF] flex items-center justify-between">
                      <span>{item.newQuestion.chapter}</span>
                      <span className="text-[#E11D48] dark:text-rose-400 font-medium">{item.verdict}</span>
                    </div>
                  </div>
                );
              })}
            </CardContent>
          </Card>

          {/* C4 Calibration Engine Info */}
          <Card className="bg-gradient-to-br from-[#1E1B4B] to-[#312E81] text-white border border-[#3730A3]">
            <CardContent className="p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between text-indigo-200">
                <span className="uppercase tracking-wider font-semibold">Classical Test Theory</span>
                <span className="text-indigo-300 font-mono">p & D Index</span>
              </div>
              <p className="text-sm font-bold text-white">Performance-Calibrated Difficulty</p>
              <p className="text-indigo-100/85 leading-relaxed text-[11px]">
                Questions are indexed with real empirical student pass-rates ($p$) and item discrimination ($D$) to avoid superficial labels.
              </p>
            </CardContent>
          </Card>
        </div>

        {/* Right Column (8 cols): Side-by-Side Question Comparison */}
        <div className="lg:col-span-8 space-y-4">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3">
              <div>
                <CardTitle className="text-base flex items-center gap-2">
                  <GitCompare className="w-4 h-4 text-[#4F46E5] dark:text-[#818CF8]" />
                  <span>Side-by-Side Question Comparison</span>
                </CardTitle>
                <CardDescription>
                  Cosine semantic similarity: <strong className="text-amber-600 dark:text-amber-400 font-mono tabular-nums">{activeItem.similarityScore}%</strong>
                </CardDescription>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleResolve('keep')}
                >
                  Accept as Novel
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => handleResolve('replace')}
                >
                  Regenerate Alternative
                </Button>
              </div>
            </CardHeader>

            <CardContent className="p-3.5 sm:p-4 space-y-3.5 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Left Card: Candidate New Question */}
                <div className="p-4 bg-[#EEF2FF]/60 dark:bg-indigo-500/10 border border-indigo-200 dark:border-indigo-500/30 rounded-xl space-y-3">
                  <div className="flex items-center justify-between border-b border-indigo-200 dark:border-indigo-500/30 pb-2">
                    <span className="font-bold text-[#1E1B4B] dark:text-indigo-200 uppercase tracking-wider text-[11px]">
                      PROPOSED NEW QUESTION
                    </span>
                    <span className="font-mono text-[#4F46E5] dark:text-[#818CF8] font-bold">
                      {activeItem.newQuestion.type} ({activeItem.newQuestion.marks}m)
                    </span>
                  </div>

                  <p className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] leading-relaxed text-sm">
                    "{activeItem.newQuestion.text}"
                  </p>

                  <div className="pt-2 text-[11px] text-[#6B7280] dark:text-[#9CA3AF] space-y-1">
                    <p>• Grounding: {activeItem.newQuestion.chapter}</p>
                    <p>• Source Textbook Page: {activeItem.newQuestion.page}</p>
                    <p>• Target Exam: Mid-Term 2026</p>
                  </div>
                </div>

                {/* Right Card: Existing Historical Question */}
                <div className="p-4 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl space-y-3">
                  <div className="flex items-center justify-between border-b border-[#E5E7EB] dark:border-[#2D2A45] pb-2">
                    <span className="font-bold text-[#6B7280] dark:text-[#9CA3AF] uppercase tracking-wider text-[11px]">
                      EXISTING BANK QUESTION ({activeItem.existingBankQuestion.id})
                    </span>
                    <span className="font-mono text-[#6B7280] dark:text-[#9CA3AF] font-bold">
                      {activeItem.existingBankQuestion.type} ({activeItem.existingBankQuestion.marks}m)
                    </span>
                  </div>

                  <p className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] leading-relaxed text-sm">
                    "{activeItem.existingBankQuestion.text}"
                  </p>

                  <div className="pt-2 text-[11px] text-[#6B7280] dark:text-[#9CA3AF] space-y-1 font-mono">
                    <p>• Previously Conducted: {activeItem.existingBankQuestion.usedIn}</p>
                    <p>• Difficulty Index: p = {activeItem.existingBankQuestion.difficultyPValue}</p>
                    <p>• Discrimination: D = {activeItem.existingBankQuestion.discriminationD}</p>
                  </div>
                </div>
              </div>

              {/* Assessment Recommendation */}
              <div className="p-4 bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-xl flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold text-amber-900 dark:text-amber-200">Psychometric Calibration Recommendation</p>
                  <p className="text-amber-800 dark:text-amber-300 leading-relaxed text-xs">
                    The question tests identical cognitive recall as the 2025 Mid-Term paper with an 89.4% similarity. Because students often review past papers, this item is likely to show artificially high pass rates without testing true understanding. It is recommended to click <strong>"Regenerate Alternative"</strong> to synthesize a conceptual variant from Section 3.4.
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
