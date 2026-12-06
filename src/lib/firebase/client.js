'use client';

/**
 * Lazy client-side Firebase SDK initializer (App, Auth, Firestore, Storage).
 * Remains dormant until real NEXT_PUBLIC_FIREBASE_* environment variables are provided
 * and the `firebase` npm package is installed.
 */
import {
  getFirebaseClientConfig,
  getFirebaseDatabaseId,
  getMissingFirebaseClientEnv,
  isFirebaseClientConfigured,
} from './config';

let cachedServices = null;

async function loadModule(name) {
  // Uses runtime dynamic import so builds stay clean before Firebase SDK is installed
  const dynamicImport = new Function('specifier', 'return import(specifier)');
  return dynamicImport(name);
}

export async function getFirebaseClientServices() {
  if (typeof window === 'undefined') {
    throw new Error('Firebase client SDK can only be initialized in the browser.');
  }
  if (!isFirebaseClientConfigured()) {
    const missing = getMissingFirebaseClientEnv().join(', ');
    throw new Error(`Firebase client configuration is not attached yet. Missing: ${missing}`);
  }
  if (cachedServices) {
    return cachedServices;
  }

  const [{ initializeApp, getApps, getApp }, { getAuth }, { getFirestore }, { getStorage }] =
    await Promise.all([
      loadModule('firebase/app'),
      loadModule('firebase/auth'),
      loadModule('firebase/firestore'),
      loadModule('firebase/storage'),
    ]);

  const config = getFirebaseClientConfig();
  const app = getApps().length > 0 ? getApp() : initializeApp(config);
  const auth = getAuth(app);
  const databaseId = getFirebaseDatabaseId();
  const db = databaseId && databaseId !== '(default)' ? getFirestore(app, databaseId) : getFirestore(app);
  const storage = getStorage(app);

  cachedServices = { app, auth, db, storage };
  return cachedServices;
}

export function resetFirebaseClientCache() {
  cachedServices = null;
}
