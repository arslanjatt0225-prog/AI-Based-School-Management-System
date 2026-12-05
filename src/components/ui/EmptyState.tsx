import React from 'react';
import { Button } from './Button';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const EmptyState: React.FC<EmptyStateProps> = ({
  icon,
  title,
  description,
  actionLabel,
  onAction,
}) => {
  return (
    <div className="rounded-xl border border-dashed border-[#D1D5DB] dark:border-[#373452] bg-white dark:bg-[#181627] p-8 sm:p-12 text-center flex flex-col items-center justify-center space-y-3 transition-colors">
      <div
        className="w-12 h-12 rounded-xl flex items-center justify-center"
        style={{
          backgroundColor: 'var(--school-primary-soft, rgba(79,70,229,0.12))',
          color: 'var(--school-primary, #4F46E5)',
        }}
      >
        {icon}
      </div>
      <div className="max-w-sm space-y-1">
        <h4 className="text-sm font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">{title}</h4>
        <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF] leading-relaxed">
          {description}
        </p>
      </div>
      {actionLabel && onAction && (
        <div className="pt-2">
          <Button size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      )}
    </div>
  );
};
