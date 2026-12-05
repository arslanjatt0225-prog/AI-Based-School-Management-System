import React, { useState } from 'react';
import {
  Settings,
  Printer,
  ShieldCheck,
  CheckCircle2,
  Sliders,
  FileText,
  Clock,
  Award,
} from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { PDFTemplateType, ExamSettings } from '../../types';
import { useSchoolData } from '../../context/SchoolDataContext';

export const ExaminationSettingsView: React.FC = () => {
  const { examSettings, updateExamSettings, activeSchool } = useSchoolData();

  const [formSettings, setFormSettings] = useState<ExamSettings>(examSettings);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    updateExamSettings(formSettings);
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2.5 border-b border-[#E5E7EB] dark:border-[#2D2A45]">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1E1B2E] dark:text-[#F3F4F6]">
              Examination Policies & PDF Settings
            </h1>
            <span className="text-xs font-semibold text-[#4F46E5] dark:text-[#818CF8] bg-[#EEF2FF] dark:bg-indigo-500/15 border border-indigo-200 dark:border-indigo-500/30 px-2 py-0.5 rounded">
              Institution Defaults
            </span>
          </div>
          <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#9CA3AF] mt-0.5">
            Configure passing percentages, Board exam layouts, watermark policies, and paper printing preferences.
          </p>
        </div>

        <Button size="sm" icon={<CheckCircle2 className="w-3.5 h-3.5" />} onClick={handleSubmit}>
          Save Examination Policies
        </Button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* PDF Layout & Printing Standards */}
        <Card>
          <CardHeader className="bg-[#F8F9FC] dark:bg-[#221F35] border-b border-[#E5E7EB] dark:border-[#2D2A45] py-2.5 rounded-t-xl">
            <CardTitle className="text-sm flex items-center gap-2">
              <Printer className="w-4 h-4 text-[#4F46E5] dark:text-[#818CF8]" />
              Print-Ready Question Paper PDF Configuration
            </CardTitle>
            <CardDescription>Default typography, headers, watermarks, and writing space rules</CardDescription>
          </CardHeader>

          <CardContent className="p-3.5 sm:p-4 space-y-3.5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
                  Default Board PDF Template *
                </label>
                <select
                  value={formSettings.defaultTemplate}
                  onChange={(e) =>
                    setFormSettings({
                      ...formSettings,
                      defaultTemplate: e.target.value as PDFTemplateType,
                    })
                  }
                  className="w-full p-2 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
                >
                  <option value="Classic Board Pattern">Classic Board Pattern (FBISE/BISE Standard)</option>
                  <option value="Modern School Pattern">Modern School Pattern (Clean SaaS ERP)</option>
                  <option value="Minimal Print Pattern">Minimal Print Pattern (Ink Saver B&W)</option>
                </select>
                <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] mt-1">
                  Classic Board Pattern includes formal candidate details box and Roman numeral section dividers.
                </p>
              </div>

              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
                  Default Examination Duration (Minutes)
                </label>
                <input
                  type="number"
                  min="30"
                  max="240"
                  step="15"
                  value={formSettings.defaultDurationMinutes}
                  onChange={(e) =>
                    setFormSettings({
                      ...formSettings,
                      defaultDurationMinutes: Number(e.target.value),
                    })
                  }
                  className="w-full p-2 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono tabular-nums text-[#1E1B2E] dark:text-[#F3F4F6] focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              <label className="flex items-center gap-2.5 p-3 border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl bg-[#F8F9FC] dark:bg-[#221F35] cursor-pointer">
                <input
                  type="checkbox"
                  checked={formSettings.showSchoolLogo}
                  onChange={(e) =>
                    setFormSettings({
                      ...formSettings,
                      showSchoolLogo: e.target.checked,
                    })
                  }
                  className="rounded accent-[#4F46E5]"
                />
                <div>
                  <span className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6] block">Show School Logo</span>
                  <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF]">Render crest in paper header</span>
                </div>
              </label>

              <label className="flex items-center gap-2.5 p-3 border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl bg-[#F8F9FC] dark:bg-[#221F35] cursor-pointer">
                <input
                  type="checkbox"
                  checked={formSettings.showSchoolSlogan}
                  onChange={(e) =>
                    setFormSettings({
                      ...formSettings,
                      showSchoolSlogan: e.target.checked,
                    })
                  }
                  className="rounded accent-[#4F46E5]"
                />
                <div>
                  <span className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6] block">Show School Slogan</span>
                  <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF]">Display institution motto subtitle</span>
                </div>
              </label>

              <label className="flex items-center gap-2.5 p-3 border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl bg-[#F8F9FC] dark:bg-[#221F35] cursor-pointer">
                <input
                  type="checkbox"
                  checked={formSettings.showWritingLinesForSubjective}
                  onChange={(e) =>
                    setFormSettings({
                      ...formSettings,
                      showWritingLinesForSubjective: e.target.checked,
                    })
                  }
                  className="rounded accent-[#4F46E5]"
                />
                <div>
                  <span className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6] block">Subjective Answer Lines</span>
                  <span className="text-[10px] text-[#6B7280] dark:text-[#9CA3AF]">Print writing rules below short/long questions</span>
                </div>
              </label>
            </div>
          </CardContent>
        </Card>

        {/* Academic Passing & Assessment Thresholds */}
        <Card>
          <CardHeader className="bg-[#F8F9FC] dark:bg-[#221F35] border-b border-[#E5E7EB] dark:border-[#2D2A45] py-3 rounded-t-xl">
            <CardTitle className="text-sm flex items-center gap-2">
              <Award className="w-4 h-4 text-[#059669] dark:text-emerald-400" />
              Grading & Passing Benchmarks
            </CardTitle>
            <CardDescription>Standards for Pass/Fail determinations and automated standing calculation</CardDescription>
          </CardHeader>

          <CardContent className="p-3.5 sm:p-4 space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
                  Minimum Passing Percentage Threshold (%)
                </label>
                <input
                  type="number"
                  min="33"
                  max="60"
                  value={formSettings.defaultPassingPercentage}
                  onChange={(e) =>
                    setFormSettings({
                      ...formSettings,
                      defaultPassingPercentage: Number(e.target.value),
                    })
                  }
                  className="w-full p-2 bg-white dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg text-xs font-mono font-bold tabular-nums text-[#059669] dark:text-emerald-400 focus:outline-none focus:ring-2 focus:ring-[#4F46E5]/30 focus:border-[#4F46E5]"
                />
                <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] mt-1">
                  Standard Federal Board pass mark is 40% (20 out of 50 marks).
                </p>
              </div>

              <div>
                <label className="block font-bold text-[#1E1B2E] dark:text-[#F3F4F6] mb-1">
                  Confidential Answer Key Access
                </label>
                <div className="p-3 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-xl text-[11px] text-[#6B7280] dark:text-[#9CA3AF] space-y-1">
                  <p>
                    <strong className="text-[#1E1B2E] dark:text-[#F3F4F6]">Policy:</strong> Answer keys are restricted strictly to School Admins, Exam Managers, and authorized Subject Teachers. Student accounts cannot access answer keys under any circumstances.
                  </p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end pt-2">
          <Button size="sm" icon={<CheckCircle2 className="w-3.5 h-3.5" />} type="submit">
            Save Examination Policies
          </Button>
        </div>
      </form>
    </div>
  );
};
