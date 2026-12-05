import React from 'react';
import { cn } from '../../lib/utils';
import { AnimatedNumber } from './AnimatedNumber';

export type StatTone =
  | 'blue'
  | 'purple'
  | 'green'
  | 'orange'
  | 'cyan'
  | 'pink'
  | 'violet'
  | 'indigo'
  | 'teal'
  | 'red'
  | 'primary'
  | 'accent';

interface StatCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  trend?: string;
  trendPositive?: boolean;
  icon?: React.ReactNode;
  tone?: StatTone;
  onClick?: () => void;
  className?: string;
}

const TONE_CLASSES: Record<
  Exclude<StatTone, 'primary' | 'accent'>,
  {
    valueText: string;
    iconBg: string;
    topBar: string;
    glow: string;
    hoverBorder: string;
    badgeBg: string;
  }
> = {
  blue: {
    valueText: 'text-blue-600 dark:text-blue-300',
    iconBg: 'bg-gradient-to-br from-blue-500 to-indigo-600 shadow-blue-500/30',
    topBar: 'from-blue-500 via-sky-400 to-indigo-500',
    glow: 'from-blue-500/10 via-sky-400/5 to-transparent',
    hoverBorder: 'hover:border-blue-300 dark:hover:border-blue-500/50',
    badgeBg: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  },
  purple: {
    valueText: 'text-purple-600 dark:text-purple-300',
    iconBg: 'bg-gradient-to-br from-purple-500 to-violet-600 shadow-purple-500/30',
    topBar: 'from-purple-500 via-fuchsia-400 to-violet-500',
    glow: 'from-purple-500/10 via-fuchsia-400/5 to-transparent',
    hoverBorder: 'hover:border-purple-300 dark:hover:border-purple-500/50',
    badgeBg: 'bg-purple-50 text-purple-700 dark:bg-purple-950/60 dark:text-purple-300',
  },
  green: {
    valueText: 'text-emerald-600 dark:text-emerald-300',
    iconBg: 'bg-gradient-to-br from-emerald-500 to-teal-600 shadow-emerald-500/30',
    topBar: 'from-emerald-500 via-green-400 to-teal-500',
    glow: 'from-emerald-500/10 via-teal-400/5 to-transparent',
    hoverBorder: 'hover:border-emerald-300 dark:hover:border-emerald-500/50',
    badgeBg: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  orange: {
    valueText: 'text-amber-600 dark:text-amber-300',
    iconBg: 'bg-gradient-to-br from-amber-500 to-orange-600 shadow-orange-500/30',
    topBar: 'from-amber-400 via-orange-500 to-rose-400',
    glow: 'from-orange-500/10 via-amber-400/5 to-transparent',
    hoverBorder: 'hover:border-orange-300 dark:hover:border-orange-500/50',
    badgeBg: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  },
  cyan: {
    valueText: 'text-cyan-600 dark:text-cyan-300',
    iconBg: 'bg-gradient-to-br from-cyan-500 to-sky-600 shadow-cyan-500/30',
    topBar: 'from-cyan-400 via-sky-500 to-blue-500',
    glow: 'from-cyan-500/10 via-sky-400/5 to-transparent',
    hoverBorder: 'hover:border-cyan-300 dark:hover:border-cyan-500/50',
    badgeBg: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-950/60 dark:text-cyan-300',
  },
  pink: {
    valueText: 'text-pink-600 dark:text-pink-300',
    iconBg: 'bg-gradient-to-br from-pink-500 to-rose-600 shadow-pink-500/30',
    topBar: 'from-pink-500 via-rose-400 to-fuchsia-500',
    glow: 'from-pink-500/10 via-rose-400/5 to-transparent',
    hoverBorder: 'hover:border-pink-300 dark:hover:border-pink-500/50',
    badgeBg: 'bg-pink-50 text-pink-700 dark:bg-pink-950/60 dark:text-pink-300',
  },
  violet: {
    valueText: 'text-violet-600 dark:text-violet-300',
    iconBg: 'bg-gradient-to-br from-violet-500 to-purple-600 shadow-violet-500/30',
    topBar: 'from-violet-500 via-purple-400 to-indigo-500',
    glow: 'from-violet-500/10 via-purple-400/5 to-transparent',
    hoverBorder: 'hover:border-violet-300 dark:hover:border-violet-500/50',
    badgeBg: 'bg-violet-50 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300',
  },
  indigo: {
    valueText: 'text-indigo-600 dark:text-indigo-300',
    iconBg: 'bg-gradient-to-br from-indigo-500 to-blue-600 shadow-indigo-500/30',
    topBar: 'from-indigo-500 via-blue-500 to-violet-500',
    glow: 'from-indigo-500/10 via-blue-400/5 to-transparent',
    hoverBorder: 'hover:border-indigo-300 dark:hover:border-indigo-500/50',
    badgeBg: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
  },
  teal: {
    valueText: 'text-teal-600 dark:text-teal-300',
    iconBg: 'bg-gradient-to-br from-teal-500 to-emerald-600 shadow-teal-500/30',
    topBar: 'from-teal-400 via-emerald-500 to-cyan-500',
    glow: 'from-teal-500/10 via-emerald-400/5 to-transparent',
    hoverBorder: 'hover:border-teal-300 dark:hover:border-teal-500/50',
    badgeBg: 'bg-teal-50 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300',
  },
  red: {
    valueText: 'text-rose-600 dark:text-rose-300',
    iconBg: 'bg-gradient-to-br from-rose-500 to-red-600 shadow-rose-500/30',
    topBar: 'from-rose-500 via-red-400 to-orange-400',
    glow: 'from-rose-500/10 via-red-400/5 to-transparent',
    hoverBorder: 'hover:border-rose-300 dark:hover:border-rose-500/50',
    badgeBg: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  },
};

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  subtext,
  trend,
  trendPositive = true,
  icon,
  tone = 'indigo',
  onClick,
  className,
}) => {
  const isDynamicPrimary = tone === 'primary';
  const isDynamicAccent = tone === 'accent';
  const staticStyle =
    !isDynamicPrimary && !isDynamicAccent ? TONE_CLASSES[tone] : undefined;

  const dynamicValueStyle = isDynamicPrimary
    ? { color: 'var(--school-primary, #4F46E5)' }
    : isDynamicAccent
    ? { color: 'var(--school-accent, #7C3AED)' }
    : undefined;

  const dynamicIconBgStyle = isDynamicPrimary
    ? {
        background:
          'linear-gradient(135deg, var(--school-primary, #4F46E5), var(--school-accent, #7C3AED))',
      }
    : isDynamicAccent
    ? {
        background:
          'linear-gradient(135deg, var(--school-accent, #7C3AED), var(--school-primary, #4F46E5))',
      }
    : undefined;

  const dynamicTopBarStyle = isDynamicPrimary
    ? {
        background:
          'linear-gradient(90deg, var(--school-primary, #4F46E5), var(--school-accent, #7C3AED))',
      }
    : isDynamicAccent
    ? {
        background:
          'linear-gradient(90deg, var(--school-accent, #7C3AED), var(--school-primary, #4F46E5))',
      }
    : undefined;

  const Wrapper = onClick ? 'button' : 'div';

  return (
    <Wrapper
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={cn(
        'group relative overflow-hidden w-full h-full text-left rounded-2xl border border-[#E2E8F0] dark:border-[#262C47] sp-glossy-card px-4 py-3 saas-card-shadow transition-[transform,box-shadow,border-color,background-color] duration-200 ease-out flex flex-col justify-between sp-card-stagger',
        staticStyle?.hoverBorder || 'hover:border-indigo-300 dark:hover:border-indigo-500/50',
        onClick
          ? 'hover:-translate-y-0.5 hover:saas-card-shadow-hover active:translate-y-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--school-primary,#4F46E5)]'
          : 'hover:-translate-y-[1px] hover:shadow-md',
        className
      )}
    >
      {/* Top gradient accent hairline */}
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-x-0 top-0 h-[3px] opacity-90',
          staticStyle ? `bg-gradient-to-r ${staticStyle.topBar}` : ''
        )}
        style={dynamicTopBarStyle}
      />

      {/* Ambient corner tint */}
      <span
        aria-hidden="true"
        className={cn(
          'pointer-events-none absolute -top-8 -right-8 w-24 h-24 rounded-full blur-xl opacity-75 group-hover:opacity-100 transition-opacity duration-300',
          staticStyle ? `bg-gradient-to-br ${staticStyle.glow}` : 'bg-indigo-500/10'
        )}
      />

      <div className="relative flex items-start justify-between gap-2.5 pt-0.5">
        <div className="min-w-0 flex-1">
          <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#64748B] dark:text-[#94A3B8] leading-tight truncate">
            {label}
          </p>
          <div className="mt-1.5 flex items-baseline gap-2 flex-wrap">
            <span
              className={cn(
                'text-lg sm:text-[22px] font-extrabold tracking-tight tabular-nums leading-none',
                staticStyle?.valueText
              )}
              style={dynamicValueStyle}
            >
              <AnimatedNumber value={value} />
            </span>
          </div>
        </div>

        {icon && (
          <span
            className={cn(
              'shrink-0 w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-white shadow-md [&>svg]:w-4.5 [&>svg]:h-4.5 transition-transform duration-200 ease-out group-hover:scale-105 group-hover:rotate-3',
              staticStyle?.iconBg
            )}
            style={dynamicIconBgStyle}
          >
            {icon}
          </span>
        )}
      </div>

      {(subtext || trend) && (
        <div className="relative mt-2 pt-2 border-t border-[#EFF3FA] dark:border-[#1D223A] flex items-center justify-between gap-2">
          {subtext ? (
            <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] leading-snug line-clamp-1 flex-1 min-w-0">
              {subtext}
            </p>
          ) : (
            <span />
          )}
          {trend && (
            <span
              className={cn(
                'text-[10px] font-bold px-1.5 py-0.5 rounded-md whitespace-nowrap leading-tight shrink-0',
                trendPositive
                  ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
              )}
            >
              {trend}
            </span>
          )}
        </div>
      )}
    </Wrapper>
  );
};
