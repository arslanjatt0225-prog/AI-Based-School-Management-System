import React from 'react';
import { cn } from '../../lib/utils';

export type CardAccentTone =
  | 'none'
  | 'blue'
  | 'purple'
  | 'green'
  | 'orange'
  | 'cyan'
  | 'pink'
  | 'indigo'
  | 'teal'
  | 'rose';

const CARD_TOP_BAR_MAP: Record<Exclude<CardAccentTone, 'none'>, string> = {
  blue: 'from-blue-500 via-sky-400 to-indigo-500',
  purple: 'from-purple-500 via-fuchsia-400 to-violet-500',
  green: 'from-emerald-500 via-green-400 to-teal-500',
  orange: 'from-amber-400 via-orange-500 to-rose-400',
  cyan: 'from-cyan-400 via-sky-500 to-blue-500',
  pink: 'from-pink-500 via-rose-400 to-fuchsia-500',
  indigo: 'from-indigo-500 via-blue-500 to-violet-500',
  teal: 'from-teal-400 via-emerald-500 to-cyan-500',
  rose: 'from-rose-500 via-red-400 to-orange-400',
};

export function Card({
  className,
  children,
  accentTone = 'none',
  ...props
}: React.HTMLAttributes<HTMLDivElement> & { accentTone?: CardAccentTone }) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl border border-[#E2E8F0] dark:border-[#262C47] sp-glossy-card text-[#14182E] dark:text-[#F1F5F9] saas-card-shadow transition-[border-color,box-shadow,background-color] duration-200',
        className
      )}
      {...props}
    >
      {accentTone !== 'none' && (
        <span
          aria-hidden="true"
          className={cn(
            'absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r z-10 pointer-events-none',
            CARD_TOP_BAR_MAP[accentTone]
          )}
        />
      )}
      {children}
    </div>
  );
}

export function CardHeader({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'px-4 py-3 border-b border-[#EFF3FA] dark:border-[#1D223A]',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardTitle({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={cn(
        'text-[13.5px] sm:text-sm font-bold leading-snug text-[#14182E] dark:text-[#F1F5F9] tracking-tight',
        className
      )}
      {...props}
    >
      {children}
    </h3>
  );
}

export function CardDescription({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn('text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5 leading-snug', className)}
      {...props}
    >
      {children}
    </p>
  );
}

export function CardContent({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn('p-4', className)} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({
  className,
  children,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'px-4 py-2.5 bg-[#F7F9FE] dark:bg-[#1B2036] border-t border-[#EFF3FA] dark:border-[#1D223A] rounded-b-2xl flex flex-wrap items-center justify-between gap-2',
        className
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function SectionDivider({
  icon,
  label,
  tone = 'indigo',
  className,
}: {
  icon?: React.ReactNode;
  label: string;
  tone?: 'indigo' | 'blue' | 'purple' | 'green' | 'orange' | 'cyan' | 'pink';
  className?: string;
}) {
  const iconBadge = {
    indigo: 'bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-300',
    blue: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-300',
    purple: 'bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-300',
    green: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-300',
    orange: 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-300',
    cyan: 'bg-cyan-50 text-cyan-600 dark:bg-cyan-950/60 dark:text-cyan-300',
    pink: 'bg-pink-50 text-pink-600 dark:bg-pink-950/60 dark:text-pink-300',
  }[tone];

  return (
    <div className={cn('flex items-center gap-2 pt-0.5', className)}>
      {icon && (
        <span
          className={cn(
            'w-5 h-5 rounded-md flex items-center justify-center [&>svg]:w-3 [&>svg]:h-3 shrink-0',
            iconBadge
          )}
        >
          {icon}
        </span>
      )}
      <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#475569] dark:text-[#94A3B8] whitespace-nowrap">
        {label}
      </span>
      <div className="flex-1 h-px bg-gradient-to-r from-[#E2E8F0] via-[#E2E8F0]/60 to-transparent dark:from-[#262C47] dark:via-[#262C47]/60" />
    </div>
  );
}
