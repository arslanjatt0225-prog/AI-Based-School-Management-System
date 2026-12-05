import React, { useState } from 'react';
import {
  BarChart3,
  TrendingUp,
  Award,
  AlertCircle,
  CheckCircle2,
  HelpCircle,
  FileText,
  Filter,
  Download,
  ArrowRight,
  BookOpen,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { PageHeader } from '../../components/ui/PageHeader';
import { StatCard } from '../../components/ui/StatCard';
import { Button } from '../../components/ui/Button';
import { mockItemAnalysis } from '../../services/mockData';
import { ItemAnalysisData } from '../../types';
import { useSchoolData } from '../../context/SchoolDataContext';
import { downloadCsv } from '../../lib/exportUtils';

export const ItemAnalysisView: React.FC = () => {
  const { showToast } = useSchoolData();
  const [items] = useState<ItemAnalysisData[]>(mockItemAnalysis);
  const [selectedVerdict, setSelectedVerdict] = useState<string>('All');

  const meanDifficulty = items.length
    ? (items.reduce((sum, i) => sum + i.difficultyPValue, 0) / items.length).toFixed(2)
    : '0.00';
  const meanDiscrimination = items.length
    ? (items.reduce((sum, i) => sum + i.discriminationIndexD, 0) / items.length).toFixed(2)
    : '0.00';
  const outlierItems = items.filter(
    (i) => i.verdict === 'Too Easy' || i.verdict === 'Too Hard' || i.verdict === 'Needs Revision'
  );

  const handleExportCsv = () => {
    downloadCsv(
      `Psychometric_Item_Analysis_${new Date().toISOString().split('T')[0]}.csv`,
      ['Question ID', 'Topic', 'Difficulty Index (p)', 'Discrimination Index (D)', 'Verdict', 'Recommendation'],
      filteredItems.map((i) => [
        i.questionId,
        i.topic,
        i.difficultyPValue,
        i.discriminationIndexD,
        i.verdict,
        i.recommendation,
      ])
    );
    showToast({
      type: 'success',
      message: 'Psychometric item analysis CSV downloaded.',
      description: `Exported ${filteredItems.length} item metrics.`,
    });
  };

  const filteredItems =
    selectedVerdict === 'All'
      ? items
      : items.filter((i) => i.verdict.includes(selectedVerdict));

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <PageHeader
        accentTone="pink"
        kicker="Psychometrics · Module C5"
        title="Exam Feedback & Item Analysis"
        description="Post-examination Classical Test Theory analysis: item difficulty index (p), discrimination power (D), and cognitive remediation."
        actions={
          <Button
            variant="outline"
            size="sm"
            icon={<Download className="w-3.5 h-3.5" />}
            onClick={handleExportCsv}
          >
            Export Psychometric CSV
          </Button>
        }
      />

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Analyzed Items"
          value={items.length}
          subtext="Grade 10 Physics · Classical Test Theory"
          icon={<BookOpen className="w-4 h-4" />}
          tone="blue"
        />
        <StatCard
          label="Mean Difficulty (p)"
          value={meanDifficulty}
          subtext="Optimal balanced range (0.40–0.70)"
          icon={<BarChart3 className="w-4 h-4" />}
          tone="indigo"
        />
        <StatCard
          label="Mean Discrimination (D)"
          value={meanDiscrimination}
          subtext="Differentiating power (>0.30 target)"
          icon={<TrendingUp className="w-4 h-4" />}
          tone="green"
        />
        <StatCard
          label="Outlier Items"
          value={outlierItems.length}
          subtext={outlierItems[0] ? `${outlierItems[0].questionId} (${outlierItems[0].verdict})` : 'All items within threshold'}
          icon={<AlertCircle className="w-4 h-4" />}
          tone="orange"
        />
      </div>

      {/* Main Analysis Table & Remediation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Left 8 Cols: Item-Wise Psychometric Table */}
        <div className="lg:col-span-8 space-y-4">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3">
              <div>
                <CardTitle className="text-sm">Item-by-Item Psychometric Breakdown</CardTitle>
                <CardDescription>Detailed Classical Test Theory calculations</CardDescription>
              </div>

              {/* Filter Tabs */}
              <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F3F4F6] dark:bg-[#221F35] rounded-lg text-xs self-start sm:self-auto">
                {['All', 'Ideal', 'Discriminator', 'Too Easy'].map((f) => (
                  <button
                    key={f}
                    onClick={() => setSelectedVerdict(f)}
                    className={`px-2.5 py-1 rounded-md font-medium transition cursor-pointer ${
                      selectedVerdict === f
                        ? 'bg-white dark:bg-[#181627] text-[#1E1B2E] dark:text-[#F3F4F6] shadow-xs'
                        : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6]'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </CardHeader>

            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="sp-data-table w-full text-xs text-left">
                  <thead>
                    <tr>
                      <th className="p-3">#</th>
                      <th className="p-3">Tested Topic & Concept</th>
                      <th className="p-3 text-right">Difficulty (p)</th>
                      <th className="p-3 text-right">Discrimination (D)</th>
                      <th className="p-3">Verdict</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredItems.map((item) => (
                      <tr key={item.questionId}>
                        <td className="p-3 font-mono font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">
                          Q{item.questionNumber}
                        </td>
                        <td className="p-3">
                          <p className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">{item.topic}</p>
                          <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                            {item.questionType} ({item.maxMarks}m) · Avg Score: {item.avgScore}
                          </p>
                        </td>
                        <td className="p-3 text-right font-mono font-bold tabular-nums text-[#1E1B2E] dark:text-[#F3F4F6]">
                          {item.difficultyPValue.toFixed(2)}
                        </td>
                        <td className="p-3 text-right font-mono font-bold tabular-nums text-[#4F46E5] dark:text-[#818CF8]">
                          {item.discriminationIndexD.toFixed(2)}
                        </td>
                        <td className="p-3">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium ${
                              item.verdict === 'Ideal Item'
                                ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                                : item.verdict === 'Excellent Discriminator'
                                ? 'bg-[#EEF2FF] dark:bg-indigo-500/15 text-[#4F46E5] dark:text-[#818CF8]'
                                : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            }`}
                          >
                            {item.verdict}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right 4 Cols: Weak Topic Remediation & Recommendations */}
        <div className="lg:col-span-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Identified Student Weak Topics</CardTitle>
              <CardDescription>Topics where student cohort scored under 50%</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="p-3 bg-rose-50/70 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 rounded-lg space-y-1">
                <div className="flex items-center justify-between text-rose-900 dark:text-rose-200 font-bold">
                  <span>Ray Optics: Optical Fiber Diagrams</span>
                  <span className="font-mono tabular-nums">38% Avg</span>
                </div>
                <p className="text-[11px] text-rose-800 dark:text-rose-300 leading-relaxed">
                  Students struggled with labeling the critical angle and refractive index delta between core and cladding.
                </p>
              </div>

              <div className="p-3 bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 rounded-lg space-y-1">
                <div className="flex items-center justify-between text-amber-900 dark:text-amber-200 font-bold">
                  <span>Wave Speed Units Conversion (v = fλ)</span>
                  <span className="font-mono tabular-nums">42% Avg</span>
                </div>
                <p className="text-[11px] text-amber-800 dark:text-amber-300 leading-relaxed">
                  Frequent arithmetic errors converting cm to meters prior to multiplying with frequency.
                </p>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gradient-to-br from-[#1E1B4B] to-[#312E81] text-white border border-[#3730A3]">
            <CardContent className="p-4 space-y-2 text-xs">
              <div className="flex items-center justify-between text-indigo-200">
                <span className="font-semibold uppercase tracking-wider">Automated Remediation Loop</span>
                <span className="text-emerald-400 font-mono">Next Exam</span>
              </div>
              <p className="font-bold text-sm text-white">Next Paper Assembly Suggestions</p>
              <p className="text-indigo-100/85 leading-relaxed text-[11px]">
                The AI Blueprint Assembly engine will automatically include 2 reinforcement short questions on Optical Fiber Critical Angles in the upcoming Final Exam simulation.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
