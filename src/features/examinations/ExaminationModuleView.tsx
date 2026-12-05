import React, { useState, useEffect } from 'react';
import {
  CalendarDays,
  Sparkles,
  BookOpen,
  FileText,
  Clock,
  PenTool,
  Monitor,
  Settings,
  Plus,
  Layers,
  Award,
} from 'lucide-react';
import { SchoolBrandingHeader } from '../../components/layout/SchoolBrandingHeader';
import { useSchoolData } from '../../context/SchoolDataContext';
import {
  Examination,
  ExaminationScheduleItem,
  GeneratedQuestionPaper,
  StudyMaterial,
} from '../../types';

// Sub-views
import { ExaminationDashboard } from './ExaminationDashboard';
import { CreateExaminationForm } from './CreateExaminationForm';
import { ExaminationScheduleView } from './ExaminationScheduleView';
import { PaperGeneratorView } from './PaperGeneratorView';
import { PaperReviewEditor } from './PaperReviewEditor';
import { StudyMaterialLibraryView } from './StudyMaterialLibraryView';
import { OnlineExaminationView } from './OnlineExaminationView';
import { ExamMarksEntryView } from './ExamMarksEntryView';
import { QuestionBankExplorer } from './QuestionBankExplorer';
import { ExaminationSettingsView } from './ExaminationSettingsView';

interface ExaminationModuleViewProps {
  currentRole?: string;
  defaultTab?: string;
}

export type ExamSubTab =
  | 'dashboard'
  | 'create-exam'
  | 'schedule'
  | 'generator'
  | 'editor'
  | 'study-material'
  | 'online-exams'
  | 'marks-entry'
  | 'question-bank'
  | 'settings';

export const ExaminationModuleView: React.FC<ExaminationModuleViewProps> = ({
  currentRole = 'school-admin',
  defaultTab = 'dashboard',
}) => {
  const { activeSchool, generatedPapers } = useSchoolData();

  const [activeTab, setActiveTab] = useState<ExamSubTab>(defaultTab as ExamSubTab);

  useEffect(() => {
    setActiveTab(defaultTab as ExamSubTab);
  }, [defaultTab]);
  const [selectedPaperForEditor, setSelectedPaperForEditor] = useState<GeneratedQuestionPaper>(
    generatedPapers[0] || ({} as GeneratedQuestionPaper)
  );

  // Cross-view triggers
  const [generatorContext, setGeneratorContext] = useState<{
    exam?: Examination;
    schedule?: ExaminationScheduleItem;
    material?: StudyMaterial;
  }>({});

  const handleLaunchPaperReview = (paper: GeneratedQuestionPaper) => {
    setSelectedPaperForEditor(paper);
    setActiveTab('editor');
  };

  const handleLaunchGeneratorForSchedule = (exam: Examination, schedule: ExaminationScheduleItem) => {
    setGeneratorContext({ exam, schedule });
    setActiveTab('generator');
  };

  const handleLaunchGeneratorForMaterial = (material: StudyMaterial) => {
    setGeneratorContext({ material });
    setActiveTab('generator');
  };

  const isStudent = currentRole === 'student';
  const allTabs = [
    { id: 'dashboard', label: 'Dashboard', icon: CalendarDays },
    { id: 'create-exam', label: 'Create Examination', icon: Plus },
    { id: 'schedule', label: 'Examination Schedule', icon: Clock },
    { id: 'generator', label: 'Paper Generator', icon: Sparkles, badge: 'AI' },
    { id: 'study-material', label: 'Textbooks & Material', icon: BookOpen },
    { id: 'online-exams', label: 'Online Examinations', icon: Monitor },
    { id: 'marks-entry', label: 'Marks Entry', icon: PenTool },
    { id: 'question-bank', label: 'Question Bank', icon: Layers },
    { id: 'settings', label: 'Examination Settings', icon: Settings },
  ];

  const visibleTabs = isStudent
    ? [
        { id: 'online-exams', label: 'Online Exam Room', icon: Monitor },
        { id: 'schedule', label: 'Exam Timetable', icon: Clock },
      ]
    : currentRole === 'teacher'
    ? allTabs.filter((t) => t.id !== 'settings')
    : allTabs;

  return (
    <div className="space-y-4">
      {/* Dynamic School Branding Header */}
      <SchoolBrandingHeader
        school={activeSchool}
        title={isStudent ? 'My Examinations & Timetable' : 'Examination Management System'}
        subtitle={
          isStudent
            ? 'Authorized Student Assessment Room & Published Exam Date Sheet'
            : 'AI Curriculum Mapping, Board Blueprint Assembly & Assessment Ledger'
        }
      />

      {/* Sub-Navigation Navigation Bar */}
      <div className="bg-white dark:bg-[#181627] border border-[#E5E7EB] dark:border-[#2D2A45] rounded-2xl p-1.5 overflow-x-auto shadow-xs">
        <div className="flex items-center gap-1 min-w-max text-xs">
          {visibleTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as ExamSubTab)}
                style={
                  isActive
                    ? {
                        backgroundColor: 'var(--school-primary, #4F46E5)',
                        color: 'var(--school-primary-fg, #FFFFFF)',
                      }
                    : undefined
                }
                className={`flex items-center gap-2 px-3 py-2 rounded-xl font-semibold transition cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'shadow-xs'
                    : 'text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-[#F3F4F6] hover:bg-[#F3F4F6] dark:hover:bg-[#221F35]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'opacity-100' : 'text-[#6B7280] dark:text-[#9CA3AF]'}`} />
                <span>{tab.label}</span>
                {tab.badge && (
                  <span
                    className={`text-[9px] font-bold px-1.5 py-0.5 rounded uppercase ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-[#EEF2FF] dark:bg-indigo-500/20 text-[#4F46E5] dark:text-[#818CF8]'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* View Content Renderer */}
      <div className="pt-1">
        {activeTab === 'dashboard' && !isStudent && (
          <ExaminationDashboard
            onCreateExam={() => setActiveTab('create-exam')}
            onGeneratePaper={() => setActiveTab('generator')}
            onViewSchedule={() => setActiveTab('schedule')}
            onViewStudyMaterial={() => setActiveTab('study-material')}
          />
        )}

        {activeTab === 'create-exam' && !isStudent && (
          <CreateExaminationForm
            onSuccess={() => setActiveTab('schedule')}
            onCancel={() => setActiveTab('dashboard')}
          />
        )}

        {activeTab === 'schedule' && (
          <ExaminationScheduleView
            currentRole={currentRole}
            onCreateNewExam={() => setActiveTab('create-exam')}
            onGeneratePaperForSchedule={handleLaunchGeneratorForSchedule}
            onReviewPaper={handleLaunchPaperReview}
          />
        )}

        {activeTab === 'generator' && (
          <PaperGeneratorView
            initialExam={generatorContext.exam}
            initialSubject={generatorContext.schedule?.subjectName}
            onPaperGenerated={(paper) => {
              setSelectedPaperForEditor(paper);
              setActiveTab('editor');
            }}
          />
        )}

        {activeTab === 'editor' && (
          <PaperReviewEditor
            paper={selectedPaperForEditor}
            onBack={() => setActiveTab('schedule')}
            onPaperUpdated={(updated) => setSelectedPaperForEditor(updated)}
          />
        )}

        {activeTab === 'study-material' && (
          <StudyMaterialLibraryView
            onGeneratePaperWithMaterial={handleLaunchGeneratorForMaterial}
          />
        )}

        {activeTab === 'online-exams' && (
          <OnlineExaminationView currentRole={currentRole} />
        )}

        {activeTab === 'marks-entry' && <ExamMarksEntryView />}

        {activeTab === 'question-bank' && <QuestionBankExplorer />}

        {activeTab === 'settings' && <ExaminationSettingsView />}
      </div>
    </div>
  );
};
