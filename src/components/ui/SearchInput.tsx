import React from 'react';
import { Search, X } from 'lucide-react';
import { cn } from '../../lib/utils';

export interface SearchInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size' | 'type'> {
  value: string;
  onClear?: () => void;
  size?: 'sm' | 'md';
  containerClassName?: string;
}

export const SearchInput = React.forwardRef<HTMLInputElement, SearchInputProps>(
  (
    {
      value,
      onChange,
      onClear,
      placeholder = 'Search...',
      size = 'md',
      className,
      containerClassName,
      disabled,
      ...props
    },
    ref
  ) => {
    const hasValue = typeof value === 'string' && value.length > 0;

    return (
      <div
        className={cn(
          'group relative flex items-center w-full min-w-0 max-w-full box-border overflow-hidden rounded-xl border border-[#E5E7EB] dark:border-[#2D2A45] bg-[#F8F9FC] dark:bg-[#221F35] transition-[border-color,background-color,box-shadow] duration-150 ease-out',
          'hover:border-indigo-300 dark:hover:border-indigo-500/40 hover:bg-white dark:hover:bg-[#2A2742]',
          'focus-within:bg-white dark:focus-within:bg-[#221F35] focus-within:border-[var(--school-primary,#4F46E5)] focus-within:ring-2 focus-within:ring-[var(--school-primary-soft,rgba(79,70,229,0.14))]',
          disabled && 'opacity-55 pointer-events-none',
          size === 'sm' ? 'h-8 px-2.5 gap-2' : 'h-9 px-3 gap-2.5',
          containerClassName
        )}
      >
        <Search
          aria-hidden="true"
          className={cn(
            'shrink-0 pointer-events-none text-[#9CA3AF] transition-colors duration-150 group-focus-within:text-[var(--school-primary,#4F46E5)]',
            size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'
          )}
        />

        <input
          ref={ref}
          type="text"
          value={value}
          onChange={onChange}
          placeholder={placeholder}
          disabled={disabled}
          aria-label={props['aria-label'] || placeholder}
          className={cn(
            'flex-1 w-full min-w-0 max-w-full box-border bg-transparent border-0 p-0 text-xs text-[#1E1B2E] dark:text-[#F3F4F6] leading-normal',
            'placeholder:text-[#9CA3AF] dark:placeholder:text-[#6B7280] placeholder:overflow-hidden placeholder:text-ellipsis placeholder:whitespace-nowrap',
            'overflow-hidden text-ellipsis whitespace-nowrap focus:outline-none',
            className
          )}
          {...props}
        />

        {hasValue && onClear && (
          <button
            type="button"
            onClick={onClear}
            aria-label="Clear search query"
            className="shrink-0 p-0.5 rounded-md text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-white hover:bg-[#E5E7EB] dark:hover:bg-[#2D2A45] transition-colors duration-150 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    );
  }
);

SearchInput.displayName = 'SearchInput';
