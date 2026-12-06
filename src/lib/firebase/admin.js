/**
 * Lazy server-side Firebase Admin SDK initializer for Next.js API Route Handlers.
 * Never imports or executes until real FIREBASE_* service account variables are configured
 * and `firebase-admin` is installed.
 */
import {
  getFirebaseAdminConfig,
  getFirebaseDatabaseId,
  getMissingFirebaseAdminEnv,
  isFirebaseAdminConfigured,
} from './config';

const globalForAdmin = globalThis;

async function loadModule(name) {
  const dynamicImport = new Function('specifier', 'return import(specifier)');
  return dynamicImport(name);
}

export async function getFirebaseAdminServices() {
  if (!isFirebaseAdminConfigured()) {
    const missing = getMissingFirebaseAdminEnv().join(', ');
    throw new Error(`Firebase Admin configuration is not attached yet. Missing: ${missing}`);
  }

  if (globalForAdmin.__schoolproFirebaseAdmin) {
    return globalForAdmin.__schoolproFirebaseAdmin;
  }

  const [{ initializeApp, getApps, getApp, cert }, { getAuth }, { getFirestore }, { getStorage }] =
    await Promise.all([
      loadModule('firebase-admin/app'),
      loadModule('firebase-admin/auth'),
      loadModule('firebase-admin/firestore'),
      loadModule('firebase-admin/storage'),
    ]);

  const cfg = getFirebaseAdminConfig();
  const app =
    getApps().length > 0
      ? getApp()
      : initializeApp({
          credential: cert({
            projectId: cfg.projectId,
            clientEmail: cfg.clientEmail,
            privateKey: cfg.privateKey,
          }),
          storageBucket: cfg.storageBucket || undefined,
        });

  const auth = getAuth(app);
  const databaseId = getFirebaseDatabaseId();
  const db = databaseId && databaseId !== '(default)' ? getFirestore(app, databaseId) : getFirestore(app);
  const storage = getStorage(app);

  const bundle = { app, auth, db, storage };
  globalForAdmin.__schoolproFirebaseAdmin = bundle;
  return bundle;
}

export async function verifyFirebaseIdToken(idToken) {
  const { auth } = await getFirebaseAdminServices();
  return auth.verifyIdToken(String(idToken || '').trim(), true);
}

export async function setFirebaseUserClaims(uid, { role, schoolId }) {
  const { auth } = await getFirebaseAdminServices();
  await auth.setCustomUserClaims(uid, { role, schoolId });
}
