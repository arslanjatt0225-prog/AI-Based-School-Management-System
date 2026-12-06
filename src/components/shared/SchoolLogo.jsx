'use client';

import { useState, useEffect } from 'react';
import { GraduationCap } from 'lucide-react';
import { cn } from '../../lib/utils';

const SIZE_CLASSES = {
  xs: { box: 'w-6 h-6', radius: 'rounded-md', pad: 'p-0.5', icon: 'w-3.5 h-3.5', text: 'text-[9px]' },
  sm: { box: 'w-8 h-8', radius: 'rounded-lg', pad: 'p-1', icon: 'w-4 h-4', text: 'text-[10px]' },
  md: { box: 'w-10 h-10', radius: 'rounded-xl', pad: 'p-1', icon: 'w-5 h-5', text: 'text-xs' },
  lg: { box: 'w-12 h-12', radius: 'rounded-xl', pad: 'p-1.5', icon: 'w-6 h-6', text: 'text-sm' },
  xl: { box: 'w-16 h-16', radius: 'rounded-2xl', pad: 'p-2', icon: 'w-7 h-7', text: 'text-base' },
  '2xl': { box: 'w-20 h-20', radius: 'rounded-2xl', pad: 'p-2', icon: 'w-9 h-9', text: 'text-lg' },
};

/**
 * Resolve whether a logo URL is a real custom uploaded logo (not empty and not the legacy SVG placeholder).
 */
export function hasCustomSchoolLogo(logoUrl) {
  const val = String(logoUrl || '').trim();
  return Boolean(val && val !== '/logo/schoolpro-logo.svg');
}

export function getSchoolInitials(name) {
  const words = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'S';
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0] || ''}${words[1][0] || ''}`.toUpperCase();
}

/**
 * Unified dynamic SchoolLogo component used across Sidebar, Header, Dashboards,
 * Main Admin views, Student/Teacher Profiles, Printable Reports, Certificates,
 * Fee Challans, and PWA-installed Login screens.
 *
 * Strictly supports the two school-configured shapes:
 * - "square": rounded-square container, object-contain preserving logo proportions
 * - "circle": circular container, centered object-cover crop
 */
export function SchoolLogo({
  school,
  logoUrl: explicitLogoUrl,
  logoShape: explicitLogoShape,
  schoolName: explicitName,
  size = 'md',
  className = '',
  imgClassName = '',
  style,
  showDefaultSvg = false,
  fallbackVariant = 'icon', // 'icon' | 'initials' | 'svg'
  surfaceClassName = 'bg-white',
}) {
  const resolvedUrl = String(explicitLogoUrl !== undefined ? explicitLogoUrl : school?.logoUrl || '').trim();
  const resolvedShape =
    String(explicitLogoShape !== undefined ? explicitLogoShape : school?.logoShape || 'square')
      .trim()
      .toLowerCase() === 'circle'
      ? 'circle'
      : 'square';
  const resolvedName = explicitName || school?.name || 'School';

  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [resolvedUrl]);

  const preset = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const isCircle = resolvedShape === 'circle';
  const shapeClass = isCircle ? 'rounded-full' : preset.radius;

  const isCustom = hasCustomSchoolLogo(resolvedUrl);
  const srcToRender = isCustom
    ? resolvedUrl
    : showDefaultSvg || fallbackVariant === 'svg'
      ? '/logo/schoolpro-logo.svg'
      : '';

  return (
    <div
      style={style}
      className={cn(
        'inline-flex items-center justify-center shrink-0 overflow-hidden select-none',
        preset.box,
        shapeClass,
        surfaceClassName,
        isCustom && isCircle ? 'p-0' : preset.pad,
        className
      )}
      data-logo-shape={resolvedShape}
    >
      {srcToRender && !imgError ? (
        <img
          src={srcToRender}
          alt={resolvedName}
          onError={() => setImgError(true)}
          className={cn(
            'w-full h-full',
            isCustom && isCircle ? 'object-cover object-center rounded-full' : 'object-contain',
            imgClassName
          )}
        />
      ) : fallbackVariant === 'initials' && resolvedName ? (
        <span
          className={cn('font-extrabold tracking-tight text-indigo-700', preset.text)}
          aria-label={resolvedName}
        >
          {getSchoolInitials(resolvedName)}
        </span>
      ) : (
        <GraduationCap
          className={cn('text-indigo-600 shrink-0', preset.icon)}
          style={{ color: school?.primaryColor || 'var(--school-primary, #4F46E5)' }}
          aria-hidden="true"
        />
      )}
    </div>
  );
}

export default SchoolLogo;
