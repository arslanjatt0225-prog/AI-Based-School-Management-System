import React from 'react';
import { cn } from '../../lib/utils';

export type HeaderAccentTone =
  | 'primary'
  | 'blue'
  | 'purple'
  | 'green'
  | 'orange'
  | 'cyan'
  | 'pink'
  | 'violet'
  | 'indigo';

const ACCENT_MAP: Record<
  Exclude<HeaderAccentTone, 'primary'>,
  { bar: string; kicker: string; iconBg: string }
> = {
  blue: {
    bar: 'from-blue-500 via-sky-500 to-indigo-500',
    kicker: 'text-blue-600 dark:text-blue-400',
    iconBg: 'bg-gradient-to-br from-blue-500 to-indigo-600 shadow-blue-500/25',
  },
  purple: {
    bar: 'from-purple-500 via-violet-500 to-fuchsia-500',
    kicker: 'text-purple-600 dark:text-purple-400',
    iconBg: 'bg-gradient-to-br from-purple-500 to-violet-600 shadow-purple-500/25',
  },
  green: {
    bar: 'from-emerald-500 via-green-500 to-teal-500',
    kicker: 'text-emerald-600 dark:text-emerald-400',
    iconBg: 'bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-500/25',
  },
  orange: {
    bar: 'from-amber-500 via-orange-500 to-rose-500',
    kicker: 'text-amber-600 dark:text-amber-400',
    iconBg: 'bg-gradient-to-br from-amber-500 to-orange-600 shadow-orange-500/25',
  },
  cyan: {
    bar: 'from-cyan-500 via-sky-500 to-blue-500',
    kicker: 'text-cyan-600 dark:text-cyan-400',
    iconBg: 'bg-gradient-to-br from-cyan-500 to-sky-600 shadow-cyan-500/25',
  },
  pink: {
    bar: 'from-pink-500 via-rose-500 to-fuchsia-500',
    kicker: 'text-pink-600 dark:text-pink-400',
    iconBg: 'bg-gradient-to-br from-pink-500 to-rose-600 shadow-pink-500/25',
  },
  violet: {
    bar: 'from-violet-500 via-purple-500 to-indigo-500',
    kicker: 'text-violet-600 dark:text-violet-400',
    iconBg: 'bg-gradient-to-br from-violet-500 to-purple-600 shadow-violet-500/25',
  },
  indigo: {
    bar: 'from-indigo-500 via-blue-500 to-purple-500',
    kicker: 'text-indigo-600 dark:text-indigo-400',
    iconBg: 'bg-gradient-to-br from-indigo-500 to-purple-600 shadow-indigo-500/25',
  },
};

interface PageHeaderProps {
  kicker?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
  icon?: React.ReactNode;
  accentTone?: HeaderAccentTone;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  kicker,
  title,
  description,
  actions,
  icon,
  accentTone = 'primary',
}) => {
  const accent = accentTone !== 'primary' ? ACCENT_MAP[accentTone] : null;

  return (
    <div className="relative overflow-hidden sp-glossy-card border border-[#E2E8F0] dark:border-[#262C47] rounded-2xl px-4 py-3.5 sm:px-5 sm:py-4 saas-card-shadow flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors">
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-x-0 top-0 h-[3px]',
          accent ? `bg-gradient-to-r ${accent.bar}` : ''
        )}
        style={
          !accent
            ? {
                background:
                  'linear-gradient(90deg, var(--school-primary, #4F46E5), var(--school-accent, #7C3AED))',
              }
            : undefined
        }
      />
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        {icon && (
          <div
            className={cn(
              'w-10 h-10 rounded-xl flex items-center justify-center text-white shadow-md shrink-0 [&>svg]:w-5 [&>svg]:h-5',
              accent ? accent.iconBg : ''
            )}
            style={
              !accent
                ? {
                    background:
                      'linear-gradient(135deg, var(--school-primary, #4F46E5), var(--school-accent, #7C3AED))',
                  }
                : undefined
            }
          >
            {icon}
          </div>
        )}
        <div className="min-w-0">
          {kicker && (
            <p
              className={cn(
                'text-[10px] font-bold uppercase tracking-wider',
                accent?.kicker
              )}
              style={!accent ? { color: 'var(--school-primary, #4F46E5)' } : undefined}
            >
              {kicker}
            </p>
          )}
          <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-[#14182E] dark:text-[#F1F5F9] mt-0.5 leading-snug">
            {title}
          </h1>
          {description && (
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5 max-w-3xl leading-snug">
              {description}
            </p>
          )}
        </div>
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>
      )}
    </div>
  );
};
