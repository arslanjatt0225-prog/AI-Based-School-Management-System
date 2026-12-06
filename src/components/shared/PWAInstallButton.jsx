'use client';

import { useState } from "react";
import { Download, Smartphone } from "lucide-react";
import { usePWAInstall } from "../../hooks/usePWAInstall";
const PWAInstallButton = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  if (isInstalled) {
    return null;
  }
  if (isInstallable) {
    return <button
      type="button"
      onClick={install}
      className="flex items-center gap-1.5 rounded-lg bg-[#4F46E5] px-2.5 sm:px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#4338CA] transition cursor-pointer shrink-0"
      title="Install Al Miftah Academy to your desktop or device"
      aria-label="Install App"
    >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Install App</span>
      </button>;
  }
  if (isIOS) {
    return <>
        <button
      type="button"
      onClick={() => setShowIOSGuide(true)}
      className="flex items-center gap-1.5 rounded-lg border border-[#E5E7EB] dark:border-[#2D2A45] bg-white dark:bg-[#221F35] px-2.5 sm:px-3 py-1.5 text-xs font-medium text-[#1E1B2E] dark:text-[#F3F4F6] hover:bg-[#F5F6FA] dark:hover:bg-[#2A2742] transition cursor-pointer shrink-0"
      title="Install on iOS"
      aria-label="Install iOS"
    >
          <Smartphone className="w-3.5 h-3.5 text-[#4F46E5] dark:text-indigo-400" />
          <span className="hidden sm:inline">Install iOS</span>
        </button>

        {showIOSGuide && <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="ios-install-title"
          onClick={() => setShowIOSGuide(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 sp-modal-backdrop"
        >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-sm rounded-xl bg-white dark:bg-[#181627] p-6 shadow-xl border border-[#E5E7EB] dark:border-[#2D2A45] sp-modal-panel"
            >
              <h3 id="ios-install-title" className="text-base font-bold text-[#1E1B2E] dark:text-[#F3F4F6]">
                Install Al Miftah Academy on iPhone / iPad
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#6B7280] dark:text-[#9CA3AF]">
                1. Tap the <strong>Share</strong> button in Safari’s bottom toolbar.<br />
                2. Scroll down and tap <strong>Add to Home Screen</strong>.<br />
                3. Launch directly from your Home Screen with offline capabilities.
              </p>
              <button
      type="button"
      onClick={() => setShowIOSGuide(false)}
      className="mt-4 w-full rounded-lg bg-[#4F46E5] py-2 text-xs font-semibold text-white hover:bg-[#4338CA] cursor-pointer"
    >
                Got it
              </button>
            </div>
          </div>}
      </>;
  }
  return null;
};
export {
  PWAInstallButton
};
