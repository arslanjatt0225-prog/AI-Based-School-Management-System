import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { cn } from '../../lib/utils';

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | '4xl';
}

export function Modal({
  isOpen,
  onClose,
  title,
  description,
  children,
  maxWidth = 'lg',
}: ModalProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'auto';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const maxWidthClass = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
    '4xl': 'max-w-4xl',
  }[maxWidth];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-6 bg-slate-950/65 backdrop-blur-xs sp-modal-backdrop">
      <div
        className={cn(
          'relative w-full bg-white dark:bg-[#141729] rounded-2xl shadow-2xl border border-[#E2E8F0] dark:border-[#262C47] overflow-hidden flex flex-col max-h-[92dvh] sp-modal-panel',
          maxWidthClass
        )}
      >
        <span
          aria-hidden="true"
          className="h-[3px] w-full shrink-0"
          style={{
            background:
              'linear-gradient(90deg, var(--school-primary, #4F46E5), var(--school-accent, #7C3AED), #06B6D4)',
          }}
        />
        <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[#EFF3FA] dark:border-[#1D223A] bg-white dark:bg-[#141729] sticky top-0 z-10 gap-2">
          <div className="min-w-0 pr-2">
            <h3 className="text-sm sm:text-base font-bold text-[#14182E] dark:text-[#F1F5F9] truncate">
              {title}
            </h3>
            {description && (
              <p className="text-[11px] sm:text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5 line-clamp-2">
                {description}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-xl text-[#64748B] dark:text-[#94A3B8] hover:text-[#14182E] dark:hover:text-white hover:bg-[#EEF3FC] dark:hover:bg-[#1B2036] transition-colors duration-150 cursor-pointer shrink-0"
            aria-label="Close modal"
          >
            <X className="w-4.5 h-4.5" />
          </button>
        </div>
        <div className="p-4 sm:p-6 overflow-y-auto space-y-4 text-[#14182E] dark:text-[#F1F5F9]">
          {children}
        </div>
      </div>
    </div>
  );
}
