import crypto from 'node:crypto';
import sharp from 'sharp';

export const MAX_LOGO_BYTES = 50 * 1024; // Strict 50 KB limit (51,200 bytes)
export const MAX_LOGO_KB = 50;

export const ALLOWED_LOGO_MIMES = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
]);

export const VALID_LOGO_SHAPES = new Set(['square', 'circle']);

export function normalizeLogoShape(raw) {
  return String(raw || '').trim().toLowerCase() === 'circle' ? 'circle' : 'square';
}

export function isValidLogoShape(raw) {
  return VALID_LOGO_SHAPES.has(String(raw || '').trim().toLowerCase());
}

/**
 * Inspect magic bytes of a binary Buffer to verify real PNG / JPEG / WebP content.
 * Prevents spoofed MIME headers or renamed non-image files (e.g. SVG/HTML/JS scripts).
 */
export function detectImageMimeFromMagicBytes(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return 'image/png';
  }

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return 'image/jpeg';
  }

  // WebP: RIFF....WEBP
  if (
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return 'image/webp';
  }

  return null;
}

export function buildLogoVersion(sha256) {
  const ts = Date.now().toString(36);
  const hashPart = String(sha256 || '').slice(0, 8) || crypto.randomBytes(4).toString('hex');
  return `${ts}-${hashPart}`;
}

/**
 * Validate a raw Buffer (from multipart upload or decoded base64 data URL).
 * Strictly enforces <= 50 KB (51,200 bytes) and genuine PNG/JPEG/WebP image headers.
 */
export async function validateLogoBuffer(buffer, declaredMime = '', updatedBy = '') {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    return { valid: false, error: 'Logo file is empty. Please upload a valid PNG, JPG, or WebP image.' };
  }

  const sizeBytes = buffer.length;
  const sizeKb = Math.round((sizeBytes / 1024) * 10) / 10;

  if (sizeBytes > MAX_LOGO_BYTES) {
    return {
      valid: false,
      code: 'LOGO_TOO_LARGE',
      sizeBytes,
      sizeKb,
      error: `Logo file size (${sizeKb} KB) exceeds the maximum allowed limit of 50 KB. Please compress or choose a smaller image.`,
    };
  }

  const normDeclared = String(declaredMime || '').trim().toLowerCase();
  if (normDeclared && !ALLOWED_LOGO_MIMES.has(normDeclared)) {
    return {
      valid: false,
      code: 'INVALID_LOGO_TYPE',
      error: 'Unsupported file format. Only PNG, JPG, JPEG, and WebP images are allowed.',
    };
  }

  const detectedMime = detectImageMimeFromMagicBytes(buffer);
  if (!detectedMime || !ALLOWED_LOGO_MIMES.has(detectedMime)) {
    return {
      valid: false,
      code: 'INVALID_LOGO_TYPE',
      error: 'Invalid image file. Only genuine PNG, JPG, JPEG, and WebP logos are allowed.',
    };
  }

  let width = null;
  let height = null;
  try {
    const meta = await sharp(buffer, { failOn: 'error' }).metadata();
    width = meta.width || null;
    height = meta.height || null;
    if (!width || !height || width > 4096 || height > 4096) {
      return {
        valid: false,
        code: 'INVALID_LOGO_DIMENSIONS',
        error: 'Logo image dimensions are invalid or exceed 4096x4096 pixels.',
      };
    }
  } catch {
    return {
      valid: false,
      code: 'CORRUPT_LOGO_IMAGE',
      error: 'Could not decode image file. The logo appears corrupted or unsupported.',
    };
  }

  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  const version = buildLogoVersion(sha256);
  const now = new Date().toISOString();
  const dataUrl = `data:${detectedMime};base64,${buffer.toString('base64')}`;

  return {
    valid: true,
    dataUrl,
    buffer,
    logoVersion: version,
    logoMeta: {
      mimeType: detectedMime,
      sizeBytes,
      sizeKb,
      width,
      height,
      sha256,
      version,
      updatedAt: now,
      updatedBy: String(updatedBy || ''),
    },
  };
}

/**
 * Validate a submitted logoUrl value (empty string clears logo, default placeholder clears custom logo,
 * or a data:image/(png|jpeg|jpg|webp);base64,... string strictly <= 50 KB decoded bytes).
 */
export async function validateLogoInput(rawValue, updatedBy = '') {
  const val = String(rawValue ?? '').trim();

  // Empty or built-in default logo resets custom logo cleanly
  if (!val || val === '/logo/schoolpro-logo.svg') {
    return {
      valid: true,
      cleared: true,
      dataUrl: '',
      logoMeta: null,
      logoVersion: buildLogoVersion('default'),
    };
  }

  const dataUrlMatch = val.match(/^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/i);
  if (!dataUrlMatch) {
    // Reject non-image data URLs (like SVG/HTML) or oversized/unverified formats
    if (val.startsWith('data:')) {
      return {
        valid: false,
        code: 'INVALID_LOGO_TYPE',
        error: 'Unsupported image format. Only PNG, JPG, JPEG, and WebP logos are allowed.',
      };
    }
    return {
      valid: false,
      code: 'INVALID_LOGO_FORMAT',
      error: 'Please upload a PNG, JPG, JPEG, or WebP logo file (maximum 50 KB).',
    };
  }

  const declaredMime = dataUrlMatch[1].toLowerCase();
  const base64Body = dataUrlMatch[2].replace(/\s+/g, '');

  // Quick upper-bound check before allocating full buffer
  if (base64Body.length > Math.ceil((MAX_LOGO_BYTES * 4) / 3) + 16) {
    const estKb = Math.round(((base64Body.length * 3) / 4 / 1024) * 10) / 10;
    return {
      valid: false,
      code: 'LOGO_TOO_LARGE',
      sizeKb: estKb,
      error: `Logo file size (~${estKb} KB) exceeds the maximum allowed limit of 50 KB.`,
    };
  }

  const buffer = Buffer.from(base64Body, 'base64');
  return validateLogoBuffer(buffer, declaredMime, updatedBy);
}

/**
 * Decode a stored school logo data URL back into a binary Buffer for icon generation.
 */
export function decodeStoredLogoDataUrl(logoUrl) {
  const val = String(logoUrl || '').trim();
  const match = val.match(/^data:image\/(?:png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/i);
  if (!match) return null;
  const buf = Buffer.from(match[1], 'base64');
  if (!buf.length) return null;
  return buf;
}

const SAFE_HEX = /^#[0-9a-fA-F]{6}$/;

/**
 * Generate a crisp square PNG icon for Android PWA / iOS apple-touch-icon using sharp.
 * - purpose === 'maskable': renders the logo inside the central 72% safe zone (14% padding per side)
 *   over a solid full-bleed background so Android never clips edges.
 * - purpose === 'any' && logoShape === 'circle': renders a centered object-fit:cover circular logo badge.
 * - purpose === 'any' && logoShape === 'square': renders a centered rounded-square logo with clean padding.
 */
export async function generatePwaIconPng(
  sourceBuffer,
  { size = 512, purpose = 'any', logoShape = 'square', backgroundColor = '#FFFFFF' } = {}
) {
  const safeSize = size === 180 ? 180 : size === 192 ? 192 : size === 384 ? 384 : 512;
  const isMaskable = purpose === 'maskable';
  const isCircle = logoShape === 'circle';
  const bg = SAFE_HEX.test(backgroundColor || '') ? backgroundColor : '#FFFFFF';

  if (isMaskable) {
    // 14% safe-zone margin on each side -> inner graphic is 72% of canvas
    const innerSize = Math.round(safeSize * 0.72);
    let innerImg = await sharp(sourceBuffer)
      .resize(innerSize, innerSize, {
        fit: isCircle ? 'cover' : 'contain',
        position: 'centre',
        background: { r: 255, g: 255, b: 255, alpha: 0 },
      })
      .png()
      .toBuffer();

    if (isCircle) {
      const circleMask = Buffer.from(
        `<svg width="${innerSize}" height="${innerSize}"><circle cx="${innerSize / 2}" cy="${innerSize / 2}" r="${innerSize / 2}" fill="#fff"/></svg>`
      );
      innerImg = await sharp(innerImg)
        .composite([{ input: circleMask, blend: 'dest-in' }])
        .png()
        .toBuffer();
    }

    return sharp({
      create: {
        width: safeSize,
        height: safeSize,
        channels: 4,
        background: bg,
      },
    })
      .composite([{ input: innerImg, gravity: 'centre' }])
      .png({ compressionLevel: 9 })
      .toBuffer();
  }

  // Standard "any" icon (192x192, 512x512, or 180x180 apple-touch-icon)
  if (isCircle) {
    const pad = safeSize === 180 ? 0 : Math.round(safeSize * 0.04);
    const diameter = safeSize - pad * 2;
    const cropped = await sharp(sourceBuffer)
      .resize(diameter, diameter, {
        fit: 'cover',
        position: 'centre',
      })
      .png()
      .toBuffer();

    const circleMask = Buffer.from(
      `<svg width="${diameter}" height="${diameter}"><circle cx="${diameter / 2}" cy="${diameter / 2}" r="${diameter / 2}" fill="#fff"/></svg>`
    );

    const maskedCircle = await sharp(cropped)
      .composite([{ input: circleMask, blend: 'dest-in' }])
      .png()
      .toBuffer();

    // iOS apple-touch-icon does not support transparency (black edges) -> place on white background
    const canvasBg = safeSize === 180 ? '#FFFFFF' : { r: 255, g: 255, b: 255, alpha: 0 };
    return sharp({
      create: {
        width: safeSize,
        height: safeSize,
        channels: 4,
        background: canvasBg,
      },
    })
      .composite([{ input: maskedCircle, gravity: 'centre' }])
      .png({ compressionLevel: 9 })
      .toBuffer();
  }

  // Square logo: crisp clean white card with subtle 8% padding preserving aspect ratio
  const innerSize = Math.round(safeSize * 0.84);
  const resized = await sharp(sourceBuffer)
    .resize(innerSize, innerSize, {
      fit: 'contain',
      position: 'centre',
      background: { r: 255, g: 255, b: 255, alpha: 0 },
    })
    .png()
    .toBuffer();

  return sharp({
    create: {
      width: safeSize,
      height: safeSize,
      channels: 4,
      background: '#FFFFFF',
    },
  })
    .composite([{ input: resized, gravity: 'centre' }])
    .png({ compressionLevel: 9 })
    .toBuffer();
}
