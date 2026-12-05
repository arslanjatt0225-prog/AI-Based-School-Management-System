import React, { useState } from 'react';
import {
  BookOpen,
  Filter,
  Sparkles,
  Plus,
  CheckCircle2,
  Trash2,
  Tag,
  FileCheck,
  Bookmark,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { PageHeader } from '../../components/ui/PageHeader';
import { SearchInput } from '../../components/ui/SearchInput';
import { QuestionItem, GeneratedQuestion } from '../../types';
import { useSchoolData } from '../../context/SchoolDataContext';

export const QuestionBankExplorer: React.FC = () => {
  const { generatedPapers } = useSchoolData();

  // Consolidate questions across generated papers
  const allBankQuestions: GeneratedQuestion[] = generatedPapers.flatMap((p) => p.questions);

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'mcq' | 'short' | 'long'>('all');
  const [difficultyFilter, setDifficultyFilter] = useState<string>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');

  const filteredQuestions = allBankQuestions.filter((q) => {
    if (typeFilter !== 'all' && q.type !== typeFilter) return false;
    if (difficultyFilter !== 'all' && q.difficulty !== difficultyFilter) return false;
    if (subjectFilter !== 'all' && !q.chapterTitle.toLowerCase().includes(subjectFilter.toLowerCase())) return false;
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      if (!q.questionText.toLowerCase().includes(query) && !q.chapterTitle.toLowerCase().includes(query)) {
        return false;
      }
    }
    return true;
  });

  return (
    <div className="space-y-4">
      {/* Header */}
      <PageHeader
        kicker="Curriculum Repository · Module C2"
        title="Curriculum Question Bank Repository"
        description="Explore verified textbook-grounded test items categorized by cognitive difficulty, topic, and Bloom taxonomy."
        actions={
          <span className="text-xs font-mono tabular-nums text-[#6B7280] dark:text-[#9CA3AF] bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] px-3 py-1.5 rounded-xl">
            Total Items: <strong className="text-[#1E1B2E] dark:text-[#F3F4F6]">{allBankQuestions.length}</strong>
          </span>
        }
      />

      {/* Filter Ribbon */}
      <Card>
        <CardContent className="p-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3 text-xs">
            <div className="min-w-0">
              <SearchInput
                size="sm"
                placeholder="Search question prompt, theorem..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                onClear={() => setSearchQuery('')}
              />
            </div>

            <div>
              <select
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value as any)}
                className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30"
              >
                <option value="all">All Question Types</option>
                <option value="mcq">Multiple Choice Questions (MCQ)</option>
                <option value="short">Short Conceptual Questions</option>
                <option value="long">Long Theoretical / Numerical</option>
              </select>
            </div>

            <div>
              <select
                value={difficultyFilter}
                onChange={(e) => setDifficultyFilter(e.target.value)}
                className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30"
              >
                <option value="all">All Difficulties</option>
                <option value="Easy">Easy</option>
                <option value="Medium">Medium</option>
                <option value="Hard">Hard</option>
              </select>
            </div>

            <div>
              <select
                value={subjectFilter}
                onChange={(e) => setSubjectFilter(e.target.value)}
                className="w-full h-9 px-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30"
              >
                <option value="all">All Subject Topics</option>
                <option value="physical quantities">Physical Quantities & Measurement</option>
                <option value="kinematics">Kinematics</option>
                <option value="dynamics">Dynamics & Newton's Laws</option>
                <option value="turning effect">Turning Effect of Forces</option>
                <option value="gravitation">Gravitation</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Questions Grid */}
      <div className="space-y-3">
        {filteredQuestions.map((q, idx) => (
          <Card key={q.id || idx} className="hover:border-[#D1D5DB] dark:hover:border-[#3D395C] transition">
            <CardContent className="p-4 space-y-2.5 text-xs">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[10px] uppercase px-2 py-0.5 rounded bg-[#F3F4F6] dark:bg-[#221F35] text-[#1E1B2E] dark:text-[#F3F4F6] font-mono">
                      {q.type.toUpperCase()}
                    </span>
                    <span className="font-bold text-[10px] text-[#4F46E5] dark:text-[#A5B4FC] bg-[#EEF2FF] dark:bg-indigo-500/15 px-2 py-0.5 rounded">
                      {q.chapterTitle}
                    </span>
                    <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF] font-mono tabular-nums">
                      Page {q.sourcePage}
                    </span>
                  </div>
                  <p className="text-[#1E1B2E] dark:text-[#F3F4F6] font-semibold text-xs leading-relaxed pt-1">
                    {q.questionText}
                  </p>
                </div>
                <span className="font-mono tabular-nums font-bold text-[#1E1B2E] dark:text-[#F3F4F6] text-xs shrink-0">
                  [{q.marks} Mark{q.marks > 1 ? 's' : ''}]
                </span>
              </div>

              {/* MCQ Options preview */}
              {q.type === 'mcq' && q.options && (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-2 pt-1 text-[#1E1B2E] dark:text-[#F3F4F6]">
                  {q.options.map((opt, oIdx) => {
                    const isCorrect = q.correctOptionIndex === oIdx;
                    const letters = ['(a)', '(b)', '(c)', '(d)'];
                    return (
                      <div
                        key={oIdx}
                        className={`p-2 rounded-lg border text-xs ${
                          isCorrect
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 font-semibold text-emerald-800 dark:text-emerald-200'
                            : 'bg-[#F8F9FC] dark:bg-[#221F35] border-[#E5E7EB] dark:border-[#2D2A45]'
                        }`}
                      >
                        {letters[oIdx]} {opt}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Model answer snippet */}
              {q.type !== 'mcq' && (
                <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] bg-[#F8F9FC] dark:bg-[#221F35] p-2.5 rounded-lg border border-[#E5E7EB] dark:border-[#2D2A45]">
                  <strong className="text-[#1E1B2E] dark:text-[#F3F4F6]">Expected Answer:</strong> {q.expectedAnswer}
                </p>
              )}

              <div className="flex flex-wrap justify-between items-center gap-2 pt-1.5 border-t border-[#E5E7EB] dark:border-[#2D2A45] text-[10px] text-[#6B7280] dark:text-[#9CA3AF]">
                <span>Verified Source: {q.sourceTextbook || 'National Textbook'}</span>
                <span>Outcome: {q.learningOutcome}</span>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
};
