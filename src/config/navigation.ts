import {
  LayoutDashboard,
  Building2,
  Users,
  GraduationCap,
  UserCheck,
  BookOpen,
  FileSpreadsheet,
  Layers,
  Sparkles,
  FileText,
  FileBox,
  CopyCheck,
  CheckCircle2,
  CalendarDays,
  PenTool,
  BarChart3,
  LineChart,
  Clock,
  CreditCard,
  Award,
  Download,
  Bell,
  ShieldCheck,
  Settings,
  Search,
  UserPlus,
  Monitor,
  Plus,
} from 'lucide-react';
import { RoleType } from '../types';

export interface NavItem {
  id: string;
  label: string;
  icon: any;
  badge?: string;
  section?: string;
}

export interface NavGroup {
  groupName: string;
  items: NavItem[];
}

export function getNavigationForRole(role: RoleType): NavGroup[] {
  switch (role) {
    case 'super-admin':
      return [
        {
          groupName: 'Platform Governance',
          items: [
            { id: 'overview', label: 'Platform Overview', icon: LayoutDashboard },
            { id: 'schools', label: 'Registered Schools', icon: Building2 },
            { id: 'subscriptions', label: 'Subscriptions & Billing', icon: CreditCard },
            { id: 'plans', label: 'Subscription Plans', icon: Layers },
            { id: 'school-users', label: 'School Users & Admins', icon: Users },
            { id: 'platform-analytics', label: 'Platform Analytics', icon: LineChart },
          ],
        },
        {
          groupName: 'Compliance & System',
          items: [
            { id: 'audit-logs', label: 'System Audit Logs', icon: ShieldCheck },
            { id: 'settings', label: 'System Settings', icon: Settings },
          ],
        },
      ];

    case 'teacher':
      return [
        {
          groupName: 'Teaching & Classroom',
          items: [
            { id: 'overview', label: 'Teacher Dashboard', icon: LayoutDashboard },
            { id: 'classes', label: 'My Classes & Sections', icon: Layers },
            { id: 'attendance', label: 'Class Attendance', icon: Clock },
            { id: 'students', label: 'My Students', icon: GraduationCap },
          ],
        },
        {
          groupName: 'AI Examination Studio',
          items: [
            { id: 'question-bank', label: 'Question Bank', icon: BookOpen },
            { id: 'question-generation', label: 'AI Question Generator', icon: Sparkles, badge: 'Source AI' },
            { id: 'paper-assembly', label: 'Paper Assembly', icon: FileBox },
            { id: 'exams', label: 'Examinations', icon: CalendarDays },
            { id: 'marks-entry', label: 'Marks Entry', icon: PenTool },
            { id: 'item-analysis', label: 'Item Analysis', icon: BarChart3 },
          ],
        },
      ];

    case 'accountant':
      return [
        {
          groupName: 'Financial Operations',
          items: [
            { id: 'overview', label: 'Accounts Dashboard', icon: LayoutDashboard },
            { id: 'fees', label: 'Fee Overview & Ledger', icon: CreditCard },
            { id: 'fee-challans', label: 'Fee Challans', icon: FileSpreadsheet, badge: 'March' },
            { id: 'fee-defaulters', label: 'Defaulter Tracking', icon: UserCheck },
            { id: 'audit-logs', label: 'Financial Audit Logs', icon: ShieldCheck },
          ],
        },
      ];

    case 'receptionist':
      return [
        {
          groupName: 'Front Office & Admissions',
          items: [
            { id: 'overview', label: 'Front Desk Dashboard', icon: LayoutDashboard },
            { id: 'admissions', label: 'Admissions Pipeline', icon: UserPlus, badge: '14 New' },
            { id: 'students', label: 'Student Directory', icon: GraduationCap },
            { id: 'excel-import', label: 'Excel Batch Import', icon: Download },
            { id: 'student-search', label: 'Student Search', icon: Search },
          ],
        },
      ];

    case 'student':
      return [
        {
          groupName: 'Student Portal',
          items: [
            { id: 'student-dashboard', label: 'My Academic Dashboard', icon: LayoutDashboard },
            { id: 'online-exams', label: 'Online Examinations', icon: Monitor, badge: 'Live Room' },
            { id: 'exam-schedule', label: 'Exam Timetable', icon: CalendarDays },
            { id: 'student-attendance', label: 'My Attendance Log', icon: Clock },
            { id: 'student-results', label: 'My Examination Results', icon: Award },
            { id: 'report-cards', label: 'Term Report Card', icon: FileText },
            { id: 'settings', label: 'My Profile & ID', icon: Users },
          ],
        },
      ];

    case 'school-admin':
    default:
      return [
        {
          groupName: 'Academic Management',
          items: [
            { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
            { id: 'students', label: 'Students Directory', icon: GraduationCap },
            { id: 'faculty', label: 'Faculty & Teachers', icon: Users },
            { id: 'classes', label: 'Classes & Sections', icon: Layers },
            { id: 'admissions', label: 'Admissions & Intake', icon: UserPlus },
            { id: 'curriculum', label: 'Curriculum & Subjects', icon: BookOpen },
          ],
        },
        {
          groupName: 'AI Examination System',
          items: [
            { id: 'examinations', label: 'Examination Dashboard', icon: CalendarDays },
            { id: 'create-exam', label: 'Create Examination', icon: Plus },
            { id: 'exam-schedule', label: 'Examination Schedule', icon: Clock },
            { id: 'paper-generator', label: 'Question Paper Generator', icon: Sparkles, badge: 'AI' },
            { id: 'study-material', label: 'Textbooks & Study Material', icon: BookOpen },
            { id: 'online-exams', label: 'Online Examinations', icon: Monitor },
            { id: 'marks-entry', label: 'Marks Entry', icon: PenTool },
            { id: 'question-bank', label: 'Question Bank', icon: Layers },
            { id: 'exam-settings', label: 'Examination Settings', icon: Settings },
          ],
        },
        {
          groupName: 'Assessment & Analytics',
          items: [
            { id: 'item-analysis', label: 'Item Analysis (C5)', icon: BarChart3, badge: 'Psychometric' },
            { id: 'report-cards', label: 'Report Cards & Result Sheets', icon: Award },
            { id: 'academic-analytics', label: 'Academic Analytics', icon: LineChart },
          ],
        },
        {
          groupName: 'School Operations',
          items: [
            { id: 'attendance', label: 'Daily Attendance', icon: Clock },
            { id: 'fees', label: 'Fee Management', icon: CreditCard },
            { id: 'notifications', label: 'WhatsApp & Messaging (C6)', icon: Bell },
          ],
        },
        {
          groupName: 'Administration',
          items: [
            { id: 'audit-logs', label: 'Audit Logs', icon: ShieldCheck },
            { id: 'settings', label: 'School Settings', icon: Settings },
          ],
        },
      ];
  }
}
