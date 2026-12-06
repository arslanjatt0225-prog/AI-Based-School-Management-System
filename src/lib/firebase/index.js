export {
  REQUIRED_FIREBASE_CLIENT_ENV,
  OPTIONAL_FIREBASE_CLIENT_ENV,
  REQUIRED_FIREBASE_ADMIN_ENV,
  OPTIONAL_FIREBASE_ADMIN_ENV,
  getFirebaseClientConfig,
  getFirebaseAdminConfig,
  getFirebaseDatabaseId,
  getMissingFirebaseClientEnv,
  getMissingFirebaseAdminEnv,
  isFirebaseClientConfigured,
  isFirebaseAdminConfigured,
} from './config';

export {
  ROOT_COLLECTIONS,
  TENANT_SUBCOLLECTIONS,
  tenantCollectionPath,
  tenantDocPath,
  storagePathForTenant,
} from './collections';
