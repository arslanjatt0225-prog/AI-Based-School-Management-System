'use client';

import { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';

const SAFE_HEX = /^#[0-9a-fA-F]{6}$/;

function isSafeLogoHref(url) {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  return (
    trimmed.startsWith('/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('data:image/png;base64,') ||
    trimmed.startsWith('data:image/jpeg;base64,') ||
    trimmed.startsWith('data:image/webp;base64,') ||
    trimmed.startsWith('data:image/svg+xml')
  );
}

function upsertLink(selector, rel, href, extra = {}) {
  let link = document.querySelector(selector);
  if (!link) {
    link = document.createElement('link');
    link.rel = rel;
    document.head.appendChild(link);
  }
  link.href = href;
  Object.entries(extra).forEach(([k, v]) => {
    if (v) link.setAttribute(k, v);
  });
}

export function PWAManager({ activeSchool, themeColor, isDark }) {
  const [waitingWorker, setWaitingWorker] = useState(null);
  const [dismissed, setDismissed] = useState(false);

  // Register Service Worker & listen for clean updates
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return undefined;
    }

    let refreshing = false;
    let registrationRef = null;

    const handleControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);

    const registerSW = async () => {
      try {
        const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
        registrationRef = reg;

        if (reg.waiting && navigator.serviceWorker.controller) {
          setWaitingWorker(reg.waiting);
        }

        reg.addEventListener('updatefound', () => {
          const installing = reg.installing;
          if (!installing) return;
          installing.addEventListener('statechange', () => {
            if (installing.state === 'installed' && navigator.serviceWorker.controller) {
              setWaitingWorker(installing);
              setDismissed(false);
            }
          });
        });
      } catch {
        // Ignore registration errors in restricted preview/dev iframes
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && registrationRef) {
        registrationRef.update().catch(() => {});
      }
    };

    if (document.readyState === 'complete') {
      void registerSW();
    } else {
      window.addEventListener('load', registerSW, { once: true });
    }
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('load', registerSW);
    };
  }, []);

  // Dynamically sync browser theme-color, favicon, apple-touch-icon, and manifest link when school branding changes
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const resolvedColor = isDark
      ? '#0B0D19'
      : SAFE_HEX.test(themeColor || '')
        ? themeColor
        : '#1E1B4B';

    let metaTheme = document.querySelector('meta[name="theme-color"]');
    if (!metaTheme) {
      metaTheme = document.createElement('meta');
      metaTheme.setAttribute('name', 'theme-color');
      document.head.appendChild(metaTheme);
    }
    metaTheme.setAttribute('content', resolvedColor);

    const schoolId = activeSchool?.id && /^[a-zA-Z0-9_-]{1,64}$/.test(activeSchool.id)
      ? activeSchool.id
      : '';
    const customLogo = activeSchool?.logoUrl;
    const logoVersion = activeSchool?.logoVersion || '';
    const versionSuffix = logoVersion ? `&v=${encodeURIComponent(logoVersion)}` : '';
    const hasCustomUploadedLogo = Boolean(
      customLogo && customLogo !== '/logo/schoolpro-logo.svg' && isSafeLogoHref(customLogo)
    );

    if (schoolId && hasCustomUploadedLogo) {
      upsertLink(
        'link[rel="icon"]',
        'icon',
        `/api/pwa/icon?schoolId=${encodeURIComponent(schoolId)}&size=192&purpose=any${versionSuffix}`,
        { type: 'image/png', sizes: '192x192' }
      );
      upsertLink(
        'link[rel="apple-touch-icon"]',
        'apple-touch-icon',
        `/api/pwa/icon?schoolId=${encodeURIComponent(schoolId)}&size=180&purpose=any${versionSuffix}`,
        { sizes: '180x180' }
      );
    } else {
      upsertLink('link[rel="icon"]', 'icon', '/pwa-192x192.png', { type: 'image/png', sizes: '192x192' });
      upsertLink('link[rel="apple-touch-icon"]', 'apple-touch-icon', '/apple-touch-icon.png', { sizes: '180x180' });
    }

    if (schoolId) {
      upsertLink(
        'link[rel="manifest"]',
        'manifest',
        `/api/manifest?schoolId=${encodeURIComponent(schoolId)}${versionSuffix}`
      );
      const appleTitle = document.querySelector('meta[name="apple-mobile-web-app-title"]');
      if (appleTitle && activeSchool?.name) {
        appleTitle.setAttribute('content', activeSchool.name);
      }
      if (activeSchool?.name) {
        document.title = `${activeSchool.name} — SchoolPro`;
      }
    }
  }, [
    activeSchool?.id,
    activeSchool?.name,
    activeSchool?.logoUrl,
    activeSchool?.logoShape,
    activeSchool?.logoVersion,
    themeColor,
    isDark,
  ]);

  const applyUpdate = () => {
    if (!waitingWorker) return;
    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  };

  if (!waitingWorker || dismissed) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="no-print fixed bottom-20 md:bottom-5 right-3 sm:right-5 z-50 flex items-center gap-3 rounded-xl border border-indigo-200 dark:border-indigo-500/40 bg-white dark:bg-[#181627] px-3.5 py-2.5 shadow-xl text-xs sp-toast-enter max-w-[calc(100vw-1.5rem)]"
    >
      <div className="min-w-0">
        <p className="font-bold text-[#14182E] dark:text-[#F1F5F9]">Update available</p>
        <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">
          A newer version of SchoolPro is ready.
        </p>
      </div>
      <button
        type="button"
        onClick={applyUpdate}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#4F46E5] hover:bg-[#4338CA] text-white font-semibold shrink-0 cursor-pointer transition"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        <span>Refresh</span>
      </button>
      <button
        type="button"
        onClick={() => setDismissed(true)}
        aria-label="Dismiss update notification"
        className="p-1 text-[#64748B] hover:text-[#14182E] dark:hover:text-white cursor-pointer"
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
