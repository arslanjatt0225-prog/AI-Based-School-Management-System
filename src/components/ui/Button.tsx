import React from 'react';
import { cn } from '../../lib/utils';

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  icon?: React.ReactNode;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', icon, children, ...props }, ref) => {
    const baseStyles =
      'inline-flex items-center justify-center font-semibold transition-[background-color,border-color,color,box-shadow,transform,filter] duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--school-primary,#4F46E5)] focus-visible:ring-offset-1 dark:focus-visible:ring-offset-[#141729] disabled:pointer-events-none disabled:opacity-50 whitespace-nowrap shrink-0 rounded-xl cursor-pointer active:scale-[0.98]';

    const variants = {
      primary:
        'bg-gradient-to-r from-[var(--school-primary,#4F46E5)] to-[var(--school-accent,#6366F1)] text-[var(--school-primary-fg,#FFFFFF)] hover:brightness-105 shadow-sm shadow-indigo-500/20 hover:shadow-md hover:shadow-indigo-500/25',
      secondary:
        'bg-gradient-to-r from-[var(--school-secondary,#141A3B)] to-[#273274] text-[var(--school-secondary-fg,#FFFFFF)] hover:brightness-110 shadow-sm hover:shadow-md',
      outline:
        'border border-[#E2E8F0] dark:border-[#262C47] bg-white dark:bg-[#1B2036] text-[#14182E] dark:text-[#F1F5F9] hover:bg-[#F3F6FC] dark:hover:bg-[#232945] hover:border-indigo-300 dark:hover:border-indigo-500/40 shadow-2xs',
      ghost:
        'text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-[#F1F5F9] hover:bg-[#EEF3FC] dark:hover:bg-[#1B2036]',
      danger:
        'bg-gradient-to-r from-rose-600 to-red-600 text-white hover:brightness-105 shadow-sm shadow-rose-500/20 hover:shadow-md',
    };

    const sizes = {
      sm: 'min-h-9 sm:min-h-0 sm:h-8 px-3 text-xs gap-1.5',
      md: 'min-h-10 sm:min-h-0 sm:h-9 px-3.5 sm:px-4 text-xs sm:text-sm gap-2',
      lg: 'h-10 px-4 sm:px-5 text-sm gap-2',
    };

    return (
      <button
        ref={ref}
        className={cn(baseStyles, variants[variant], sizes[size], className)}
        {...props}
      >
        {icon && <span className="shrink-0 flex items-center">{icon}</span>}
        {children}
      </button>
    );
  }
);

Button.displayName = 'Button';
