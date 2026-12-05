import React from 'react';
import { cn } from '../../lib/utils';

export interface TabOption {
  id: string;
  label: string;
  icon?: React.ReactNode;
  badge?: string | number;
}

interface TabsProps {
  tabs: TabOption[];
  activeTab: string;
  onChange: (tabId: string) => void;
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({ tabs, activeTab, onChange, className }) => {
  return (
    <div
      className={cn(
        'sp-glossy-card border border-[#E2E8F0] dark:border-[#262C47] rounded-2xl p-1.5 saas-card-shadow overflow-x-auto max-w-full [scrollbar-width:none] [&::-webkit-scrollbar]:hidden transition-colors',
        className
      )}
    >
      <div className="flex items-center gap-1 min-w-max">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              style={
                isActive
                  ? {
                      background:
                        'linear-gradient(135deg, var(--school-primary, #4F46E5), var(--school-accent, #7C3AED))',
                      color: 'var(--school-primary-fg, #FFFFFF)',
                    }
                  : undefined
              }
              className={cn(
                'flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-[background,color,box-shadow,transform] duration-150 ease-out active:scale-[0.98] cursor-pointer whitespace-nowrap shrink-0',
                isActive
                  ? 'shadow-sm shadow-indigo-500/20'
                  : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-[#F1F5F9] hover:bg-[#EEF3FC] dark:hover:bg-[#1B2036]'
              )}
            >
              {tab.icon && <span className="shrink-0">{tab.icon}</span>}
              <span>{tab.label}</span>
              {tab.badge !== undefined && (
                <span
                  className={cn(
                    'text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md',
                    isActive
                      ? 'bg-white/25 text-white'
                      : 'bg-[#EEF3FC] dark:bg-[#1B2036] text-[#475569] dark:text-[#CBD5E1]'
                  )}
                >
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
