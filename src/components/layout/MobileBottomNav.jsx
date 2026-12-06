'use client';

import {
  LayoutDashboard,
  Users,
  CalendarCheck,
  Wallet,
  Menu,
  Building2,
  CreditCard,
  ShieldCheck,
  ClipboardList,
  BookOpen,
  UserPlus,
  Award,
  FileText,
} from 'lucide-react';
import { cn } from '../../lib/utils';

const ROLE_TABS = {
  'super-admin': [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'schools', label: 'Schools', icon: Building2 },
    { id: 'subscriptions', label: 'Plans', icon: CreditCard },
    { id: 'audit-logs', label: 'Audits', icon: ShieldCheck },
  ],
  'school-admin': [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'students', label: 'Students', icon: Users },
    { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
    { id: 'fees', label: 'Fees', icon: Wallet },
  ],
  teacher: [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
    { id: 'examinations', label: 'Exams', icon: ClipboardList },
    { id: 'curriculum', label: 'Subjects', icon: BookOpen },
  ],
  accountant: [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'fees', label: 'Challans', icon: Wallet },
    { id: 'fee-defaulters', label: 'Defaulters', icon: FileText },
    { id: 'students', label: 'Students', icon: Users },
  ],
  receptionist: [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'admissions', label: 'Intake', icon: UserPlus },
    { id: 'students', label: 'Students', icon: Users },
    { id: 'attendance', label: 'Attendance', icon: CalendarCheck },
  ],
  student: [
    { id: 'student-dashboard', label: 'Home', icon: LayoutDashboard },
    { id: 'online-exams', label: 'Exams', icon: ClipboardList },
    { id: 'student-attendance', label: 'Attendance', icon: CalendarCheck },
    { id: 'student-results', label: 'Results', icon: Award },
  ],
};

function isTabActive(tabId, currentNav) {
  if (tabId === currentNav) return true;
  if (tabId === 'subscriptions' && currentNav === 'plans') return true;
  if (tabId === 'fees' && currentNav === 'fee-challans') return true;
  if (tabId === 'students' && (currentNav === 'student-search' || currentNav === 'excel-import')) {
    return true;
  }
  if (tabId === 'examinations' && ['exams', 'create-exam', 'exam-schedule', 'marks-entry'].includes(currentNav)) {
    return true;
  }
  return false;
}

export function MobileBottomNav({ currentRole, currentNav, onSelectNav, onOpenMenu }) {
  const tabs = ROLE_TABS[currentRole] || ROLE_TABS['school-admin'];

  return (
    <nav
      aria-label="Mobile quick navigation"
      className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[#E2E8F0] dark:border-[#262C47] bg-white/95 dark:bg-[#141729]/95 backdrop-blur-md shadow-[0_-4px_20px_-6px_rgba(20,26,59,0.12)] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-15 max-w-lg mx-auto px-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = isTabActive(tab.id, currentNav);
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectNav(tab.id)}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-xl text-[10px] font-semibold transition-colors cursor-pointer select-none active:scale-95',
                active
                  ? 'text-[var(--school-primary,#4F46E5)]'
                  : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-white'
              )}
            >
              {active && (
                <span
                  aria-hidden="true"
                  className="absolute top-0.5 w-6 h-0.5 rounded-full"
                  style={{ backgroundColor: 'var(--school-primary, #4F46E5)' }}
                />
              )}
              <Icon className={cn('w-4.5 h-4.5 transition-transform', active && 'scale-105')} />
              <span className="truncate max-w-full px-0.5 leading-tight">{tab.label}</span>
            </button>
          );
        })}

        <button
          type="button"
          onClick={onOpenMenu}
          aria-label="Open full navigation menu"
          className="relative flex flex-col items-center justify-center gap-0.5 min-h-[44px] rounded-xl text-[10px] font-semibold text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-white transition-colors cursor-pointer select-none active:scale-95"
        >
          <Menu className="w-4.5 h-4.5" />
          <span className="leading-tight">Menu</span>
        </button>
      </div>
    </nav>
  );
}
