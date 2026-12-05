import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

interface PaginationProps {
  currentPage: number;
  totalPages: number;
  totalItems: number;
  pageSize: number;
  onPageChange: (page: number) => void;
}

export const Pagination: React.FC<PaginationProps> = ({
  currentPage,
  totalPages,
  totalItems,
  pageSize,
  onPageChange,
}) => {
  if (totalItems === 0) return null;

  const start = (currentPage - 1) * pageSize + 1;
  const end = Math.min(currentPage * pageSize, totalItems);

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-[#E5E7EB] dark:border-[#2D2A45] bg-[#F8F9FC] dark:bg-[#221F35] rounded-b-xl text-xs transition-colors">
      <p className="text-[#6B7280] dark:text-[#9CA3AF] tabular-nums">
        Showing <span className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">{start}</span> to{' '}
        <span className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">{end}</span> of{' '}
        <span className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6]">{totalItems}</span> records
      </p>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(Math.max(1, currentPage - 1))}
          disabled={currentPage <= 1}
          className="h-8 px-2.5 rounded-lg border border-[#E5E7EB] dark:border-[#2D2A45] bg-white dark:bg-[#181627] text-[#1E1B2E] dark:text-[#F3F4F6] hover:bg-[#F5F6FA] dark:hover:bg-[#2A2742] hover:border-indigo-300 dark:hover:border-indigo-500/40 disabled:opacity-40 disabled:pointer-events-none flex items-center gap-1 cursor-pointer transition-[background-color,border-color,transform] duration-150 active:scale-[0.97]"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span>Prev</span>
        </button>
        <span className="px-2.5 text-xs font-mono font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] tabular-nums">
          {currentPage} / {totalPages}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(Math.min(totalPages, currentPage + 1))}
          disabled={currentPage >= totalPages}
          className="h-8 px-2.5 rounded-lg border border-[#E5E7EB] dark:border-[#2D2A45] bg-white dark:bg-[#181627] text-[#1E1B2E] dark:text-[#F3F4F6] hover:bg-[#F5F6FA] dark:hover:bg-[#2A2742] hover:border-indigo-300 dark:hover:border-indigo-500/40 disabled:opacity-40 disabled:pointer-events-none flex items-center gap-1 cursor-pointer transition-[background-color,border-color,transform] duration-150 active:scale-[0.97]"
        >
          <span>Next</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
