import { cookies, headers } from 'next/headers';
import '../index.css';
import { verifySessionCookieValue } from '@/lib/server/auth';
import { getMongoSchoolById, getMongoPlatformSettings } from '@/lib/mongodb/repo';
import { decodeStoredLogoDataUrl } from '@/lib/server/logoValidator';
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
} from '@/lib/schoolBranding';

const SAFE_SCHOOL_ID = /^[a-zA-Z0-9_-]{1,64}$/;
const SAFE_HEX = /^#[0-9a-fA-F]{6}$/;

const DEFAULT_META = {
  title: 'SchoolPro - AI School Management & Examination SaaS',
  description:
    'Multi-tenant AI-powered school management and examination SaaS platform with curriculum mapping, textbook ingestion, question bank, blueprint assembly, item analysis, attendance, and fee management.',
  shortName: 'SchoolPro',
  themeColor: '#1E1B4B',
  manifestHref: '/api/manifest',
  icon192: '/pwa-192x192.png',
  icon512: '/pwa-512x512.png',
  appleIcon: '/apple-touch-icon.png',
  hasCustomIcon: false,
};

async function resolveSsrPwaBranding() {
  try {
    const hdrs = await headers();
    const portalHeader = String(hdrs.get('x-schoolpro-portal') || '').trim().toLowerCase();
    const schoolIdHeader = String(hdrs.get('x-schoolpro-school-id') || '').trim();

    let mode = 'default'; // 'default' | 'main-admin' | 'school'
    let targetSchoolId = '';

    if (portalHeader === 'main-admin') {
      mode = 'main-admin';
    } else if (schoolIdHeader && SAFE_SCHOOL_ID.test(schoolIdHeader)) {
      mode = 'school';
      targetSchoolId = schoolIdHeader;
    } else {
      const cookieStore = await cookies();
      const rawSession = cookieStore.get('sp_session')?.value || '';
      const session = verifySessionCookieValue(rawSession);
      if (session?.authenticated) {
        if (session.role === 'super-admin') {
          mode = 'main-admin';
        } else if (session.schoolId && SAFE_SCHOOL_ID.test(session.schoolId)) {
          mode = 'school';
          targetSchoolId = session.schoolId;
        }
      }
    }

    if (mode === 'main-admin') {
      const settings = await getMongoPlatformSettings();
      const ma = normalizeMainAdminBranding(settings?.mainAdminBranding);
      const version = getMainAdminBrandingVersion(ma);
      const iconVer = getMainAdminPwaIconVersion(ma) || ma.logoVersion || version;
      const hasCustom = Boolean(ma.logoUrl && decodeStoredLogoDataUrl(ma.logoUrl));
      const themeColor = SAFE_HEX.test(ma.themeColor || '') ? ma.themeColor : '#1E1B4B';
      return {
        title: ma.appName,
        description: `${ma.appName} — SaaS governance and multi-school administration portal.`,
        shortName: ma.appShortName,
        themeColor,
        manifestHref: getMainAdminPwaManifestUrl(version),
        icon192: hasCustom
          ? getMainAdminPwaIconUrl({ size: 192, purpose: 'any', version: iconVer })
          : '/pwa-192x192.png',
        icon512: hasCustom
          ? getMainAdminPwaIconUrl({ size: 512, purpose: 'any', version: iconVer })
          : '/pwa-512x512.png',
        appleIcon: hasCustom
          ? getMainAdminPwaIconUrl({ size: 180, purpose: 'any', version: iconVer })
          : '/apple-touch-icon.png',
        hasCustomIcon: hasCustom,
      };
    }

    if (mode === 'school' && targetSchoolId) {
      const school = await getMongoSchoolById(targetSchoolId);
      if (school && school.status !== 'deleted' && school.approvalStatus !== 'rejected') {
        const shortName = normalizeSchoolAbbreviation(school.appShortName, school.name);
        const version = getSchoolBrandingVersion(school);
        const effective = getEffectiveSchoolMobileLogo(school);
        const hasCustom = Boolean(effective.url && decodeStoredLogoDataUrl(effective.url));
        const iconVer = getSchoolPwaIconVersion(school) || effective.version || version;
        const themeColor = SAFE_HEX.test(school.secondaryColor || '')
          ? school.secondaryColor
          : SAFE_HEX.test(school.primaryColor || '')
            ? school.primaryColor
            : '#1E1B4B';
        return {
          title: `${school.name} (${shortName})`,
          description: `${school.name} official school management portal.`,
          shortName,
          themeColor,
          manifestHref: getSchoolPwaManifestUrl(school.id, version),
          icon192: hasCustom
            ? getSchoolPwaIconUrl(school.id, { size: 192, purpose: 'any', version: iconVer })
            : '/pwa-192x192.png',
          icon512: hasCustom
            ? getSchoolPwaIconUrl(school.id, { size: 512, purpose: 'any', version: iconVer })
            : '/pwa-512x512.png',
          appleIcon: hasCustom
            ? getSchoolPwaIconUrl(school.id, { size: 180, purpose: 'any', version: iconVer })
            : '/apple-touch-icon.png',
          hasCustomIcon: hasCustom,
        };
      }
    }
  } catch {
    // Fallback safely to neutral platform branding
  }
  return DEFAULT_META;
}

export async function generateMetadata() {
  const b = await resolveSsrPwaBranding();
  return {
    title: b.title,
    description: b.description,
    openGraph: {
      title: b.title,
      description: b.description,
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
    },
    appleWebApp: {
      capable: true,
      statusBarStyle: 'black-translucent',
      title: b.shortName,
    },
    other: {
      'mobile-web-app-capable': 'yes',
      'application-name': b.shortName,
    },
  };
}

export async function generateViewport() {
  const b = await resolveSsrPwaBranding();
  return {
    width: 'device-width',
    initialScale: 1,
    viewportFit: 'cover',
    themeColor: b.themeColor,
  };
}

export default async function RootLayout({ children }) {
  const b = await resolveSsrPwaBranding();

  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Dynamic SSR PWA manifest with credentials so Android Chrome picks up the exact school/portal manifest on first byte */}
        <link rel="manifest" href={b.manifestHref} crossOrigin="use-credentials" />
        <link rel="icon" type="image/png" sizes="192x192" href={b.icon192} />
        <link rel="icon" type="image/png" sizes="512x512" href={b.icon512} />
        {!b.hasCustomIcon && <link rel="icon" type="image/svg+xml" href="/logo/schoolpro-logo.svg" />}
        <link rel="apple-touch-icon" sizes="180x180" href={b.appleIcon} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Playfair+Display:wght@600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
      </head>
      <body
        suppressHydrationWarning
        className="bg-[#F5F6FA] dark:bg-[#0F0E1A] text-[#1E1B2E] dark:text-[#F3F4F6] antialiased font-['Plus_Jakarta_Sans',sans-serif]"
      >
        {children}
      </body>
    </html>
  );
}
