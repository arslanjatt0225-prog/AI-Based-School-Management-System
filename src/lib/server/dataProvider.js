/**
 * Active backend data provider selector.
 * Defaults to 'sqlite' (node:sqlite in data/schoolpro.db) so all existing records stay
 * intact and the app runs fully persisted until a Firebase project is explicitly attached.
 */
import {
  isFirebaseAdminConfigured,
  isFirebaseClientConfigured,
  getMissingFirebaseAdminEnv,
  getMissingFirebaseClientEnv,
  REQUIRED_FIREBASE_CLIENT_ENV,
  REQUIRED_FIREBASE_ADMIN_ENV,
} from '../firebase/config';

export function getActiveDataProvider() {
  const requested = String(process.env.DATA_PROVIDER || 'sqlite').trim().toLowerCase();
  if (requested === 'firebase' && isFirebaseAdminConfigured()) {
    return 'firebase';
  }
  return 'sqlite';
}

export function getFirebaseReadinessSummary() {
  const clientConfigured = isFirebaseClientConfigured();
  const adminConfigured = isFirebaseAdminConfigured();
  return {
    activeProvider: getActiveDataProvider(),
    requestedProvider: String(process.env.DATA_PROVIDER || 'sqlite').trim().toLowerCase(),
    firebaseAttached: clientConfigured && adminConfigured,
    clientConfigured,
    adminConfigured,
    requiredClientEnv: REQUIRED_FIREBASE_CLIENT_ENV,
    requiredAdminEnv: REQUIRED_FIREBASE_ADMIN_ENV,
    missingClientEnv: getMissingFirebaseClientEnv(),
    missingAdminEnv: getMissingFirebaseAdminEnv(),
  };
}
