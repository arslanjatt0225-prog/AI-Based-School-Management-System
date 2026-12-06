/**
 * MongoDB Atlas, JWT & Cloudinary environment registry.
 * Never hardcodes credentials, secrets, or connection strings.
 * All required values stay strictly inside server-side process.env.
 */

export const REQUIRED_MONGODB_ENV = ['MONGODB_URI'];
export const OPTIONAL_MONGODB_ENV = ['MONGODB_DB_NAME'];

export const REQUIRED_CLOUDINARY_ENV = [
  'CLOUDINARY_CLOUD_NAME',
  'CLOUDINARY_API_KEY',
  'CLOUDINARY_API_SECRET',
];

function hasNonEmptyEnv(name) {
  const val = process.env[name];
  return typeof val === 'string' && val.trim().length > 0;
}

export function isValidMongoUriFormat(uri) {
  if (typeof uri !== 'string') return false;
  const trimmed = uri.trim();
  return trimmed.startsWith('mongodb+srv://') || trimmed.startsWith('mongodb://');
}

export function isMongoConfigured() {
  return hasNonEmptyEnv('MONGODB_URI') && isValidMongoUriFormat(process.env.MONGODB_URI);
}

export function getMongoDbName() {
  const raw = String(process.env.MONGODB_DB_NAME || 'schoolpro').trim();
  return /^[a-zA-Z0-9_-]{1,64}$/.test(raw) ? raw : 'schoolpro';
}

export function getMissingMongoEnv() {
  return REQUIRED_MONGODB_ENV.filter((name) => !hasNonEmptyEnv(name));
}

export function isCloudinaryConfigured() {
  return REQUIRED_CLOUDINARY_ENV.every((name) => hasNonEmptyEnv(name));
}

export function getMissingCloudinaryEnv() {
  return REQUIRED_CLOUDINARY_ENV.filter((name) => !hasNonEmptyEnv(name));
}

export function isJwtSecretConfigured() {
  const val = String(process.env.JWT_SECRET || '').trim();
  return val.length >= 32;
}

/**
 * Returns a redacted readiness report safe for Super Admin diagnostics.
 * Never exposes actual URI passwords, JWT secrets, or API keys.
 */
export function getMongoReadinessSummary() {
  const mongoConfigured = isMongoConfigured();
  const cloudinaryConfigured = isCloudinaryConfigured();
  const requested = String(process.env.DATA_PROVIDER || 'sqlite').trim().toLowerCase();
  const activeProvider = requested === 'mongodb' && mongoConfigured ? 'mongodb' : 'sqlite';

  return {
    activeProvider,
    requestedProvider: requested,
    mongodb: {
      configured: mongoConfigured,
      dbName: getMongoDbName(),
      requiredEnv: REQUIRED_MONGODB_ENV,
      optionalEnv: OPTIONAL_MONGODB_ENV,
      missingEnv: getMissingMongoEnv(),
    },
    auth: {
      strategy: 'jwt-httponly-cookie',
      jwtSecretConfigured: isJwtSecretConfigured(),
      jwtExpiresIn: String(process.env.JWT_EXPIRES_IN || '7d').trim(),
    },
    storage: {
      provider: cloudinaryConfigured ? 'cloudinary' : 'unconfigured',
      configured: cloudinaryConfigured,
      requiredEnv: REQUIRED_CLOUDINARY_ENV,
      missingEnv: getMissingCloudinaryEnv(),
    },
  };
}
