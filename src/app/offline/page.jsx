'use client';

import { WifiOff, RefreshCw, Home } from 'lucide-react';

export default function OfflinePage() {
  return (
    <div className="min-h-dvh flex items-center justify-center p-4 bg-[#F3F6FC] dark:bg-[#0B0D19] text-[#14182E] dark:text-[#F1F5F9]">
      <div className="w-full max-w-md rounded-2xl border border-[#E2E8F0] dark:border-[#262C47] bg-white dark:bg-[#141729] p-7 text-center saas-card-shadow space-y-5">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
          <WifiOff className="w-7 h-7" />
        </div>

        <div className="space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#4F46E5] dark:text-indigo-400">
            SchoolPro · Al Miftah Academy
          </p>
          <h1 className="text-xl font-extrabold tracking-tight">
            You&apos;re Currently Offline
          </h1>
          <p className="text-xs leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
            We couldn&apos;t reach the school server. Check your Wi-Fi or mobile data connection,
            then tap retry to resume syncing live student, attendance, and fee records.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="flex-1 inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl bg-[#4F46E5] hover:bg-[#4338CA] text-white text-xs font-semibold transition cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry Connection</span>
          </button>
          <a
            href="/"
            className="flex-1 inline-flex items-center justify-center gap-2 h-10 px-4 rounded-xl border border-[#E2E8F0] dark:border-[#262C47] bg-[#F7F9FE] dark:bg-[#1B2036] hover:bg-[#EEF3FC] dark:hover:bg-[#232945] text-xs font-semibold transition"
          >
            <Home className="w-3.5 h-3.5" />
            <span>Open Dashboard</span>
          </a>
        </div>
      </div>
    </div>
  );
}
