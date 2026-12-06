/**
 * Cloudinary cloud storage adapter for school logos, student/teacher photos,
 * textbook PDFs, and study materials.
 * Enforces school-scoped folder paths and strict MIME/size allow-lists.
 */
import { v2 as cloudinary } from 'cloudinary';
import { isCloudinaryConfigured } from './config';

const ALLOWED_IMAGE_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
]);

const ALLOWED_DOC_MIME = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

const ALLOWED_CATEGORIES = new Set([
  'logos',
  'students',
  'teachers',
  'materials',
  'textbooks',
  'documents',
]);

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_DOC_BYTES = 20 * 1024 * 1024; // 20 MB

let configured = false;

function ensureCloudinary() {
  if (!isCloudinaryConfigured()) {
    throw new Error(
      'Cloudinary is not configured yet. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in server environment variables.'
    );
  }
  if (!configured) {
    cloudinary.config({
      cloud_name: String(process.env.CLOUDINARY_CLOUD_NAME).trim(),
      api_key: String(process.env.CLOUDINARY_API_KEY).trim(),
      api_secret: String(process.env.CLOUDINARY_API_SECRET).trim(),
      secure: true,
    });
    configured = true;
  }
}

function sanitizeSegment(value, fallback = 'general') {
  const cleaned = String(value || '').replace(/[^a-zA-Z0-9_-]/g, '');
  return cleaned.slice(0, 64) || fallback;
}

export function buildSchoolFolder(schoolId, category = 'documents') {
  const safeSchool = sanitizeSegment(schoolId, 'shared');
  const safeCat = ALLOWED_CATEGORIES.has(category) ? category : 'documents';
  return `schoolpro/${safeSchool}/${safeCat}`;
}

export async function uploadSchoolAsset({ buffer, mimeType, schoolId, category = 'documents', publicIdPrefix = '' }) {
  ensureCloudinary();

  const isImage = ALLOWED_IMAGE_MIME.has(mimeType);
  const isDoc = ALLOWED_DOC_MIME.has(mimeType);
  if (!isImage && !isDoc) {
    throw new Error(`Unsupported file type: ${mimeType}`);
  }

  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    throw new Error('Empty file buffer');
  }

  const maxBytes = isImage ? MAX_IMAGE_BYTES : MAX_DOC_BYTES;
  if (buffer.length > maxBytes) {
    throw new Error(`File exceeds maximum allowed size of ${Math.round(maxBytes / (1024 * 1024))} MB.`);
  }

  const folder = buildSchoolFolder(schoolId, category);
  const safePrefix = publicIdPrefix ? `${sanitizeSegment(publicIdPrefix)}_` : '';
  const dataUri = `data:${mimeType};base64,${buffer.toString('base64')}`;

  const result = await cloudinary.uploader.upload(dataUri, {
    folder,
    resource_type: isImage ? 'image' : 'raw',
    public_id: `${safePrefix}${Date.now()}`,
    overwrite: false,
    unique_filename: true,
  });

  return {
    url: result.secure_url,
    publicId: result.public_id,
    bytes: result.bytes,
    format: result.format,
    resourceType: result.resource_type,
  };
}

export async function deleteSchoolAsset(publicId, schoolId, resourceType = 'image') {
  ensureCloudinary();
  const safeSchool = sanitizeSegment(schoolId, '');
  const expectedPrefix = `schoolpro/${safeSchool}/`;

  if (!publicId || !safeSchool || !String(publicId).startsWith(expectedPrefix)) {
    throw new Error('Forbidden: asset does not belong to this school tenant.');
  }

  return cloudinary.uploader.destroy(String(publicId), {
    resource_type: resourceType === 'raw' ? 'raw' : 'image',
  });
}
