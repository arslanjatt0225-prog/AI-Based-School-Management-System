import { NextResponse } from 'next/server';
import {
  getMongoPlatformSettings,
  saveMongoPlatformSettings,
  appendMongoAuditLog,
} from '@/lib/mongodb/repo';
import { requireSuperAdmin } from '@/lib/server/auth';
import {
  MAX_LOGO_BYTES,
  validateLogoBuffer,
  validateLogoInput,
  normalizeLogoShape,
  isValidLogoShape,
  buildLogoVersion,
} from '@/lib/server/logoValidator';
import {
  DEFAULT_MAIN_ADMIN_BRANDING,
  normalizeMainAdminBranding,
  getMainAdminBrandingVersion,
  isValidSchoolAbbreviation,
} from '@/lib/schoolBranding';

export const dynamic = 'force-dynamic';

const SAFE_HEX = /^#[0-9a-fA-F]{6}$/;

function buildMainAdminPwaLinks(branding) {
  const ver = branding.brandingVersion || getMainAdminBrandingVersion(branding);
  const logoVer = branding.logoVersion || ver;
  return {
    manifest: `/api/pwa/manifest/main-admin?v=${encodeURIComponent(ver)}`,
    icon192: `/api/pwa/icon?portal=main-admin&size=192&purpose=any&v=${encodeURIComponent(logoVer)}`,
    icon512: `/api/pwa/icon?portal=main-admin&size=512&purpose=any&v=${encodeURIComponent(logoVer)}`,
    maskable512: `/api/pwa/icon?portal=main-admin&size=512&purpose=maskable&v=${encodeURIComponent(logoVer)}`,
  };
}

/**
 * GET /api/super-admin/branding
 * Main Admin ONLY — retrieves independent Main Admin mobile app branding.
 */
export async function GET(request) {
  try {
    const { errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const settings = await getMongoPlatformSettings();
    const branding = normalizeMainAdminBranding(settings?.mainAdminBranding);

    return NextResponse.json({
      success: true,
      branding,
      pwaIcons: buildMainAdminPwaLinks(branding),
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to load Main Admin branding.' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/super-admin/branding
 * Main Admin ONLY — uploads/replaces Main Admin mobile app logo (strictly <= 50 KB)
 * and optionally updates appName, appShortName, logoShape, themeColor.
 * Accepts multipart/form-data or JSON.
 */
export async function POST(request) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const settings = await getMongoPlatformSettings();
    const current = normalizeMainAdminBranding(settings?.mainAdminBranding);

    const contentType = String(request.headers.get('content-type') || '').toLowerCase();
    let validation = null;
    let nextAppName = current.appName;
    let nextShortName = current.appShortName;
    let nextShape = current.logoShape;
    let nextThemeColor = current.themeColor;

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const file = formData.get('file') || formData.get('logo');
      const nameField = formData.get('appName');
      const shortField = formData.get('appShortName');
      const shapeField = formData.get('logoShape');
      const themeField = formData.get('themeColor');

      if (nameField !== null && String(nameField).trim()) {
        nextAppName = String(nameField).replace(/\s+/g, ' ').trim().slice(0, 80);
      }
      if (shortField !== null) {
        if (!isValidSchoolAbbreviation(shortField)) {
          return NextResponse.json(
            { success: false, error: 'Main Admin short name must be 1–12 safe characters.' },
            { status: 400 }
          );
        }
        nextShortName = String(shortField).trim().slice(0, 12) || DEFAULT_MAIN_ADMIN_BRANDING.appShortName;
      }
      if (shapeField !== null && shapeField !== '') {
        if (!isValidLogoShape(shapeField)) {
          return NextResponse.json(
            { success: false, error: 'Invalid logo shape. Choose either "square" or "circle".' },
            { status: 400 }
          );
        }
        nextShape = normalizeLogoShape(shapeField);
      }
      if (themeField !== null && SAFE_HEX.test(String(themeField).trim())) {
        nextThemeColor = String(themeField).trim();
      }

      if (!file || typeof file.arrayBuffer !== 'function') {
        return NextResponse.json(
          { success: false, error: 'Please select a PNG, JPG, JPEG, or WebP logo file (max 50 KB).' },
          { status: 400 }
        );
      }
      if (typeof file.size === 'number' && file.size > MAX_LOGO_BYTES) {
        const sizeKb = Math.round((file.size / 1024) * 10) / 10;
        return NextResponse.json(
          {
            success: false,
            code: 'LOGO_TOO_LARGE',
            sizeBytes: file.size,
            sizeKb,
            maxBytes: MAX_LOGO_BYTES,
            error: `Logo file size (${sizeKb} KB) exceeds the maximum allowed limit of 50 KB.`,
          },
          { status: 400 }
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      validation = await validateLogoBuffer(buffer, file.type || '', ctx.userName || ctx.email);
    } else {
      const body = (await request.json().catch(() => null)) || {};
      if (body.appName !== undefined && String(body.appName).trim()) {
        nextAppName = String(body.appName).replace(/\s+/g, ' ').trim().slice(0, 80);
      }
      if (body.appShortName !== undefined) {
        if (!isValidSchoolAbbreviation(body.appShortName)) {
          return NextResponse.json(
            { success: false, error: 'Main Admin short name must be 1–12 safe characters.' },
            { status: 400 }
          );
        }
        nextShortName = String(body.appShortName).trim().slice(0, 12) || DEFAULT_MAIN_ADMIN_BRANDING.appShortName;
      }
      if (body.logoShape !== undefined) {
        if (!isValidLogoShape(body.logoShape)) {
          return NextResponse.json(
            { success: false, error: 'Invalid logo shape. Choose either "square" or "circle".' },
            { status: 400 }
          );
        }
        nextShape = normalizeLogoShape(body.logoShape);
      }
      if (body.themeColor !== undefined && SAFE_HEX.test(String(body.themeColor).trim())) {
        nextThemeColor = String(body.themeColor).trim();
      }

      const rawLogo = body.logoDataUrl ?? body.logoUrl;
      if (!rawLogo) {
        return NextResponse.json(
          { success: false, error: 'Logo image data is required.' },
          { status: 400 }
        );
      }
      validation = await validateLogoInput(rawLogo, ctx.userName || ctx.email);
    }

    if (!validation || !validation.valid) {
      return NextResponse.json(
        {
          success: false,
          code: validation?.code || 'INVALID_LOGO',
          sizeBytes: validation?.sizeBytes,
          sizeKb: validation?.sizeKb,
          maxBytes: MAX_LOGO_BYTES,
          error: validation?.error || 'Invalid logo file.',
        },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const nextBranding = normalizeMainAdminBranding({
      ...current,
      appName: nextAppName,
      appShortName: nextShortName,
      logoUrl: validation.dataUrl,
      logoShape: nextShape,
      logoMeta: validation.logoMeta,
      logoVersion: validation.logoVersion,
      themeColor: nextThemeColor,
      backgroundColor: '#FFFFFF',
      updatedAt: now,
      updatedBy: ctx.userName || ctx.email,
      brandingVersion: '',
    });
    nextBranding.brandingVersion = getMainAdminBrandingVersion(nextBranding);

    await saveMongoPlatformSettings({ mainAdminBranding: nextBranding }, ctx.userName || ctx.email);

    await appendMongoAuditLog({
      schoolId: 'platform',
      schoolName: 'Main Admin Portal',
      actorId: ctx.userId,
      actorName: ctx.userName || ctx.email,
      actorRole: 'super-admin',
      action: `Updated Main Admin mobile app branding ("${nextBranding.appShortName}", ${validation.logoMeta?.sizeKb || 0} KB logo, ${nextShape})`,
      module: 'Branding',
      targetType: 'platform_branding',
      targetId: 'main-admin',
      ipAddress: ctx.ip,
    });

    return NextResponse.json({
      success: true,
      branding: nextBranding,
      pwaIcons: buildMainAdminPwaLinks(nextBranding),
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to save Main Admin branding.' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/super-admin/branding
 * Main Admin ONLY — updates Main Admin appName, appShortName, logoShape, or themeColor
 * without re-uploading the logo.
 */
export async function PATCH(request) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const body = (await request.json().catch(() => null)) || {};
    const settings = await getMongoPlatformSettings();
    const current = normalizeMainAdminBranding(settings?.mainAdminBranding);

    let nextAppName = current.appName;
    let nextShortName = current.appShortName;
    let nextShape = current.logoShape;
    let nextThemeColor = current.themeColor;
    let nextLogoVersion = current.logoVersion;

    if (body.appName !== undefined) {
      const cleaned = String(body.appName).replace(/\s+/g, ' ').trim().slice(0, 80);
      nextAppName = cleaned || DEFAULT_MAIN_ADMIN_BRANDING.appName;
    }
    if (body.appShortName !== undefined) {
      if (!isValidSchoolAbbreviation(body.appShortName)) {
        return NextResponse.json(
          { success: false, error: 'Main Admin short name must be 1–12 safe characters.' },
          { status: 400 }
        );
      }
      nextShortName = String(body.appShortName).trim().slice(0, 12) || DEFAULT_MAIN_ADMIN_BRANDING.appShortName;
    }
    if (body.logoShape !== undefined) {
      if (!isValidLogoShape(body.logoShape)) {
        return NextResponse.json(
          { success: false, error: 'Invalid logo shape. Choose either "square" or "circle".' },
          { status: 400 }
        );
      }
      nextShape = normalizeLogoShape(body.logoShape);
      nextLogoVersion = buildLogoVersion(current.logoMeta?.sha256 || nextShape);
    }
    if (body.themeColor !== undefined) {
      if (!SAFE_HEX.test(String(body.themeColor).trim())) {
        return NextResponse.json(
          { success: false, error: 'Theme color must be a valid 6-digit hex color (e.g. #1E1B4B).' },
          { status: 400 }
        );
      }
      nextThemeColor = String(body.themeColor).trim();
    }

    const now = new Date().toISOString();
    const nextBranding = normalizeMainAdminBranding({
      ...current,
      appName: nextAppName,
      appShortName: nextShortName,
      logoShape: nextShape,
      logoVersion: nextLogoVersion,
      themeColor: nextThemeColor,
      updatedAt: now,
      updatedBy: ctx.userName || ctx.email,
      brandingVersion: '',
    });
    nextBranding.brandingVersion = getMainAdminBrandingVersion(nextBranding);

    await saveMongoPlatformSettings({ mainAdminBranding: nextBranding }, ctx.userName || ctx.email);

    await appendMongoAuditLog({
      schoolId: 'platform',
      schoolName: 'Main Admin Portal',
      actorId: ctx.userId,
      actorName: ctx.userName || ctx.email,
      actorRole: 'super-admin',
      action: `Updated Main Admin app settings (name="${nextBranding.appName}", short="${nextBranding.appShortName}", shape="${nextShape}")`,
      module: 'Branding',
      targetType: 'platform_branding',
      targetId: 'main-admin',
      ipAddress: ctx.ip,
    });

    return NextResponse.json({
      success: true,
      branding: nextBranding,
      pwaIcons: buildMainAdminPwaLinks(nextBranding),
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to update Main Admin branding.' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/super-admin/branding
 * Main Admin ONLY — removes Main Admin logo, or if `?reset=true` restores default Main Admin branding.
 */
export async function DELETE(request) {
  try {
    const { ctx, errorResponse } = requireSuperAdmin(request);
    if (errorResponse) return errorResponse;

    const { searchParams } = new URL(request.url);
    const fullReset = searchParams.get('reset') === 'true';

    const settings = await getMongoPlatformSettings();
    const current = normalizeMainAdminBranding(settings?.mainAdminBranding);
    const now = new Date().toISOString();
    const nextLogoVersion = buildLogoVersion(fullReset ? 'ma-reset' : 'ma-removed');

    const nextBranding = fullReset
      ? normalizeMainAdminBranding({
          ...DEFAULT_MAIN_ADMIN_BRANDING,
          logoVersion: nextLogoVersion,
          updatedAt: now,
          updatedBy: ctx.userName || ctx.email,
        })
      : normalizeMainAdminBranding({
          ...current,
          logoUrl: '',
          logoMeta: null,
          logoVersion: nextLogoVersion,
          updatedAt: now,
          updatedBy: ctx.userName || ctx.email,
          brandingVersion: '',
        });
    nextBranding.brandingVersion = getMainAdminBrandingVersion(nextBranding);

    await saveMongoPlatformSettings({ mainAdminBranding: nextBranding }, ctx.userName || ctx.email);

    await appendMongoAuditLog({
      schoolId: 'platform',
      schoolName: 'Main Admin Portal',
      actorId: ctx.userId,
      actorName: ctx.userName || ctx.email,
      actorRole: 'super-admin',
      action: fullReset
        ? 'Restored default Main Admin mobile app branding'
        : 'Removed custom Main Admin mobile app logo',
      module: 'Branding',
      targetType: 'platform_branding',
      targetId: 'main-admin',
      ipAddress: ctx.ip,
    });

    return NextResponse.json({
      success: true,
      reset: fullReset,
      branding: nextBranding,
      pwaIcons: buildMainAdminPwaLinks(nextBranding),
    });
  } catch (err) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Failed to reset Main Admin branding.' },
      { status: 500 }
    );
  }
}
