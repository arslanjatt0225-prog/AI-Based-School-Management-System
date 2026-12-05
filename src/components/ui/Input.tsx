import React from 'react';
import { cn } from '../../lib/utils';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  icon?: React.ReactNode;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type = 'text', label, helperText, error, icon, ...props }, ref) => {
    return (
      <div className="w-full space-y-1.5">
        {label && (
          <label className="block text-xs font-semibold text-[#1E1B2E] dark:text-[#E5E7EB]">
            {label}
          </label>
        )}
        <div className="relative flex items-center min-w-0">
          {icon && (
            <div className="absolute left-3 text-[#6B7280] dark:text-[#9CA3AF] pointer-events-none flex items-center shrink-0">
              {icon}
            </div>
          )}
          <input
            type={type}
            ref={ref}
            className={cn(
              'w-full min-w-0 max-w-full box-border h-10 rounded-xl border border-[#E5E7EB] dark:border-[#2D2A45] bg-white dark:bg-[#221F35] px-3.5 py-2 text-sm text-[#1E1B2E] dark:text-[#F3F4F6] placeholder:text-[#9CA3AF] dark:placeholder:text-[#6B7280] hover:border-indigo-300 dark:hover:border-indigo-500/40 focus:border-[var(--school-primary,#4F46E5)] focus:ring-2 focus:ring-[var(--school-primary-soft,rgba(79,70,229,0.15))] focus:outline-none transition-[border-color,box-shadow,background-color] duration-150 disabled:opacity-50',
              icon && 'pl-9',
              error && 'border-[#E11D48] focus:border-[#E11D48] focus:ring-rose-500/20',
              className
            )}
            {...props}
          />
        </div>
        {error ? (
          <p className="text-xs text-[#E11D48] dark:text-rose-400 sp-page-enter">{error}</p>
        ) : helperText ? (
          <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

Input.displayName = 'Input';

export interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  options: { value: string; label: string }[];
}

export const Select = React.forwardRef<HTMLSelectElement, SelectProps>(
  ({ className, label, error, options, ...props }, ref) => {
    return (
      <div className="w-full space-y-1.5 min-w-0">
        {label && (
          <label className="block text-xs font-semibold text-[#1E1B2E] dark:text-[#E5E7EB]">
            {label}
          </label>
        )}
        <select
          ref={ref}
          className={cn(
            'w-full min-w-0 max-w-full box-border h-10 rounded-xl border border-[#E5E7EB] dark:border-[#2D2A45] bg-white dark:bg-[#221F35] px-3.5 py-2 text-sm text-[#1E1B2E] dark:text-[#F3F4F6] hover:border-indigo-300 dark:hover:border-indigo-500/40 focus:border-[var(--school-primary,#4F46E5)] focus:ring-2 focus:ring-[var(--school-primary-soft,rgba(79,70,229,0.15))] focus:outline-none transition-[border-color,box-shadow] duration-150 disabled:opacity-50 cursor-pointer',
            error && 'border-[#E11D48] focus:border-[#E11D48] focus:ring-rose-500/20',
            className
          )}
          {...props}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        {error && <p className="text-xs text-[#E11D48] dark:text-rose-400">{error}</p>}
      </div>
    );
  }
);

Select.displayName = 'Select';
