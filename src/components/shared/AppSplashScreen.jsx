'use client';

import { useEffect, useState } from 'react';
import { GraduationCap } from 'lucide-react';
import {
  getSplashScopeFromUrl,
  readSplashBranding,
  saveSplashBranding,
} from '../../lib/splashCache';
import { getEffectiveSchoolMobileLogo, normalizeSchoolAbbreviation } from '../../lib/schoolBranding';

const SAFE_HEX = /^#[0-9a-fA-F]{6}$/;

function buildBrandingFromSchool(school) {
  if (!school || !school.id) return null;
  const effective = getEffectiveSchoolMobileLogo(school);
  return {
    portal: 'school',
    id: school.id,
    name: school.name || 'School Portal',
    appShortName: normalizeSchoolAbbreviation(school.appShortName, school.name),
    campusName: school.campusName || '',
    logoUrl: effective.url || '',
    logoShape: effective.shape,
    primaryColor: SAFE_HEX.test(school.primaryColor || '') ? school.primaryColor : '#4F46E5',
    secondaryColor: SAFE_HEX.test(school.secondaryColor || '') ? school.secondaryColor : '#141A3B',
    accentColor: SAFE_HEX.test(school.accentColor || '') ? school.accentColor : '#6366F1',
  };
}

/**
 * Unified dynamic in-app Splash / Loading Screen.
 *
 * Uses the EXACT SAME single source of truth as the installed PWA icon & manifest:
 *   - School portal: `mobileAppLogoUrl` (fallback -> main `logoUrl` -> neutral emblem)
 *   - Main Admin portal: `platform_settings.mainAdminBranding.logoUrl`
 *   - Unauthenticated plain `/`: strictly neutral SchoolPro splash (zero school leakage)
 */
export function AppSplashScreen({
  school = null,
  mainAdminBranding = null,
  statusText = 'Loading portal...',
  overlay = false,
}) {
  const [cached, setCached] = useState(null);
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    const initial = readSplashBranding();
    if (initial) {
      setCached(initial);
    }

    // If launched with explicit ?schoolId= or ?portal=main-admin, refresh live from API
    // so an updated mobile logo appears immediately even on first launch after a change.
    const scope = getSplashScopeFromUrl();
    if (scope.type === 'none') return undefined;

    const endpoint =
      scope.type === 'main-admin'
        ? '/api/public/school-branding?portal=main-admin'
        : `/api/public/school-branding?schoolId=${encodeURIComponent(scope.schoolId)}`;

    let cancelled = false;
    fetch(endpoint, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!cancelled && json?.success && json.branding) {
          saveSplashBranding(json.branding, { setAsActive: false });
          setCached(readSplashBranding() || json.branding);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  const resolved = school
    ? buildBrandingFromSchool(school)
    : mainAdminBranding
      ? {
          portal: 'main-admin',
          id: 'main-admin',
          name: mainAdminBranding.appName || 'SchoolPro Main Admin',
          appShortName: mainAdminBranding.appShortName || 'Admin',
          campusName: 'SaaS Governance Console',
          logoUrl: mainAdminBranding.logoUrl || '',
          logoShape: mainAdminBranding.logoShape === 'circle' ? 'circle' : 'square',
          primaryColor: SAFE_HEX.test(mainAdminBranding.themeColor || '')
            ? mainAdminBranding.themeColor
            : '#1E1B4B',
          secondaryColor: SAFE_HEX.test(mainAdminBranding.themeColor || '')
            ? mainAdminBranding.themeColor
            : '#1E1B4B',
          accentColor: '#4F46E5',
        }
      : cached;

  const primary = resolved?.primaryColor || '#4F46E5';
  const secondary = resolved?.secondaryColor || '#1E1B4B';
  const accent = resolved?.accentColor || '#6366F1';
  const logoUrl = resolved?.logoUrl || '';
  const isCircle = resolved?.logoShape === 'circle';
  const displayName = resolved?.name || 'SchoolPro';
  const shortBadge = resolved?.appShortName || '';
  const subtitle =
    resolved?.portal === 'main-admin'
      ? 'Main Admin Portal'
      : resolved?.campusName
        ? resolved.campusName
        : resolved?.id && resolved.id !== 'main-admin'
          ? 'Official School Portal'
          : 'School Management Platform';

  useEffect(() => {
    setImgError(false);
  }, [logoUrl]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`${
        overlay ? 'fixed inset-0 z-[100]' : 'min-h-dvh'
      } flex flex-col items-center justify-center bg-white dark:bg-[#0B0D19] text-[#14182E] dark:text-[#F1F5F9] px-6 relative overflow-hidden transition-opacity duration-300`}
    >
      {/* Subtle branded ambient accents matching the school's theme */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-1/2 -translate-x-1/2 w-[28rem] h-[28rem] rounded-full opacity-[0.12] dark:opacity-[0.18] blur-3xl"
        style={{ backgroundColor: primary }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 left-1/2 -translate-x-1/2 w-[24rem] h-[24rem] rounded-full opacity-[0.10] dark:opacity-[0.15] blur-3xl"
        style={{ backgroundColor: accent }}
      />

      {/* Top accent bar */}
      <div
        aria-hidden="true"
        className="absolute top-0 inset-x-0 h-1"
        style={{ background: `linear-gradient(90deg, ${secondary} 0%, ${primary} 55%, ${accent} 100%)` }}
      />

      <div className="relative z-10 flex flex-col items-center text-center max-w-xs w-full gap-4">
        {/* Framed School Mobile App Logo (matches PWA 512x512 icon & Android splash) */}
        <div
          className={`w-24 h-24 sm:w-28 sm:h-28 bg-white shadow-xl border border-black/5 flex items-center justify-center overflow-hidden ${
            isCircle ? 'rounded-full p-0' : 'rounded-3xl p-2.5'
          }`}
          style={{
            boxShadow: `0 18px 40px -12px ${primary}38, 0 0 0 3px ${primary}1F`,
          }}
        >
          {logoUrl && !imgError ? (
            <img
              src={logoUrl}
              alt={displayName}
              onError={() => setImgError(true)}
              className={`w-full h-full ${
                isCircle ? 'object-cover object-center rounded-full' : 'object-contain'
              }`}
            />
          ) : (
            <div
              className="w-full h-full rounded-2xl flex items-center justify-center text-white"
              style={{
                background: `linear-gradient(135deg, ${secondary} 0%, ${primary} 100%)`,
              }}
            >
              <GraduationCap className="w-11 h-11" />
            </div>
          )}
        </div>

        <div className="space-y-1">
          <div className="flex items-center justify-center gap-2 flex-wrap">
            <h1 className="text-lg sm:text-xl font-extrabold tracking-tight text-[#0F172A] dark:text-[#F8FAFC] leading-tight">
              {displayName}
            </h1>
          </div>
          <div className="flex items-center justify-center gap-1.5 text-xs text-[#64748B] dark:text-[#94A3B8]">
            {shortBadge && (
              <span
                className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded-md text-white"
                style={{ backgroundColor: secondary }}
              >
                {shortBadge}
              </span>
            )}
            <span className="truncate">{subtitle}</span>
          </div>
        </div>

        {/* Sleek indeterminate loading bar + status */}
        <div className="w-40 space-y-2 pt-2">
          <div className="h-1 w-full rounded-full bg-slate-200/80 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full w-1/2 rounded-full animate-pulse"
              style={{
                background: `linear-gradient(90deg, ${primary} 0%, ${accent} 100%)`,
              }}
            />
          </div>
          <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8]">
            {statusText}
          </p>
        </div>
      </div>
    </div>
  );
}

export default AppSplashScreen;
