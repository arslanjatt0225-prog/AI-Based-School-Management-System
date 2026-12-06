'use client';

/**
 * Reusable Firebase Storage upload/download service with MIME type & size validation.
 * Supports student/faculty avatars, school logos, study materials, and PDF report cards.
 */
import { getFirebaseClientServices } from './client';
import { storagePathForTenant } from './collections';
import { isFirebaseClientConfigured } from './config';

const ALLOWED_IMAGE_TYPES = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'];
const ALLOWED_DOC_TYPES = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];

async function loadStorageSdk() {
  const dynamicImport = new Function('specifier', 'return import(specifier)');
  return dynamicImport('firebase/storage');
}

export function validateUploadFile(file, { kind = 'image', maxSizeMb = 5 } = {}) {
  if (!file) return { valid: false, error: 'No file selected.' };
  const allowed = kind === 'document' ? [...ALLOWED_DOC_TYPES, ...ALLOWED_IMAGE_TYPES] : ALLOWED_IMAGE_TYPES;
  if (!allowed.includes(file.type)) {
    return { valid: false, error: `Unsupported file type "${file.type}".` };
  }
  const maxBytes = maxSizeMb * 1024 * 1024;
  if (file.size > maxBytes) {
    return { valid: false, error: `File exceeds the ${maxSizeMb} MB upload limit.` };
  }
  return { valid: true };
}

export const firebaseStorageService = {
  isReady() {
    return isFirebaseClientConfigured();
  },

  async uploadTenantAsset({ schoolId, category, file, kind = 'image', maxSizeMb = 5 }) {
    const validation = validateUploadFile(file, { kind, maxSizeMb });
    if (!validation.valid) {
      throw new Error(validation.error);
    }
    const [{ storage }, sdk] = await Promise.all([getFirebaseClientServices(), loadStorageSdk()]);
    const objectPath = storagePathForTenant(schoolId, category, file.name);
    const fileRef = sdk.ref(storage, objectPath);
    const snapshot = await sdk.uploadBytes(fileRef, file, {
      contentType: file.type,
      customMetadata: { schoolId: String(schoolId), category: String(category) },
    });
    const downloadUrl = await sdk.getDownloadURL(snapshot.ref);
    return { path: objectPath, url: downloadUrl, size: file.size, contentType: file.type };
  },

  async deleteTenantAsset(objectPath) {
    const [{ storage }, sdk] = await Promise.all([getFirebaseClientServices(), loadStorageSdk()]);
    const fileRef = sdk.ref(storage, objectPath);
    await sdk.deleteObject(fileRef);
  },
};
