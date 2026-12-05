import React from 'react';
import { AlertTriangle, Info, Trash2 } from 'lucide-react';
import { Button } from './Button';

interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: 'danger' | 'warning' | 'info';
  isLoading?: boolean;
}

export const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  type = 'danger',
  isLoading = false,
}) => {
  if (!isOpen) return null;

  const isDanger = type === 'danger';
  const isWarning = type === 'warning';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/65 backdrop-blur-xs sp-modal-backdrop">
      <div
        className="w-full max-w-md bg-white dark:bg-[#181627] rounded-xl shadow-2xl border border-[#E5E7EB] dark:border-[#2D2A45] overflow-hidden sp-modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirm-dialog-title"
      >
        <div className="p-4 sm:p-6">
          <div className="flex items-start gap-3 sm:gap-4">
            <div
              className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                isDanger
                  ? 'bg-rose-50 dark:bg-rose-500/15 text-[#E11D48] dark:text-rose-400 border border-rose-200 dark:border-rose-500/30'
                  : isWarning
                  ? 'bg-amber-50 dark:bg-amber-500/15 text-[#D97706] dark:text-amber-400 border border-amber-200 dark:border-amber-500/30'
                  : 'bg-indigo-50 dark:bg-indigo-500/15 text-[#4F46E5] dark:text-indigo-300 border border-indigo-200 dark:border-indigo-500/30'
              }`}
            >
              {isDanger && <Trash2 className="w-5 h-5" />}
              {isWarning && <AlertTriangle className="w-5 h-5" />}
              {!isDanger && !isWarning && <Info className="w-5 h-5" />}
            </div>

            <div className="flex-1 min-w-0">
              <h3
                id="confirm-dialog-title"
                className="text-base font-bold text-[#1E1B2E] dark:text-[#F3F4F6]"
              >
                {title}
              </h3>
              <p className="mt-1.5 text-xs text-[#6B7280] dark:text-[#9CA3AF] leading-relaxed">
                {message}
              </p>
            </div>
          </div>

          <div className="mt-5 sm:mt-6 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5 sm:gap-3 pt-4 border-t border-[#E5E7EB] dark:border-[#2D2A45]">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isLoading}
            >
              {cancelText}
            </Button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={isLoading}
              className={`inline-flex items-center justify-center min-h-9 sm:min-h-0 px-4 py-2 text-xs font-semibold rounded-lg shadow-sm transition cursor-pointer disabled:opacity-50 ${
                isDanger
                  ? 'bg-[#E11D48] text-white hover:bg-[#BE123C] focus:ring-2 focus:ring-rose-500 focus:ring-offset-2'
                  : isWarning
                  ? 'bg-[#D97706] text-white hover:bg-amber-700 focus:ring-2 focus:ring-amber-500 focus:ring-offset-2'
                  : 'bg-[#4F46E5] text-white hover:bg-[#4338CA] focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2'
              }`}
            >
              {isLoading ? 'Processing...' : confirmText}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
