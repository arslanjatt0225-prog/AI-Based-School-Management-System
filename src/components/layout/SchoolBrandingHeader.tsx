import React from 'react';
import { Award, Calendar } from 'lucide-react';
import { School, UserProfile } from '../../types';
import { cn } from '../../lib/utils';
import { HeaderAccentTone } from '../ui/PageHeader';

const BRAND_BAR_MAP: Record<Exclude<HeaderAccentTone, 'primary'>, string> = {
  blue: 'from-blue-500 via-sky-500 to-indigo-500',
  purple: 'from-purple-500 via-violet-500 to-fuchsia-500',
  green: 'from-emerald-500 via-green-500 to-teal-500',
  orange: 'from-amber-500 via-orange-500 to-rose-500',
  cyan: 'from-cyan-500 via-sky-500 to-blue-500',
  pink: 'from-pink-500 via-rose-500 to-fuchsia-500',
  violet: 'from-violet-500 via-purple-500 to-indigo-500',
  indigo: 'from-indigo-500 via-blue-500 to-purple-500',
};

interface SchoolBrandingHeaderProps {
  school?: School;
  currentUser?: UserProfile;
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
  accentTone?: HeaderAccentTone;
}

export const SchoolBrandingHeader: React.FC<SchoolBrandingHeaderProps> = ({
  school,
  currentUser,
  title,
  subtitle,
  action,
  accentTone = 'primary',
}) => {
  const schoolName = school?.name || currentUser?.schoolName || 'Al Miftah Academy';
  const campusName = school?.campusName || currentUser?.campusName || 'Main Campus';
  const boardName = school?.board || 'Federal Board (FBISE)';
  const logoUrl = school?.logoUrl || currentUser?.schoolLogo || '/logo/schoolpro-logo.svg';
  const accentBar = accentTone !== 'primary' ? BRAND_BAR_MAP[accentTone] : null;

  return (
    <div className="relative overflow-hidden sp-glossy-card border border-[#E2E8F0] dark:border-[#262C47] rounded-2xl px-4 py-3.5 saas-card-shadow transition-colors">
      <span
        aria-hidden="true"
        className={cn(
          'absolute inset-x-0 top-0 h-[3px]',
          accentBar ? `bg-gradient-to-r ${accentBar}` : ''
        )}
        style={
          !accentBar
            ? {
                background:
                  'linear-gradient(90deg, var(--school-primary, #4F46E5), var(--school-accent, #7C3AED))',
              }
            : undefined
        }
      />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Left: Institution Branding & Module Context */}
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-10 h-10 rounded-xl p-1.5 flex items-center justify-center shrink-0 border border-black/10 dark:border-white/15 shadow-sm"
            style={{
              background:
                'linear-gradient(135deg, var(--school-secondary, #141A3B), var(--school-primary, #4F46E5))',
            }}
          >
            <img
              src={logoUrl}
              alt={schoolName}
              className="w-full h-full object-contain"
              onError={(e) => {
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          </div>

          <div className="min-w-0">
            <h1 className="font-extrabold text-base sm:text-lg text-[#14182E] dark:text-[#F1F5F9] tracking-tight truncate leading-snug">
              {title}
            </h1>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
              <span className="font-semibold text-[#14182E] dark:text-[#E2E8F0] truncate">
                {schoolName}
              </span>
              <span className="text-[#CBD5E1] dark:text-[#334155]" aria-hidden="true">
                ·
              </span>
              <span
                className="font-semibold truncate"
                style={{ color: 'var(--school-primary, #4F46E5)' }}
              >
                {campusName}
              </span>
              <span className="text-[#CBD5E1] dark:text-[#334155] hidden sm:inline" aria-hidden="true">
                ·
              </span>
              <span className="hidden sm:inline-flex items-center gap-1 font-medium">
                <Award
                  className="w-3 h-3"
                  style={{ color: 'var(--school-accent, #7C3AED)' }}
                />
                {boardName}
              </span>
              <span className="text-[#CBD5E1] dark:text-[#334155] hidden md:inline" aria-hidden="true">
                ·
              </span>
              <span className="hidden md:inline-flex items-center gap-1 font-mono text-[11px]">
                <Calendar className="w-3 h-3 text-[#64748B] dark:text-[#94A3B8]" />
                Session {school?.academicSession || '2026–2027'}
              </span>
            </div>
            {subtitle && (
              <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5 truncate">
                {subtitle}
              </p>
            )}
          </div>
        </div>

        {/* Right: Action Controls */}
        {action && (
          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start md:self-auto border-t md:border-t-0 pt-2.5 md:pt-0 border-[#EFF3FA] dark:border-[#1D223A] w-full md:w-auto justify-start md:justify-end">
            {action}
          </div>
        )}
      </div>
    </div>
  );
};
