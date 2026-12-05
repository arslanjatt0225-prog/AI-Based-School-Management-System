import React, { useState, useEffect } from 'react';
import { LayoutGrid, List, CheckCircle2, PauseCircle, LogOut as LeaveIcon, AlertTriangle } from 'lucide-react';
import { cn } from '../../lib/utils';

export type DirectoryViewMode = 'grid' | 'list';

interface DirectoryViewToggleProps {
  value: DirectoryViewMode;
  onChange: (mode: DirectoryViewMode) => void;
  className?: string;
}

export const DirectoryViewToggle: React.FC<DirectoryViewToggleProps> = ({
  value,
  onChange,
  className,
}) => {
  return (
    <div
      role="group"
      aria-label="Directory layout view switcher"
      className={cn(
        'inline-flex items-center p-1 rounded-xl bg-[#EEF2FA] dark:bg-[#1B2036] border border-[#E2E8F0] dark:border-[#262C47] shrink-0',
        className
      )}
    >
      <button
        type="button"
        onClick={() => onChange('grid')}
        aria-pressed={value === 'grid'}
        className={cn(
          'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]',
          value === 'grid'
            ? 'bg-white dark:bg-[#272D4B] text-[#14182E] dark:text-[#F1F5F9] shadow-xs'
            : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-[#F1F5F9]'
        )}
      >
        <LayoutGrid className="w-3.5 h-3.5" />
        <span>Grid View</span>
      </button>
      <button
        type="button"
        onClick={() => onChange('list')}
        aria-pressed={value === 'list'}
        className={cn(
          'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all duration-150 cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#4F46E5]',
          value === 'list'
            ? 'bg-white dark:bg-[#272D4B] text-[#14182E] dark:text-[#F1F5F9] shadow-xs'
            : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-[#F1F5F9]'
        )}
      >
        <List className="w-3.5 h-3.5" />
        <span>List View</span>
      </button>
    </div>
  );
};

export type AvatarTone = 'blue' | 'purple' | 'green' | 'teal' | 'pink' | 'orange' | 'indigo';

const AVATAR_TONE_CLASSES: Record<AvatarTone, string> = {
  blue: 'bg-blue-100/90 text-blue-700 ring-blue-200/80 dark:bg-blue-500/20 dark:text-blue-300 dark:ring-blue-500/30',
  purple: 'bg-purple-100/90 text-purple-700 ring-purple-200/80 dark:bg-purple-500/20 dark:text-purple-300 dark:ring-purple-500/30',
  green: 'bg-emerald-100/90 text-emerald-700 ring-emerald-200/80 dark:bg-emerald-500/20 dark:text-emerald-300 dark:ring-emerald-500/30',
  teal: 'bg-teal-100/90 text-teal-700 ring-teal-200/80 dark:bg-teal-500/20 dark:text-teal-300 dark:ring-teal-500/30',
  pink: 'bg-pink-100/90 text-pink-700 ring-pink-200/80 dark:bg-pink-500/20 dark:text-pink-300 dark:ring-pink-500/30',
  orange: 'bg-amber-100/90 text-amber-700 ring-amber-200/80 dark:bg-amber-500/20 dark:text-amber-300 dark:ring-amber-500/30',
  indigo: 'bg-indigo-100/90 text-indigo-700 ring-indigo-200/80 dark:bg-indigo-500/20 dark:text-indigo-300 dark:ring-indigo-500/30',
};

export function extractInitial(fullName: string): string {
  const cleaned = fullName
    .replace(/^(Prof\.|Dr\.|Mr\.|Mrs\.|Ms\.|Engr\.|Maulana|Hafiz)\s+/i, '')
    .trim();
  const ch = (cleaned || fullName).trim().charAt(0);
  return ch ? ch.toUpperCase() : '?';
}

interface DirectoryAvatarProps {
  name: string;
  photoUrl?: string;
  tone?: AvatarTone;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

export const DirectoryAvatar: React.FC<DirectoryAvatarProps> = ({
  name,
  photoUrl,
  tone = 'indigo',
  size = 'lg',
  className,
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [photoUrl]);

  const sizeClass = {
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm',
    lg: 'w-14 h-14 text-lg',
    xl: 'w-20 h-20 text-2xl',
  }[size];

  const showImg = Boolean(photoUrl && photoUrl.trim() && !imgFailed);

  return (
    <div
      className={cn(
        'rounded-full flex items-center justify-center font-bold shrink-0 overflow-hidden ring-2 select-none transition-transform duration-200',
        sizeClass,
        AVATAR_TONE_CLASSES[tone],
        className
      )}
    >
      {showImg ? (
        <img
          src={photoUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{extractInitial(name)}</span>
      )}
    </div>
  );
};

interface DirectoryStatusBadgeProps {
  status: string;
  size?: 'xs' | 'sm';
}

export const DirectoryStatusBadge: React.FC<DirectoryStatusBadgeProps> = ({
  status,
  size = 'xs',
}) => {
  const normalized = status.toLowerCase();

  let badgeStyle =
    'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700';
  let label = status;
  let Icon = PauseCircle;

  if (normalized === 'active') {
    badgeStyle =
      'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30';
    label = 'Active';
    Icon = CheckCircle2;
  } else if (normalized === 'inactive') {
    badgeStyle =
      'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800/70 dark:text-slate-300 dark:border-slate-700';
    label = 'Inactive';
    Icon = PauseCircle;
  } else if (normalized === 'on_leave' || normalized === 'on leave') {
    badgeStyle =
      'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30';
    label = 'On Leave';
    Icon = PauseCircle;
  } else if (normalized === 'left' || normalized === 'resigned') {
    badgeStyle =
      'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30';
    label = normalized === 'resigned' ? 'Resigned' : 'Left';
    Icon = LeaveIcon;
  } else if (normalized === 'suspended') {
    badgeStyle =
      'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-500/30';
    label = 'Suspended';
    Icon = AlertTriangle;
  } else if (normalized === 'alumni') {
    badgeStyle =
      'bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-500/30';
    label = 'Alumni';
    Icon = CheckCircle2;
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-md border font-semibold whitespace-nowrap shrink-0',
        size === 'xs' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]',
        badgeStyle
      )}
    >
      <Icon className="w-2.5 h-2.5 shrink-0" />
      <span>{label}</span>
    </span>
  );
};
