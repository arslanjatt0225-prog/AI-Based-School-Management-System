'use client';

import { useEffect, useState } from 'react';
import { RefreshCw, X } from 'lucide-react';
import {
  normalizeSchoolAbbreviation,
  normalizeMainAdminBranding,
  getMainAdminBrandingVersion,
  getMainAdminPwaIconVersion,
  getMainAdminPwaManifestUrl,
  getMainAdminPwaIconUrl,
  getSchoolBrandingVersion,
  getSchoolPwaIconVersion,
  getSchoolPwaManifestUrl,
  getSchoolPwaIconUrl,
  getEffectiveSchoolMobileLogo,
} from '../../lib/schoolBranding';
import { saveSplashBranding } from '../../lib/splashCache';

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

function replaceLink(selector, rel, href, extra = {}) {
  const existing = Array.from(document.querySelectorAll(selector));
  existing.forEach((node) => node.remove());
  const link = document.createElement('link');
  link.rel = rel;
  link.href = href;
  Object.entries(extra).forEach(([k, v]) => {
    if (v) link.setAttribute(k, v);
  });
  document.head.appendChild(link);
}

function upsertMeta(name, content) {
  let meta = document.querySelector(`meta[name="${name}"]`);
  if (!meta) {
    meta = document.createElement('meta');
    meta.setAttribute('name', name);
    document.head.appendChild(meta);
  }
  meta.setAttribute('content', content);
}

function notifySwClearBrandingCache(payload) {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    if (navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: 'CLEAR_BRANDING_CACHE',
        ...payload,
      });
    }
    navigator.serviceWorker.getRegistration?.().then((reg) => {
      if (reg) reg.update().catch(() => {});
    }).catch(() => {});
  } catch {
    // ignore
  }
}

export function PWAManager({
  activeSchool,
  currentRole = 'school-admin',
  mainAdminBranding = null,
  themeColor,
  isDark,
}) {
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

  // Dynamically sync browser theme-color, favicon, apple-touch-icon, short name, and portal-specific manifest
  useEffect(() => {
    if (typeof document === 'undefined') return;

    // 1. Independent Main Admin Mobile App Branding (never mixed with any school!)
    if (currentRole === 'super-admin') {
      const ma = normalizeMainAdminBranding(mainAdminBranding);
      const maVersion = getMainAdminBrandingVersion(ma);
      const hasMaLogo = Boolean(ma.logoUrl && isSafeLogoHref(ma.logoUrl));
      const resolvedColor = isDark
        ? '#0B0D19'
        : SAFE_HEX.test(ma.themeColor || '')
          ? ma.themeColor
          : '#1E1B4B';

      upsertMeta('theme-color', resolvedColor);

      if (hasMaLogo) {
        const iconVer = getMainAdminPwaIconVersion(ma) || ma.logoVersion || maVersion;
        replaceLink(
          'link[rel="icon"]',
          'icon',
          getMainAdminPwaIconUrl({ size: 192, purpose: 'any', version: iconVer }),
          { type: 'image/png', sizes: '192x192' }
        );
        replaceLink(
          'link[rel="shortcut icon"]',
          'shortcut icon',
          getMainAdminPwaIconUrl({ size: 192, purpose: 'any', version: iconVer }),
          { type: 'image/png' }
        );
        replaceLink(
          'link[rel="apple-touch-icon"]',
          'apple-touch-icon',
          getMainAdminPwaIconUrl({ size: 180, purpose: 'any', version: iconVer }),
          { sizes: '180x180' }
        );
      } else {
        replaceLink('link[rel="icon"]', 'icon', '/pwa-192x192.png', {
          type: 'image/png',
          sizes: '192x192',
        });
        replaceLink('link[rel="apple-touch-icon"]', 'apple-touch-icon', '/apple-touch-icon.png', {
          sizes: '180x180',
        });
      }

      replaceLink(
        'link[rel="manifest"]',
        'manifest',
        getMainAdminPwaManifestUrl(maVersion),
        { crossorigin: 'use-credentials' }
      );
      upsertMeta('apple-mobile-web-app-title', ma.appShortName);
      upsertMeta('application-name', ma.appShortName);
      document.title = `${ma.appName}`;
      saveSplashBranding(
        {
          portal: 'main-admin',
          name: ma.appName,
          appShortName: ma.appShortName,
          logoUrl: ma.logoUrl,
          logoShape: ma.logoShape,
          brandingVersion: maVersion,
          primaryColor: ma.themeColor || '#1E1B4B',
          secondaryColor: ma.themeColor || '#1E1B4B',
          accentColor: '#4F46E5',
        },
        { setAsActive: true }
      );
      notifySwClearBrandingCache({ portal: 'main-admin', brandingVersion: maVersion });
      return;
    }

    // 2. Tenant-Isolated School Mobile App Branding
    const resolvedColor = isDark
      ? '#0B0D19'
      : SAFE_HEX.test(themeColor || '')
        ? themeColor
        : '#1E1B4B';

    upsertMeta('theme-color', resolvedColor);

    const schoolId =
      activeSchool?.id && /^[a-zA-Z0-9_-]{1,64}$/.test(activeSchool.id)
        ? activeSchool.id
        : '';

    if (schoolId) {
      const effective = getEffectiveSchoolMobileLogo(activeSchool);
      const brandingVersion = getSchoolBrandingVersion(activeSchool);
      const iconVer = getSchoolPwaIconVersion(activeSchool) || effective.version || brandingVersion;
      const shortName = normalizeSchoolAbbreviation(
        activeSchool?.appShortName,
        activeSchool?.name
      );
      const hasCustomLogo = Boolean(effective.url && isSafeLogoHref(effective.url));

      if (hasCustomLogo) {
        replaceLink(
          'link[rel="icon"]',
          'icon',
          getSchoolPwaIconUrl(schoolId, { size: 192, purpose: 'any', version: iconVer }),
          { type: 'image/png', sizes: '192x192' }
        );
        replaceLink(
          'link[rel="shortcut icon"]',
          'shortcut icon',
          getSchoolPwaIconUrl(schoolId, { size: 192, purpose: 'any', version: iconVer }),
          { type: 'image/png' }
        );
        replaceLink(
          'link[rel="apple-touch-icon"]',
          'apple-touch-icon',
          getSchoolPwaIconUrl(schoolId, { size: 180, purpose: 'any', version: iconVer }),
          { sizes: '180x180' }
        );
      } else {
        replaceLink('link[rel="icon"]', 'icon', '/pwa-192x192.png', {
          type: 'image/png',
          sizes: '192x192',
        });
        replaceLink('link[rel="apple-touch-icon"]', 'apple-touch-icon', '/apple-touch-icon.png', {
          sizes: '180x180',
        });
      }

      replaceLink(
        'link[rel="manifest"]',
        'manifest',
        getSchoolPwaManifestUrl(schoolId, brandingVersion || iconVer),
        { crossorigin: 'use-credentials' }
      );
      upsertMeta('apple-mobile-web-app-title', shortName);
      upsertMeta('application-name', shortName);
      if (activeSchool?.name) {
        document.title = `${activeSchool.name} (${shortName})`;
      }
      saveSplashBranding(
        {
          portal: 'school',
          id: schoolId,
          name: activeSchool?.name || 'SchoolPro',
          appShortName: shortName,
          campusName: activeSchool?.campusName || '',
          logoUrl: activeSchool?.logoUrl || '',
          logoShape: activeSchool?.logoShape || 'square',
          mobileAppLogoUrl: effective.url || '',
          mobileAppLogoShape: effective.shape,
          brandingVersion,
          primaryColor: activeSchool?.primaryColor || '#4F46E5',
          secondaryColor: activeSchool?.secondaryColor || '#141A3B',
          accentColor: activeSchool?.accentColor || '#6366F1',
        },
        { setAsActive: true }
      );
      notifySwClearBrandingCache({ portal: 'school', schoolId, brandingVersion });
    } else {
      replaceLink('link[rel="manifest"]', 'manifest', '/api/manifest', {
        crossorigin: 'use-credentials',
      });
      upsertMeta('apple-mobile-web-app-title', 'SchoolPro');
      upsertMeta('application-name', 'SchoolPro');
    }
  }, [
    currentRole,
    mainAdminBranding,
    activeSchool,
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
