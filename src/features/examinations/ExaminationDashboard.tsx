import React from 'react';
import {
  CalendarDays,
  FileText,
  Clock,
  CheckCircle2,
  AlertCircle,
  Plus,
  Sparkles,
  BookOpen,
  Printer,
  Monitor,
  ArrowRight,
  Activity,
} from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  SectionDivider,
} from '../../components/ui/Card';
import { StatCard } from '../../components/ui/StatCard';
import { PageHeader } from '../../components/ui/PageHeader';
import { Button } from '../../components/ui/Button';
import { useSchoolData } from '../../context/SchoolDataContext';

interface ExaminationDashboardProps {
  onCreateExam: () => void;
  onGeneratePaper: () => void;
  onViewSchedule: () => void;
  onViewStudyMaterial: () => void;
}

export const ExaminationDashboard: React.FC<ExaminationDashboardProps> = ({
  onCreateExam,
  onGeneratePaper,
  onViewSchedule,
  onViewStudyMaterial,
}) => {
  const {
    activeSchool,
    examinations,
    generatedPapers,
    studyMaterials,
    onlineExamAttempts,
  } = useSchoolData();

  // Metrics
  const totalExams = examinations.length;
  const upcomingExams = examinations.filter((e) => e.status === 'Scheduled').length;
  const ongoingExams = examinations.filter((e) => e.status === 'Ongoing').length;
  const completedExams = examinations.filter((e) => e.status === 'Completed').length;

  // Flatten all schedules to count mode breakdown
  const allSchedules = examinations.flatMap((e) => e.schedules);
  const offlineExamsCount = allSchedules.filter((s) => s.mode === 'Offline').length;
  const onlineExamsCount = allSchedules.filter((s) => s.mode === 'Online').length;

  const totalPapersGenerated = generatedPapers.length;
  const papersPendingReview = generatedPapers.filter(
    (p) => p.status === 'Draft' || p.status === 'Pending Approval'
  ).length;

  return (
    <div className="space-y-4">
      {/* Clean Page Header */}
      <PageHeader
        accentTone="purple"
        kicker="Board-Certified Examination Suite"
        title="Examination Management Hub"
        description="Automated test scheduling, curriculum-grounded question synthesis, print-ready PDF assembly, and online assessment monitoring."
        actions={
          <>
            <Button
              size="sm"
              variant="outline"
              icon={<BookOpen className="w-3.5 h-3.5" />}
              onClick={onViewStudyMaterial}
            >
              Study Materials ({studyMaterials.length})
            </Button>
            <Button
              size="sm"
              variant="outline"
              icon={<Sparkles className="w-3.5 h-3.5 text-purple-600" />}
              onClick={onGeneratePaper}
            >
              Generate AI Paper
            </Button>
            <Button
              size="sm"
              icon={<Plus className="w-3.5 h-3.5" />}
              onClick={onCreateExam}
            >
              Create Examination
            </Button>
          </>
        }
      />

      {/* 8 Unified Dashboard KPI Metric Cards */}
      <div className="space-y-2.5">
        <SectionDivider icon={<CalendarDays />} label="Examination Telemetry" tone="purple" />
        <div className="grid grid-cols-1 min-[420px]:grid-cols-2 lg:grid-cols-4 gap-3">
        <StatCard
          label="Total Examinations"
          value={totalExams}
          subtext={`Session ${activeSchool.academicSession || '2026–2027'}`}
          icon={<CalendarDays className="w-4 h-4" />}
          tone="blue"
          onClick={onViewSchedule}
        />
        <StatCard
          label="Upcoming Exams"
          value={upcomingExams}
          subtext="Scheduled next"
          icon={<Clock className="w-4 h-4" />}
          tone="indigo"
          onClick={onViewSchedule}
        />
        <StatCard
          label="Ongoing Active"
          value={ongoingExams}
          subtext="Currently in progress"
          icon={<Activity className="w-4 h-4" />}
          tone="green"
        />
        <StatCard
          label="Completed Exams"
          value={completedExams}
          subtext="Results logged"
          icon={<CheckCircle2 className="w-4 h-4" />}
          tone="teal"
        />
        <StatCard
          label="Online Examinations"
          value={onlineExamsCount}
          subtext={`${onlineExamAttempts.length} student attempts`}
          icon={<Monitor className="w-4 h-4" />}
          tone="purple"
        />
        <StatCard
          label="Offline Examinations"
          value={offlineExamsCount}
          subtext="Hall sitting papers"
          icon={<Printer className="w-4 h-4" />}
          tone="orange"
        />
        <StatCard
          label="Papers Generated"
          value={totalPapersGenerated}
          subtext="Textbook-grounded AI sets"
          icon={<FileText className="w-4 h-4" />}
          tone="primary"
          onClick={onGeneratePaper}
        />
        <StatCard
          label="Papers Pending Review"
          value={papersPendingReview}
          subtext="Awaiting final sign-off"
          icon={<AlertCircle className="w-4 h-4" />}
          tone="red"
        />
        </div>
      </div>

      {/* Main Grid: Upcoming Calendar + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left Column (7 cols): Upcoming Examination Calendar & Schedules */}
        <div className="lg:col-span-7 flex">
          <Card accentTone="purple" className="w-full h-full flex flex-col">
            <CardHeader className="bg-[#F8F9FC] dark:bg-[#221F35] border-b border-[#E5E7EB] dark:border-[#2D2A45] py-3 rounded-t-xl">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm">Upcoming Examination Schedule</CardTitle>
                  <CardDescription>Live timetable slots across participating grades</CardDescription>
                </div>
                <Button size="sm" variant="ghost" onClick={onViewSchedule}>
                  View Full Schedule <ArrowRight className="w-3.5 h-3.5 ml-1" />
                </Button>
              </div>
            </CardHeader>

            <CardContent className="divide-y divide-[#E5E7EB] dark:divide-[#2D2A45] p-0 text-xs flex-1">
              {allSchedules.slice(0, 5).map((sch) => (
                <div key={sch.id} className="px-4 py-2.5 flex items-center justify-between gap-3 hover:bg-[#F8F9FC] dark:hover:bg-[#221F35] transition">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6] text-xs">{sch.subjectName}</span>
                      <span className="font-semibold text-[#6B7280] dark:text-[#9CA3AF] text-[11px]">
                        ({sch.className} - {sch.section})
                      </span>
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded font-mono ${
                          sch.mode === 'Online'
                            ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-[#EEF2FF] dark:bg-indigo-500/15 text-[#4F46E5] dark:text-[#818CF8]'
                        }`}
                      >
                        {sch.mode}
                      </span>
                    </div>
                    <p className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-mono tabular-nums">
                      {sch.date} · {sch.startTime} – {sch.endTime} · Hall: {sch.roomNumber || 'Room 101'}
                    </p>
                  </div>

                  <div className="text-right space-y-0.5 shrink-0">
                    <span className="font-mono font-bold tabular-nums text-[#1E1B2E] dark:text-[#F3F4F6] block text-xs">
                      {sch.totalMarks} Marks
                    </span>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase inline-block ${
                        sch.paperStatus === 'Approved' || sch.paperStatus === 'Published'
                          ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {sch.paperStatus || 'Draft'}
                    </span>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>

        {/* Right Column (5 cols): Subject-wise AI Paper Generation Readiness */}
        <div className="lg:col-span-5 flex">
          <Card accentTone="indigo" className="w-full h-full flex flex-col">
            <CardHeader className="bg-[#F8F9FC] dark:bg-[#221F35] border-b border-[#E5E7EB] dark:border-[#2D2A45] py-3 rounded-t-xl">
              <CardTitle className="text-sm">Paper Assembly Readiness</CardTitle>
              <CardDescription>Status of AI-generated question papers by subject</CardDescription>
            </CardHeader>

            <CardContent className="p-3.5 space-y-2.5 text-xs flex-1">
              {generatedPapers.map((paper) => (
                <div
                  key={paper.id}
                  className="p-2.5 bg-[#F8F9FC] dark:bg-[#221F35] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-lg space-y-1.5 hover:border-[#D1D5DB] dark:hover:border-[#3D395C] transition"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <span className="font-bold text-[#1E1B2E] dark:text-[#F3F4F6] text-xs block truncate">{paper.paperTitle}</span>
                      <span className="text-[11px] text-[#6B7280] dark:text-[#9CA3AF]">
                        {paper.className} ({paper.section}) · {paper.subjectName}
                      </span>
                    </div>

                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase shrink-0 ${
                        paper.status === 'Approved' || paper.status === 'Published'
                          ? 'bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                          : 'bg-[#EEF2FF] dark:bg-indigo-500/15 text-[#4F46E5] dark:text-[#818CF8]'
                      }`}
                    >
                      {paper.status}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[#E5E7EB] dark:border-[#2D2A45] text-[11px] text-[#6B7280] dark:text-[#9CA3AF] font-mono tabular-nums">
                    <span>{paper.questions.length} Questions</span>
                    <span>Total: {paper.totalMarks} Marks</span>
                    <span className="text-[#4F46E5] dark:text-[#818CF8] font-semibold">{paper.template}</span>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};
