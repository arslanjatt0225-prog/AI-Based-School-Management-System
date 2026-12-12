import {
  LayoutDashboard,
  Building2,
  Users,
  GraduationCap,
  BookOpen,
  Layers,
  Sparkles,
  FileText,
  FileBox,
  CalendarDays,
  PenTool,
  BarChart3,
  LineChart,
  Clock,
  CreditCard,
  Award,
  Bell,
  ShieldCheck,
  Settings,
  UserPlus,
  Monitor,
  Plus,
  ClipboardCheck,
  UserCheck,
  Wallet,
  Receipt,
  PieChart,
  KeyRound
} from "lucide-react";

function getNavigationForRole(role) {
  switch (role) {
    case "super-admin":
      return [
        {
          groupName: "Platform Governance",
          items: [
            { id: "overview", label: "Platform Overview", icon: LayoutDashboard },
            { id: "approvals", label: "School Approval Management", icon: ClipboardCheck },
            { id: "schools", label: "School & Account Management", icon: Building2 },
            { id: "subscriptions", label: "Subscriptions & Billing", icon: CreditCard },
            { id: "plans", label: "Subscription Plans", icon: Layers },
            { id: "school-users", label: "School Admins & Users", icon: Users },
            { id: "platform-analytics", label: "Platform Analytics", icon: LineChart }
          ]
        },
        {
          groupName: "School HR & Finance",
          items: [
            { id: "faculty-attendance", label: "Faculty Attendance", icon: UserCheck },
            { id: "payroll", label: "Salary & Payroll", icon: Wallet },
            { id: "expenses", label: "School Expenses", icon: Receipt },
            { id: "finance-dashboard", label: "Finance Dashboard & Reports", icon: PieChart }
          ]
        },
        {
          groupName: "Compliance & System",
          items: [
            { id: "audit-logs", label: "System Audit Logs", icon: ShieldCheck },
            { id: "settings", label: "System Settings", icon: Settings }
          ]
        }
      ];

    case "principal":
      return [
        {
          groupName: "Principal Oversight",
          items: [
            { id: "overview", label: "Principal Dashboard", icon: LayoutDashboard },
            { id: "students", label: "Students Directory", icon: GraduationCap },
            { id: "faculty", label: "Faculty & Teachers", icon: Users },
            { id: "classes", label: "Classes & Sections", icon: Layers },
            { id: "curriculum", label: "Curriculum & Subjects", icon: BookOpen }
          ]
        },
        {
          groupName: "Examinations & Reports",
          items: [
            { id: "examinations", label: "Examination Dashboard", icon: CalendarDays },
            { id: "exam-schedule", label: "Examination Schedule", icon: Clock },
            { id: "marks-entry", label: "Marks Verification", icon: PenTool },
            { id: "report-cards", label: "Report Cards & Results", icon: Award },
            { id: "academic-analytics", label: "Academic Analytics", icon: LineChart }
          ]
        },
        {
          groupName: "Operations",
          items: [
            { id: "attendance", label: "Daily Attendance", icon: Clock },
            { id: "faculty-attendance", label: "Faculty Attendance", icon: UserCheck },
            { id: "fees", label: "Fee Overview", icon: CreditCard },
            { id: "finance-dashboard", label: "Finance Overview", icon: PieChart },
            { id: "notifications", label: "Parent Messaging", icon: Bell }
          ]
        }
      ];

    case "teacher":
      return [
        {
          groupName: "Teaching & Classroom",
          items: [
            { id: "overview", label: "Teacher Dashboard", icon: LayoutDashboard },
            { id: "classes", label: "My Classes & Sections", icon: Layers },
            { id: "attendance", label: "Class Attendance", icon: Clock },
            { id: "students", label: "My Students", icon: GraduationCap }
          ]
        },
        {
          groupName: "AI Examination Studio",
          items: [
            { id: "question-bank", label: "Question Bank", icon: BookOpen },
            { id: "question-generation", label: "AI Question Generator", icon: Sparkles, badge: "Source AI" },
            { id: "paper-assembly", label: "Paper Assembly", icon: FileBox },
            { id: "exams", label: "Examinations", icon: CalendarDays },
            { id: "marks-entry", label: "Marks Entry", icon: PenTool },
            { id: "item-analysis", label: "Item Analysis", icon: BarChart3 }
          ]
        },
        {
          groupName: "My HR & Salary",
          items: [
            { id: "faculty-attendance", label: "My Attendance", icon: UserCheck },
            { id: "payroll", label: "My Salary & Payslips", icon: Wallet }
          ]
        }
      ];

    case "parent":
      return [
        {
          groupName: "Parent Portal",
          items: [
            { id: "student-dashboard", label: "Child Overview", icon: LayoutDashboard },
            { id: "student-attendance", label: "Attendance Record", icon: Clock },
            { id: "exam-schedule", label: "Exam Timetable", icon: CalendarDays },
            { id: "student-results", label: "Examination Results", icon: Award },
            { id: "report-cards", label: "Term Report Card", icon: FileText },
            { id: "settings", label: "Child Profile & Fees", icon: Users }
          ]
        }
      ];

    case "school-admin":
    default:
      return [
        {
          groupName: "Academic Management",
          items: [
            { id: "overview", label: "Dashboard", icon: LayoutDashboard },
            { id: "students", label: "Students Directory", icon: GraduationCap },
            { id: "faculty", label: "Faculty & Teachers", icon: Users },
            { id: "classes", label: "Classes & Sections", icon: Layers },
            { id: "admissions", label: "Admissions & Intake", icon: UserPlus },
            { id: "curriculum", label: "Curriculum & Subjects", icon: BookOpen }
          ]
        },
        {
          groupName: "AI Examination System",
          items: [
            { id: "examinations", label: "Examination Dashboard", icon: CalendarDays },
            { id: "create-exam", label: "Create Examination", icon: Plus },
            { id: "exam-schedule", label: "Examination Schedule", icon: Clock },
            { id: "paper-generator", label: "Question Paper Generator", icon: Sparkles, badge: "AI" },
            { id: "study-material", label: "Textbooks & Study Material", icon: BookOpen },
            { id: "online-exams", label: "Online Examinations", icon: Monitor },
            { id: "marks-entry", label: "Marks Entry", icon: PenTool },
            { id: "question-bank", label: "Question Bank", icon: Layers },
            { id: "exam-settings", label: "Examination Settings", icon: Settings }
          ]
        },
        {
          groupName: "Assessment & Analytics",
          items: [
            { id: "item-analysis", label: "Item Analysis (C5)", icon: BarChart3, badge: "Psychometric" },
            { id: "report-cards", label: "Report Cards & Result Sheets", icon: Award },
            { id: "academic-analytics", label: "Academic Analytics", icon: LineChart }
          ]
        },
        {
          groupName: "HR, Payroll & Finance",
          items: [
            { id: "faculty-attendance", label: "Faculty Attendance", icon: UserCheck },
            { id: "payroll", label: "Salary & Payroll", icon: Wallet },
            { id: "expenses", label: "School Expenses", icon: Receipt },
            { id: "finance-dashboard", label: "Finance Dashboard & Reports", icon: PieChart }
          ]
        },
        {
          groupName: "School Operations",
          items: [
            { id: "attendance", label: "Daily Attendance", icon: Clock },
            { id: "fees", label: "Fee Management", icon: CreditCard },
            { id: "notifications", label: "WhatsApp & Messaging (C6)", icon: Bell }
          ]
        },
        {
          groupName: "Administration",
          items: [
            { id: "user-accounts", label: "User Accounts", icon: UserPlus },
            { id: "user-permissions", label: "Roles & Permissions", icon: KeyRound },
            { id: "audit-logs", label: "Audit Logs", icon: ShieldCheck },
            { id: "settings", label: "School Settings", icon: Settings }
          ]
        }
      ];
  }
}

export { getNavigationForRole };
