/**
 * Firebase configuration registry (NO project attached, NO fake credentials).
 * Populate these environment variables when you attach your Firebase project.
 */

export const REQUIRED_FIREBASE_CLIENT_ENV = [
  'NEXT_PUBLIC_FIREBASE_API_KEY',
  'NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN',
  'NEXT_PUBLIC_FIREBASE_PROJECT_ID',
  'NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET',
  'NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID',
  'NEXT_PUBLIC_FIREBASE_APP_ID',
];

export const OPTIONAL_FIREBASE_CLIENT_ENV = [
  'NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID',
  'NEXT_PUBLIC_FIREBASE_DATABASE_ID',
];

export const REQUIRED_FIREBASE_ADMIN_ENV = [
  'FIREBASE_PROJECT_ID',
  'FIREBASE_CLIENT_EMAIL',
  'FIREBASE_PRIVATE_KEY',
];

export const OPTIONAL_FIREBASE_ADMIN_ENV = [
  'FIREBASE_STORAGE_BUCKET',
  'FIREBASE_DATABASE_ID',
];

export function getFirebaseClientConfig() {
  return {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() || '',
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() || '',
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || '',
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() || '',
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() || '',
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim() || '',
    measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID?.trim() || undefined,
  };
}

export function getFirebaseDatabaseId() {
  return (
    process.env.FIREBASE_DATABASE_ID?.trim() ||
    process.env.NEXT_PUBLIC_FIREBASE_DATABASE_ID?.trim() ||
    '(default)'
  );
}

export function getFirebaseAdminConfig() {
  const rawKey = process.env.FIREBASE_PRIVATE_KEY || '';
  return {
    projectId: process.env.FIREBASE_PROJECT_ID?.trim() || '',
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL?.trim() || '',
    privateKey: rawKey ? rawKey.replace(/\\n/g, '\n') : '',
    storageBucket:
      process.env.FIREBASE_STORAGE_BUCKET?.trim() ||
      process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() ||
      '',
  };
}

export function getMissingFirebaseClientEnv() {
  return REQUIRED_FIREBASE_CLIENT_ENV.filter((key) => !process.env[key]?.trim());
}

export function getMissingFirebaseAdminEnv() {
  return REQUIRED_FIREBASE_ADMIN_ENV.filter((key) => !process.env[key]?.trim());
}

export function isFirebaseClientConfigured() {
  return getMissingFirebaseClientEnv().length === 0;
}

export function isFirebaseAdminConfigured() {
  return getMissingFirebaseAdminEnv().length === 0;
}
