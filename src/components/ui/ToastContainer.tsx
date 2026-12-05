import React from 'react';
import { CheckCircle2, AlertCircle, Info, AlertTriangle, X } from 'lucide-react';
import { useSchoolData } from '../../context/SchoolDataContext';

export const ToastContainer: React.FC = () => {
  const { toasts, removeToast } = useSchoolData();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed top-4 left-4 right-4 sm:left-auto sm:right-4 z-[9999] flex flex-col gap-2.5 sm:max-w-sm sm:w-full pointer-events-none"
    >
      {toasts.map((toast) => {
        const isSuccess = toast.type === 'success';
        const isError = toast.type === 'error';
        const isWarning = toast.type === 'warning';

        return (
          <div
            key={toast.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 p-4 rounded-xl shadow-lg border text-xs transition-all duration-200 sp-toast-enter bg-white dark:bg-[#181627] ${
              isSuccess
                ? 'border-emerald-200 dark:border-emerald-500/30 text-[#1E1B2E] dark:text-[#F3F4F6]'
                : isError
                ? 'border-rose-200 dark:border-rose-500/30 text-[#1E1B2E] dark:text-[#F3F4F6]'
                : isWarning
                ? 'border-amber-200 dark:border-amber-500/30 text-[#1E1B2E] dark:text-[#F3F4F6]'
                : 'border-indigo-200 dark:border-indigo-500/30 text-[#1E1B2E] dark:text-[#F3F4F6]'
            }`}
          >
            <div className="shrink-0 mt-0.5">
              {isSuccess && <CheckCircle2 className="w-4 h-4 text-[#059669] dark:text-emerald-400" />}
              {isError && <AlertCircle className="w-4 h-4 text-[#E11D48] dark:text-rose-400" />}
              {isWarning && <AlertTriangle className="w-4 h-4 text-[#D97706] dark:text-amber-400" />}
              {!isSuccess && !isError && !isWarning && (
                <Info className="w-4 h-4 text-[#4F46E5] dark:text-indigo-400" />
              )}
            </div>

            <div className="flex-1 min-w-0 pr-1">
              <p className="font-semibold text-[#1E1B2E] dark:text-[#F3F4F6] leading-snug">
                {toast.message}
              </p>
              {toast.description && (
                <p className="text-[#6B7280] dark:text-[#9CA3AF] mt-0.5 text-[11px] leading-relaxed">
                  {toast.description}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => removeToast(toast.id)}
              className="shrink-0 p-1 rounded-md text-[#6B7280] dark:text-[#9CA3AF] hover:text-[#1E1B2E] dark:hover:text-white hover:bg-[#F5F6FA] dark:hover:bg-[#221F35] transition cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
